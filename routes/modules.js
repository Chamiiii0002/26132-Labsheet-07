import { Router } from "express";
import { pool } from "../db.js";

const router = Router();

router.get("/summary", async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT m.code, m.title, COUNT(s.id) AS students,
            ROUND(AVG(s.marks), 1) AS average_marks
     FROM modules m
     LEFT JOIN students s ON s.module_code = m.code
     GROUP BY m.code, m.title
     ORDER BY m.code`
  );
  res.json(rows.map((r) => ({
    ...r,
    students: Number(r.students),
    average_marks: r.average_marks === null ? null : Number(r.average_marks),
  })));
});

export default router;
