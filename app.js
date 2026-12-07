require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const studentSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    },
    course: { type: String, required: true, trim: true },
    yearLevel: { type: Number, required: true, min: 1, validate: Number.isInteger }
});
const Student = mongoose.model('Student', studentSchema, 'Students');

const app = express();
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/StudentDB';
const studentPage = path.join(__dirname, 'student-ui', 'index.html');

app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'student-ui')));

app.get('/', (req, res, next) => {
    res.sendFile(studentPage, (error) => {
        if (error) next(error);
    });
});

app.get('/api/students', async (req, res) => {
    try {
        const students = await Student.find().sort({ _id: -1 });
        return res.status(200).json(students);
    } catch (error) {
        return sendDatabaseError(res, error);
    }
});

app.post('/api/students', async (req, res) => {
    const validationError = validateStudentBody(req.body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    const student = new Student({
        name: req.body.name.trim(),
        email: req.body.email.trim(),
        course: req.body.course.trim(),
        yearLevel: req.body.yearLevel
    });

    try {
        const savedStudent = await student.save();
        return res.status(201).json(savedStudent);
    } catch (error) {
        return sendDatabaseError(res, error);
    }
});

app.put('/api/students/:id', async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: 'Invalid student ID' });
    }

    const validationError = validateStudentBody(req.body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    try {
        const student = await Student.findByIdAndUpdate(
            req.params.id,
            {
                name: req.body.name.trim(),
                email: req.body.email.trim(),
                course: req.body.course.trim(),
                yearLevel: req.body.yearLevel
            },
            { new: true, runValidators: true }
        );

        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        return res.status(200).json(student);
    } catch (error) {
        return sendDatabaseError(res, error);
    }
});

app.delete('/api/students/:id', async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: 'Invalid student ID' });
    }

    try {
        const student = await Student.findByIdAndDelete(req.params.id);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        return res.status(200).json({ message: 'Student deleted successfully' });
    } catch (error) {
        return sendDatabaseError(res, error);
    }
});

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error instanceof SyntaxError && 'body' in error) {
        return res.status(400).json({ message: 'Invalid JSON data' });
    }

    if (error.type === 'entity.too.large') {
        return res.status(413).json({ message: 'Request body must be 64 KB or smaller' });
    }

    console.error(`Unable to process request: ${error.message}`);
    return res.status(500).json({ message: 'Unable to process request' });
});

function validateStudentBody(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return 'Send a student object in the request body';
    }

    const requiredTextFields = ['name', 'email', 'course'];
    const missingFields = requiredTextFields.filter((field) => {
        return typeof body[field] !== 'string' || !body[field].trim();
    });

    if (missingFields.length > 0) {
        return `These fields must contain text: ${missingFields.join(', ')}`;
    }

    if (typeof body.yearLevel !== 'number' || !Number.isInteger(body.yearLevel)) {
        return 'yearLevel must be a whole number';
    }

    return null;
}

function sendDatabaseError(res, error) {
    if (error.name === 'ValidationError') {
        return res.status(400).json({ message: error.message });
    }

    if (error.code === 11000) {
        return res.status(409).json({ message: 'A student with this email already exists' });
    }

    console.error(`Student database request failed: ${error.message}`);
    return res.status(500).json({ message: 'Unable to complete student request' });
}

async function connectToDatabase() {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log(`Connected to MongoDB database "${mongoose.connection.name}"`);
}

async function removeStudentTimestamps() {
    await Student.updateMany(
        {
            $or: [
                { createdAt: { $exists: true } },
                { updatedAt: { $exists: true } }
            ]
        },
        { $unset: { createdAt: 1, updatedAt: 1 } },
        { strict: false }
    );
}

async function seedStudent() {
    const studentData = {
        name: 'Mark Leonard De Leon',
        email: 'markleonard.deleon@example.com',
        course: 'BSIT',
        yearLevel: 4
    };

    const existingStudent = await Student.findOne({ email: studentData.email });

    if (existingStudent) {
        console.log(`Student already exists: ${existingStudent.name}`);
        return existingStudent;
    }

    const newStudent = await Student.create(studentData);
    console.log('Student successfully added');
    console.log(newStudent);
    return newStudent;
}

async function startServer() {
    await connectToDatabase();
    await removeStudentTimestamps();
    await seedStudent();

    const port = Number(process.env.PORT) || 3000;
    return app.listen(port, () => {
        console.log(`Student API is running at http://localhost:${port}`);
        // console.log(List students: GET http://localhost:${port}/api/students);
        // console.log(Create student: POST http://localhost:${port}/api/students);
    });
}

if (require.main === module) {
    startServer().catch((error) => {
        console.error(`Unable to start Student API: ${error.message}`);
        process.exitCode = 1;
    });
}

module.exports = { app, connectToDatabase, startServer };
