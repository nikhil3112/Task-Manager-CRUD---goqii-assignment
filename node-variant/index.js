import 'dotenv/config';
import express from 'express';
import jwt from 'jsonwebtoken';
import pg from 'pg';

const { Pool } = pg;

const app = express();
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
});

const ALLOWED_STATUSES = new Set(['todo', 'in-progress', 'done']);

function authenticateJwt(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Unauthenticated.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: Number(payload.sub),
      role: payload.role || 'user',
    };
    return next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

app.get('/api/tasks', authenticateJwt, async (req, res) => {
  const { status, page = '1', per_page = '10', user_id } = req.query;

  if (status && !ALLOWED_STATUSES.has(status)) {
    return res.status(422).json({
      message: 'The selected status is invalid.',
      errors: { status: ['Status must be todo, in-progress, or done.'] },
    });
  }

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const perPage = Math.min(Math.max(parseInt(per_page, 10) || 10, 1), 50);
  const offset = (pageNum - 1) * perPage;

  const conditions = [];
  const values = [];

  if (req.user.role !== 'admin') {
    values.push(req.user.id);
    conditions.push(`t.user_id = $${values.length}`);
  } else if (user_id) {
    values.push(Number(user_id));
    conditions.push(`t.user_id = $${values.length}`);
  }

  if (status) {
    values.push(status);
    conditions.push(`t.status = $${values.length}`);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const countQuery = `SELECT COUNT(*)::int AS total FROM tasks t ${whereSql}`;
    const countResult = await pool.query(countQuery, values);
    const total = countResult.rows[0]?.total ?? 0;

    const listValues = [...values, perPage, offset];
    const limitIdx = values.length + 1;
    const offsetIdx = values.length + 2;

    const listQuery = `
      SELECT
        t.id,
        t.user_id,
        t.title,
        t.description,
        t.status,
        t.priority,
        TO_CHAR(t.due_date, 'YYYY-MM-DD') AS due_date,
        t.created_at,
        t.updated_at,
        json_build_object('id', u.id, 'name', u.name, 'email', u.email) AS owner
      FROM tasks t
      INNER JOIN users u ON u.id = t.user_id
      ${whereSql}
      ORDER BY t.due_date ASC NULLS LAST, t.id DESC
      LIMIT $${limitIdx} OFFSET $${offsetIdx}
    `;

    const { rows } = await pool.query(listQuery, listValues);

    return res.json({
      data: rows,
      meta: {
        current_page: pageNum,
        last_page: Math.max(Math.ceil(total / perPage), 1),
        per_page: perPage,
        total,
      },
    });
  } catch (err) {
    console.error('Failed to query tasks:', err);
    return res.status(500).json({ message: 'Database error.' });
  }
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`Node/PostgreSQL task variant listening on port ${port}`);
});
