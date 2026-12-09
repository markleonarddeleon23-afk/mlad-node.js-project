const $ = (selector) => document.querySelector(selector);
let students = [];
let selected = null;
let editingId = null;
let busy = false;
let loaded = false;
let toastTimer;
const form = $("#student-form");

function showLogin(message = "") {
  $("#student-app").hidden = true;
  $("#login-screen").hidden = false;
  $("#login-error").textContent = message;
  $("#login-error").hidden = !message;
}

function showApp(username) {
  $("#login-screen").hidden = true;
  $("#student-app").hidden = false;
  $("#signed-in-user").textContent = username;
  loadStudents();
}

async function checkSession() {
  try {
    const response = await fetch("/api/auth/session");
    if (!response.ok) return showLogin();
    const session = await response.json();
    showApp(session.username);
  } catch {
    showLogin("Unable to reach the server. Try refreshing the page.");
  }
}

$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const loginForm = event.currentTarget;
  const submit = $(".login-submit");
  submit.disabled = true;
  submit.textContent = "Logging in…";
  $("#login-error").hidden = true;
  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(loginForm))),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Unable to log in.");
    loginForm.reset();
    showApp(data.username);
  } catch (error) {
    showLogin(error.message);
  } finally {
    submit.disabled = false;
    submit.textContent = "Log in";
  }
});

$("#logout").addEventListener("click", async () => {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  showLogin("You have logged out.");
});

const sidebarToggle = $("#sidebar-toggle");
sidebarToggle.addEventListener("click", () => {
  const collapsed = $("#student-app").classList.toggle("sidebar-collapsed");
  sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
  sidebarToggle.setAttribute(
    "aria-label",
    collapsed ? "Show dashboard menu" : "Hide dashboard menu",
  );
  sidebarToggle.title = collapsed
    ? "Show dashboard menu"
    : "Hide dashboard menu";
});

