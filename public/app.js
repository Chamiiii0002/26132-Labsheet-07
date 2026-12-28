const form = document.getElementById("add-form");
const nameInput = document.getElementById("name");
const marksInput = document.getElementById("marks");
const moduleInput = document.getElementById("module");
const message = document.getElementById("message");
const rows = document.getElementById("rows");
const summary = document.getElementById("summary");
const moduleSummary = document.getElementById("module-summary");

function showMessage(text, isError = false) {
  message.textContent = text;
  message.className = isError ? "error" : "ok";
}

function makeCell(value) {
  const td = document.createElement("td");
  td.textContent = value ?? "";
  return td;
}

function showStudents(students) {
  rows.textContent = "";
  for (const s of students) {
    const tr = document.createElement("tr");
    if (s.marks < 40) tr.className = "fail";
    tr.append(
      makeCell(s.id),
      makeCell(s.name),
      makeCell(s.marks),
      makeCell(s.grade),
      makeCell(s.module_title)
    );

    const actionCell = document.createElement("td");
    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.className = "edit";
    edit.addEventListener("click", () => editStudent(s));
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.className = "remove";
    remove.addEventListener("click", () => removeStudent(s.id));
    actionCell.append(edit, document.createTextNode(" "), remove);
    tr.append(actionCell);
    rows.append(tr);
  }
}

async function loadAll() {
  try {
    const [listRes, sumRes, modulesRes] = await Promise.all([
      fetch("/api/students"),
      fetch("/api/students/summary"),
      fetch("/api/modules-summary")
    ]);
    if (!listRes.ok || !sumRes.ok || !modulesRes.ok) {
      throw new Error("Server error");
    }

    showStudents(await listRes.json());
    const s = await sumRes.json();
    summary.textContent =
      `Students: ${s.count} | Average: ${s.average} | Highest: ${s.highest} | Passed: ${s.passed}`;

    const modules = await modulesRes.json();
    moduleSummary.textContent = "";
    for (const m of modules) {
      const li = document.createElement("li");
      const average = m.average_marks === null ? "No marks yet" : `Average: ${m.average_marks}`;
      li.textContent = `${m.title} — Students: ${m.students} — ${average}`;
      moduleSummary.append(li);
    }
  } catch {
    showMessage("Could not load students. Is the server running?", true);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = {
    name: nameInput.value,
    marks: marksInput.value === "" ? undefined : Number(marksInput.value),
    module_code: moduleInput.value
  };

  try {
    const res = await fetch("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) {
      showMessage(data.errors ? data.errors.join(" ") : data.error, true);
      return;
    }
    form.reset();
    showMessage(`${data.name} added.`);
    await loadAll();
  } catch {
    showMessage("Could not contact the server.", true);
  }
});

async function removeStudent(id) {
  const res = await fetch(`/api/students/${id}`, { method: "DELETE" });
  if (res.ok) {
    showMessage("Student removed.");
    loadAll();
  } else {
    showMessage("Could not remove student.", true);
  }
}

async function editStudent(student) {
  const name = prompt("Student name:", student.name);
  if (name === null) return;
  const marksText = prompt("Marks (0–100):", String(student.marks));
  if (marksText === null) return;
  const marks = Number(marksText);
  const module_code = prompt("Module code (HDIT 12103, HDIT 12104 or HDIT 12105):", student.module_code);
  if (module_code === null) return;

  const res = await fetch(`/api/students/${student.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, marks, module_code })
  });
  const data = await res.json();
  if (!res.ok) {
    showMessage(data.errors ? data.errors.join(" ") : data.error, true);
    return;
  }
  showMessage(`${data.name} updated.`);
  loadAll();
}

loadAll();
