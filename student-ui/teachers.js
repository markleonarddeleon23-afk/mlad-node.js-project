const $ = (selector) => document.querySelector(selector);
let teachers = [];
let selected = null;
let editingId = null;
let busy = false;
let toastTimer;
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
  const loginForm = event.currentTarget;
  const submit = $(".login-submit");
  submit.disabled = true;
  submit.textContent = "Logging in…";
  $("#login-error").hidden = true;
  try {
    const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(loginForm))) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Unable to log in.");
    loginForm.reset();
    await checkSession();
  } catch (error) { showLogin(error.message); }
  finally {
    submit.disabled = false;
    submit.innerHTML = 'Log in <span aria-hidden="true">→</span>';
  }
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
    row.className = "student-row";
    row.addEventListener("click", () => showDetails(teacher));
    const nameCell = document.createElement("td");
    nameCell.className = "student-name-cell";
    const initials = teacher.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
    const avatar = text("span", initials || "T");
    avatar.className = "student-avatar";
    avatar.setAttribute("aria-hidden", "true");
    const nameButton = text("button", teacher.name);
    nameButton.type = "button";
    nameButton.className = "student-link";
    nameButton.setAttribute("aria-label", `View details for ${teacher.name}`);
    nameCell.append(avatar, nameButton);
    row.append(nameCell, text("td", teacher.email), text("td", teacher.subject), text("td", teacher.department));
    body.append(row);
  }
  $("#empty-state").hidden = visible.length > 0;
  $("#empty-title").textContent = teachers.length ? "No matching teachers" : "No teachers yet";
  $("#empty-text").textContent = teachers.length ? "Try another name, email, or department." : "Click Add teacher to create a record.";
  $("#results").textContent = `Showing ${visible.length} of ${teachers.length} teachers`;
}

async function loadTeachers() {
  $("#refresh").disabled = true;
  $("#refresh").textContent = "Loading…";
  showError("#load-error");
  try { teachers = await api(); render(); }
  catch (error) { showError("#load-error", error.message); }
  finally { $("#refresh").disabled = false; $("#refresh").textContent = "↻ Refresh"; }
}

function openForm(teacher = null) {
  editingId = teacher?._id || null;
  form.reset();
  showError("#form-error");
  $("#form-title").textContent = editingId ? "Edit teacher" : "Add teacher";
  $("#save").textContent = editingId ? "Save changes" : "Add teacher";
  if (teacher) for (const key of ["name", "email", "subject", "department"]) form.elements[key].value = teacher[key];
  $("#teacher-dialog").showModal();
  form.elements.name.focus();
}

async function showDetails(teacher) {
  selected = teacher;
  $("#details-content").textContent = "Loading teacher details…";
  $("#edit-details").disabled = true;
  $("#delete-details").disabled = true;
  $("#details-dialog").showModal();
  try {
    const detail = await api(`/${teacher._id}`);
    if (!$("#details-dialog").open || selected?._id !== teacher._id) return;
    selected = detail;
    const list = document.createElement("dl");
    for (const [label, value] of [["Full name", detail.name], ["Email address", detail.email], ["Subject", detail.subject], ["Department", detail.department]]) {
      list.append(text("dt", label), text("dd", value));
    }
    $("#details-content").replaceChildren(list);
    $("#edit-details").disabled = false;
    $("#delete-details").disabled = false;
  } catch (error) {
    $("#details-content").replaceChildren(text("p", error.message));
    $("#details-content").firstElementChild.className = "error";
  }
}

function openDelete(teacher) {
  selected = teacher;
  $("#delete-name").textContent = teacher.name;
  showError("#delete-error");
  $("#delete-dialog").showModal();
}

function setBusy(dialog, value) {
  busy = value;
  dialog.querySelectorAll("button, input").forEach((control) => { control.disabled = value; });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  const payload = Object.fromEntries(new FormData(form));
  for (const key of ["name", "email", "subject", "department"]) payload[key] = payload[key].trim();
  if (Object.values(payload).some((value) => !value)) return showError("#form-error", "Complete all fields before saving.");
  setBusy($("#teacher-dialog"), true);
  $("#save").textContent = "Saving…";
  try {
    await api(editingId ? `/${editingId}` : "", { method: editingId ? "PUT" : "POST", body: JSON.stringify(payload) });
    $("#teacher-dialog").close();
    toast(editingId ? "Teacher updated successfully." : "Teacher added successfully.");
    await loadTeachers();
  } catch (error) { showError("#form-error", error.message); }
  finally { setBusy($("#teacher-dialog"), false); $("#save").textContent = editingId ? "Save changes" : "Add teacher"; }
});

function toast(message) {
  clearTimeout(toastTimer);
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  toastTimer = setTimeout(() => { $("#toast").hidden = true; }, 4500);
}

$("#confirm-delete").addEventListener("click", async () => {
  if (busy || !selected) return;
  setBusy($("#delete-dialog"), true);
  $("#confirm-delete").textContent = "Deleting…";
  showError("#delete-error");
  try {
    await api(`/${selected._id}`, { method: "DELETE" });
    $("#delete-dialog").close();
    toast("Teacher deleted successfully.");
    await loadTeachers();
  } catch (error) { showError("#delete-error", error.message); }
  finally { setBusy($("#delete-dialog"), false); $("#confirm-delete").textContent = "Delete teacher"; }
});

document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => { if (!busy) button.closest("dialog").close(); }));
document.querySelectorAll("dialog").forEach((dialog) => dialog.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); }));
$("#add-teacher").addEventListener("click", () => openForm());
$("#edit-details").addEventListener("click", () => { $("#details-dialog").close(); openForm(selected); });
$("#delete-details").addEventListener("click", () => { $("#details-dialog").close(); openDelete(selected); });
$("#refresh").addEventListener("click", loadTeachers);
$("#search-button").addEventListener("click", renderRows);
$("#search").addEventListener("input", renderRows);
$("#department-filter").addEventListener("change", renderRows);
$("#search").addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); renderRows(); } });
const sidebarToggle = $("#sidebar-toggle");
sidebarToggle.addEventListener("click", () => {
  const collapsed = $("#teacher-app").classList.toggle("sidebar-collapsed");
  sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
  sidebarToggle.setAttribute("aria-label", collapsed ? "Show dashboard menu" : "Hide dashboard menu");
  sidebarToggle.title = collapsed ? "Show dashboard menu" : "Hide dashboard menu";
});
checkSession();