async function api(path = "", options = {}) {
  let response;
  try {
    response = await fetch(`/api/students${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    });
  } catch {
    throw new Error(
      "Unable to reach the server. Check your connection and try again.",
    );
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (response.status === 401) {
    showLogin(data?.message || "Your session has ended. Please log in again.");
    throw new Error(data?.message || "Please log in again.");
  }
  if (!response.ok)
    throw new Error(data?.message || "Something went wrong. Please try again.");
  return data;
}

function errorAt(selector, message = "") {
  $(selector).textContent = message;
  $(selector).hidden = !message;
}

function toast(message) {
  clearTimeout(toastTimer);
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  toastTimer = setTimeout(() => {
    $("#toast").hidden = true;
  }, 4500);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function render() {
  const courseNames = [...new Set(students.map((s) => s.course))].sort();
  const yearLevels = new Set(students.map((s) => s.yearLevel));
  $("#stat-total").textContent = students.length;
  $("#stat-courses").textContent = courseNames.length;
  $("#stat-years").textContent = yearLevels.size;
  const previous = $("#course-filter").value;
  $("#course-filter").replaceChildren(
    new Option("All courses", ""),
    ...courseNames.map((c) => new Option(c, c)),
  );
  $("#course-filter").value = courseNames.includes(previous) ? previous : "";
  renderRows();
}

function renderRows() {
  if (!loaded) return;
  const course = $("#course-filter").value;
  const query = $("#search").value.trim().toLocaleLowerCase();
  const visible = students.filter(
    (student) => {
      const matchesCourse = !course || student.course === course;
      const matchesQuery =
        !query ||
        student.name.toLocaleLowerCase().includes(query) ||
        student.email.toLocaleLowerCase().includes(query);
      return matchesCourse && matchesQuery;
    },
  );
  $("#student-list").replaceChildren();
  for (const student of visible) {
    const row = document.createElement("tr");
    row.className = "student-row";
    row.addEventListener("click", () => showDetails(student));
    const initials = student.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] || "")
      .join("")
      .toLocaleUpperCase();
    const avatar = element("span", "student-avatar", initials || "S");
    avatar.setAttribute("aria-hidden", "true");
    const nameButton = element("button", "student-link", student.name);
    nameButton.type = "button";
    nameButton.setAttribute("aria-label", `View details for ${student.name}`);
    const nameCell = document.createElement("td");
    nameCell.className = "student-name-cell";
    nameCell.append(avatar, nameButton);
    row.append(
      nameCell,
      element("td", "", student.email),
      element("td", "", student.course),
      element("td", "", student.yearLevel),
    );
    $("#student-list").append(row);
  }
  $("#empty-state").hidden = visible.length > 0;
  $("#empty-title").textContent = students.length
    ? "No matching students"
    : "No students yet";
  $("#empty-text").textContent = students.length
    ? query
      ? "Try another student name or email."
      : "Select a different course."
    : "Click Add student to create a record.";
  $("#results").textContent = `Showing ${visible.length} of ${students.length} students`;
}

async function loadStudents() {
  $("#refresh").disabled = true;
  $("#refresh").textContent = "Loading…";
  errorAt("#load-error");
  try {
    students = await api();
    loaded = true;
    render();
  } catch (error) {
    errorAt("#load-error", error.message);
    if (!loaded) {
      $("#empty-title").textContent = "Could not load students";
      $("#empty-text").textContent = "Use Refresh to try again.";
      $("#results").textContent = "Records unavailable";
    }
  } finally {
    $("#refresh").disabled = false;
    $("#refresh").textContent = "↻ Refresh";
  }
}

function openForm(student = null) {
  closeCourses();
  editingId = student?._id || null;
  form.reset();
  errorAt("#form-error");
  $("#form-title").textContent = editingId ? "Edit student" : "Add student";
  $("#save").textContent = editingId ? "Save changes" : "Add student";
  $("#editing-id").hidden = true;
  $("#editing-id").textContent = "";
  if (student)
    for (const key of ["name", "email", "course", "yearLevel"])
      form.elements[key].value = student[key];
  $("#student-dialog").showModal();
  form.elements.name.focus();
}

async function showDetails(student) {
  selected = student;
  $("#details-content").textContent = "Loading student details…";
  $("#edit-details").disabled = true;
  $("#delete-details").disabled = true;
  $("#details-dialog").showModal();
  try {
    const detail = await api(`/${student._id}`);
    if (!$("#details-dialog").open || selected?._id !== student._id) return;
    selected = detail;
    const list = document.createElement("dl");
    for (const [label, value] of [
      ["Full name", detail.name],
      ["Email address", detail.email],
      ["Course", detail.course],
      ["Year level", `Year ${detail.yearLevel}`],
    ]) {
      list.append(element("dt", "", label), element("dd", "", value));
    }
    $("#details-content").replaceChildren(list);
    $("#edit-details").disabled = false;
    $("#delete-details").disabled = false;
  } catch (error) {
    $("#details-content").replaceChildren(element("p", "error", error.message));
  }
}

function openDelete(student) {
  selected = student;
  $("#delete-name").textContent = student.name;
  errorAt("#delete-error");
  $("#delete-dialog").showModal();
}

function setBusy(dialog, value) {
  busy = value;
  dialog.querySelectorAll("button, input").forEach((control) => {
    control.disabled = value;
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  const payload = Object.fromEntries(new FormData(form));
  for (const key of ["name", "course", "email"])
    payload[key] = payload[key].trim();
  payload.yearLevel = Number(payload.yearLevel);
  if (
    !payload.name ||
    !payload.course ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email) ||
    !Number.isInteger(payload.yearLevel) ||
    payload.yearLevel < 1
  ) {
    errorAt(
      "#form-error",
      "Enter a name, course, valid email, and a positive whole number for year level.",
    );
    return;
  }
  errorAt("#form-error");
  setBusy($("#student-dialog"), true);
  $("#save").textContent = "Saving…";
  try {
    await api(editingId ? `/${editingId}` : "", {
      method: editingId ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    $("#student-dialog").close();
    toast(
      editingId
        ? "Student updated successfully."
        : "Student added successfully.",
    );
    await loadStudents();
  } catch (error) {
    errorAt("#form-error", error.message);
  } finally {
    setBusy($("#student-dialog"), false);
    $("#save").textContent = editingId ? "Save changes" : "Add student";
  }
});

$("#confirm-delete").addEventListener("click", async () => {
  if (busy || !selected) return;
  setBusy($("#delete-dialog"), true);
  $("#confirm-delete").textContent = "Deleting…";
  errorAt("#delete-error");
  try {
    await api(`/${selected._id}`, { method: "DELETE" });
    $("#delete-dialog").close();
    toast("Student deleted successfully.");
    await loadStudents();
  } catch (error) {
    errorAt("#delete-error", error.message);
  } finally {
    setBusy($("#delete-dialog"), false);
    $("#confirm-delete").textContent = "Delete student";
  }
});

document.querySelectorAll("[data-close]").forEach((button) =>
  button.addEventListener("click", () => {
    if (!busy) button.closest("dialog").close();
  }),
);
document.querySelectorAll("dialog").forEach((dialog) =>
  dialog.addEventListener("cancel", (event) => {
    if (busy) event.preventDefault();
  }),
);
$("#add-student").addEventListener("click", () => openForm());
$("#edit-details").addEventListener("click", () => {
  $("#details-dialog").close();
  openForm(selected);
});
$("#delete-details").addEventListener("click", () => {
  $("#details-dialog").close();
  openDelete(selected);
});
$("#refresh").addEventListener("click", loadStudents);
$("#search-button").addEventListener("click", renderRows);
$("#search").addEventListener("input", renderRows);
$("#search").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    renderRows();
  }
});
$("#course-filter").addEventListener("change", renderRows);

const courseInput = $("#course-input");
const courseOptions = $("#course-options");
let activeCourse = -1;

function closeCourses() {
  $("#course-options").hidden = true;
  $("#course-input").setAttribute("aria-expanded", "false");
  $("#course-input").removeAttribute("aria-activedescendant");
  activeCourse = -1;
}

function showCourses() {
  const query = courseInput.value.trim().toLowerCase();
  const courses = [...new Set(students.map((student) => student.course))]
    .filter((course) => course.toLowerCase().includes(query))
    .sort();
  activeCourse = -1;
  courseInput.removeAttribute("aria-activedescendant");
  courseOptions.replaceChildren(
    ...courses.map((course, index) => {
      const option = element("div", "course-option", course);
      option.id = `course-option-${index}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      option.addEventListener("mousedown", (event) => event.preventDefault());
      option.addEventListener("click", () => {
        courseInput.value = course;
        closeCourses();
        courseInput.focus();
      });
      return option;
    }),
  );
  courseOptions.hidden = courses.length === 0;
  courseInput.setAttribute("aria-expanded", String(courses.length > 0));
}

courseInput.addEventListener("focus", showCourses);
courseInput.addEventListener("click", showCourses);
courseInput.addEventListener("input", showCourses);
courseInput.addEventListener("blur", closeCourses);
courseInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !courseOptions.hidden) {
    event.preventDefault();
    event.stopPropagation();
    closeCourses();
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (courseOptions.hidden) showCourses();
    const options = [...courseOptions.children];
    if (!options.length) return;
    activeCourse =
      event.key === "ArrowDown"
        ? (activeCourse + 1) % options.length
        : activeCourse <= 0
          ? options.length - 1
          : activeCourse - 1;
    options.forEach((option, index) =>
      option.setAttribute("aria-selected", String(index === activeCourse)),
    );
    courseInput.setAttribute("aria-activedescendant", options[activeCourse].id);
    options[activeCourse].scrollIntoView({ block: "nearest" });
  } else if (
    event.key === "Enter" &&
    !courseOptions.hidden &&
    activeCourse >= 0
  ) {
    event.preventDefault();
    courseInput.value = courseOptions.children[activeCourse].textContent;
    closeCourses();
  }
});
checkSession();
