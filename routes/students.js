import { Router } from "express";
import { pool } from "../db.js";
import { getGrade } from "../utils/grade.js";

const router = Router();
const withGrade = (s) => ({ ...s, grade: getGrade(Number(s.marks)) });

function validateStudent(body) {
  const errors = [];
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const marks = Number(body.marks);

  if (name === "") errors.push("Name is required.");
  else if (name.length > 50) errors.push("Name must be 50 characters or fewer.");

  if (body.marks === undefined || body.marks === "" || Number.isNaN(marks)) {
    errors.push("Marks must be a number.");
  } else if (!Number.isInteger(marks) || marks < 0 || marks > 100) {
    errors.push("Marks must be a whole number between 0 and 100.");
  }

  const moduleCode = body.module_code === undefined || body.module_code === ""
    ? "HDIT 12103"
    : String(body.module_code);

  return { errors, name, marks, moduleCode };
}

// GET /api/students?minMarks=70&sort=marks
router.get("/", async (req, res) => {
  const min = Number(req.query.minMarks ?? 0);
  if (!Number.isFinite(min) || min < 0 || min > 100) {
    return res.status(400).json({ error: "minMarks must be between 0 and 100." });
  }

  // Column names cannot be parameterised; choose only from this fixed whitelist.
  const orderBy = req.query.sort === "marks" ? "s.marks DESC, s.id ASC" : "s.id ASC";
  const [rows] = await pool.execute(
    `SELECT s.id, s.name, s.marks, s.module_code, m.title AS module_title
     FROM students s JOIN modules m ON s.module_code = m.code
     WHERE s.marks >= ? ORDER BY ${orderBy}`,
    [min]
  );
  res.json(rows.map(withGrade));
});

// GET /api/students/summary
router.get("/summary", async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS count, ROUND(AVG(marks), 1) AS average,
            MAX(marks) AS highest, SUM(marks >= 40) AS passed
     FROM students`
  );
  const row = rows[0];
  res.json({
    count: Number(row.count),
    average: Number(row.average ?? 0),
    highest: row.highest === null ? null : Number(row.highest),
    passed: Number(row.passed),
  });
});

// GET /api/students/search?name=Nimali — parameterised and safe
router.get("/search", async (req, res) => {
  const name = String(req.query.name ?? "");
  const [rows] = await pool.execute(
    `SELECT s.id, s.name, s.marks, s.module_code, m.title AS module_title
     FROM students s JOIN modules m ON s.module_code = m.code
     WHERE s.name = ? ORDER BY s.id`,
    [name]
  );
  res.json(rows.map(withGrade));
});

// GET /api/students/:id
router.get("/:id", async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT s.id, s.name, s.marks, s.module_code, m.title AS module_title
     FROM students s JOIN modules m ON s.module_code = m.code
     WHERE s.id = ?`,
    [req.params.id]
  );
  if (rows.length === 0) return res.status(404).json({ error: "Student not found" });
  res.json(withGrade(rows[0]));
});

// POST /api/students
router.post("/", async (req, res) => {
  const { errors, name, marks, moduleCode } = validateStudent(req.body ?? {});
  if (errors.length) return res.status(400).json({ errors });

  try {
    const [result] = await pool.execute(
      "INSERT INTO students (name, marks, module_code) VALUES (?, ?, ?)",
      [name, marks, moduleCode]
    );
    return res.status(201).json(withGrade({
      id: result.insertId, name, marks, module_code: moduleCode
    }));
  } catch (err) {
    if (err.code === "ER_NO_REFERENCED_ROW_2") {
      return res.status(400).json({ error: "The selected module_code does not exist." });
    }
    throw err;
  }
});

// PUT /api/students/:id
router.put("/:id", async (req, res) => {
  const { errors, name, marks, moduleCode } = validateStudent(req.body ?? {});
  if (errors.length) return res.status(400).json({ errors });

  try {
    const [result] = await pool.execute(
      "UPDATE students SET name = ?, marks = ?, module_code = ? WHERE id = ?",
      [name, marks, moduleCode, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Student not found" });
    }
    const [rows] = await pool.execute(
      `SELECT s.id, s.name, s.marks, s.module_code, m.title AS module_title
       FROM students s JOIN modules m ON s.module_code = m.code WHERE s.id = ?`,
      [req.params.id]
    );
    return res.json(withGrade(rows[0]));
  } catch (err) {
    if (err.code === "ER_NO_REFERENCED_ROW_2") {
      return res.status(400).json({ error: "The selected module_code does not exist." });
    }
    throw err;
  }
});

// DELETE /api/students/:id
router.delete("/:id", async (req, res) => {
  const [result] = await pool.execute(
    "DELETE FROM students WHERE id = ?",
    [req.params.id]
  );
  if (result.affectedRows === 0) {
    return res.status(404).json({ error: "Student not found" });
  }
  return res.status(204).end();
});

export default router;
