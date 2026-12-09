const $ = (selector) => document.querySelector(selector);
let teachers = [];
let editingId = null;
let busy = false;
const form = $("#teacher-form");

function showLogin(message = "") {
  $("#teacher-app").hidden = true;
  $("#login-screen").hidden = false;
  $("#login-error").textContent = message;
  $("#login-error").hidden = !message;
}

async function checkSession() {
  try {
    const response = await fetch("/api/auth/session");
    if (!response.ok) return showLogin();
    const session = await response.json();
    $("#login-screen").hidden = true;
    $("#teacher-app").hidden = false;
    $("#signed-in-user").textContent = session.username;
    await loadTeachers();
  } catch { showLogin("Unable to reach the server. Try refreshing the page."); }
}

$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Unable to log in.");
    event.currentTarget.reset();
    await checkSession();
  } catch (error) { showLogin(error.message); }
});

$("#logout").addEventListener("click", async () => {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  showLogin("You have logged out.");
});

async function api(path = "", options = {}) {
  let response;
  try { response = await fetch(`/api/teachers${path}`, { ...options, headers: { "Content-Type": "application/json", Accept: "application/json" } }); }
  catch { throw new Error("Unable to reach the server. Check your connection and try again."); }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) { showLogin(data.message || "Please log in again."); throw new Error(data.message || "Please log in again."); }
  if (!response.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data;
}

function showError(selector, message = "") { $(selector).textContent = message; $(selector).hidden = !message; }
function text(tag, value) { const node = document.createElement(tag); node.textContent = value; return node; }

function render() {
  const departments = [...new Set(teachers.map((teacher) => teacher.department))].sort();
  const subjects = new Set(teachers.map((teacher) => teacher.subject));
  $("#stat-total").textContent = teachers.length;
  $("#stat-subjects").textContent = subjects.size;
  $("#stat-departments").textContent = departments.length;
  const previous = $("#department-filter").value;
  $("#department-filter").replaceChildren(new Option("All departments", ""), ...departments.map((department) => new Option(department, department)));
  $("#department-filter").value = departments.includes(previous) ? previous : "";
  renderRows();
}

function renderRows() {
  const query = $("#search").value.trim().toLocaleLowerCase();
  const department = $("#department-filter").value;
  const visible = teachers.filter((teacher) => (!department || teacher.department === department) && (!query || teacher.name.toLocaleLowerCase().includes(query) || teacher.email.toLocaleLowerCase().includes(query)));
  const body = $("#teacher-list");
  body.replaceChildren();
  for (const teacher of visible) {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    nameCell.className = "student-name-cell";
    const initials = teacher.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
    const avatar = text("span", initials || "T");
    avatar.className = "student-avatar";
    nameCell.append(avatar, text("span", teacher.name));
    row.append(nameCell, text("td", teacher.email), text("td", teacher.subject), text("td", teacher.department));
    const actions = document.createElement("td");
    actions.className = "teacher-actions";
    const edit = text("button", "Edit"); edit.type = "button"; edit.className = "secondary"; edit.addEventListener("click", () => openForm(teacher));
    const remove = text("button", "Delete"); remove.type = "button"; remove.className = "danger"; remove.style.marginLeft = "6px"; remove.addEventListener("click", () => deleteTeacher(teacher));
    actions.append(edit, remove); row.append(actions); body.append(row);
  }
  $("#empty-state").hidden = visible.length > 0;
  $("#empty-title").textContent = teachers.length ? "No matching teachers" : "No teachers yet";
  $("#empty-text").textContent = teachers.length ? "Try another name, email, or department." : "Click Add teacher to create a record.";
  $("#results").textContent = `Showing ${visible.length} of ${teachers.length} teachers`;
}

async function loadTeachers() {
  $("#refresh").disabled = true;
  showError("#load-error");
  try { teachers = await api(); render(); }
  catch (error) { showError("#load-error", error.message); }
  finally { $("#refresh").disabled = false; }
}

function openForm(teacher = null) {
  editingId = teacher?._id || null;
  form.reset();
  showError("#form-error");
  $("#form-title").textContent = editingId ? "Edit teacher" : "Add teacher";
  $("#save").textContent = editingId ? "Save changes" : "Add teacher";
  if (teacher) for (const key of ["name", "email", "subject", "department"]) form.elements[key].value = teacher[key];
  $("#teacher-dialog").showModal();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  const payload = Object.fromEntries(new FormData(form));
  for (const key of ["name", "email", "subject", "department"]) payload[key] = payload[key].trim();
  if (Object.values(payload).some((value) => !value)) return showError("#form-error", "Complete all fields before saving.");
  busy = true; $("#save").disabled = true;
  try {
    await api(editingId ? `/${editingId}` : "", { method: editingId ? "PUT" : "POST", body: JSON.stringify(payload) });
    $("#teacher-dialog").close();
    $("#toast").textContent = editingId ? "Teacher updated successfully." : "Teacher added successfully.";
    $("#toast").hidden = false;
    setTimeout(() => { $("#toast").hidden = true; }, 3500);
    await loadTeachers();
  } catch (error) { showError("#form-error", error.message); }
  finally { busy = false; $("#save").disabled = false; }
});

async function deleteTeacher(teacher) {
  if (!window.confirm(`Delete ${teacher.name} from the teacher directory?`)) return;
  try { await api(`/${teacher._id}`, { method: "DELETE" }); await loadTeachers(); }
  catch (error) { showError("#load-error", error.message); }
}

document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => { if (!busy) button.closest("dialog").close(); }));
$("#add-teacher").addEventListener("click", () => openForm());
$("#refresh").addEventListener("click", loadTeachers);
$("#search-button").addEventListener("click", renderRows);
$("#search").addEventListener("input", renderRows);
$("#department-filter").addEventListener("change", renderRows);
checkSession();
