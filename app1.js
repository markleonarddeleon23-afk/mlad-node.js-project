const express = require('express');
const app = express();
const path = require('path');
const port = process.env.PORT || 3000;

const studentRoute = require('./routes/studentRoute');

const routing= path.join(__dirname, 'routes');

app.use(express.static(routing));
app.use('/student', studentRoute);

app.get('/', (req, res) =>
{
    res.redirect('/home');
});

app.get('/home', (req, res) =>
{
    res.sendFile(path.join(routing, 'home.html'));
});

app.get('/about', (req, res) =>
{
    res.sendFile(path.join(routing, 'about-us.html'));
});

app.get('/contact', (req, res) =>
{
    res.sendFile(path.join(routing, 'contact-us.html'));
});

app.get('/students/:name/:course',(req,res) =>{
    const names = req.params.name;
    const courses = req.params.course;
    res.send(`Welcome ${names} to the course: ${courses}`);
});

app.use((req,res) =>
{
    res.status(404).send("ERROR: Page was not found.");
});

app.listen(port, ()=>
{
    console.log(`Server is running on http://localhost:${port}`);
});
