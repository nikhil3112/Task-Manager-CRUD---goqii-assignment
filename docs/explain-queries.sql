-- Run against WAMP MySQL after migrating and seeding:
-- mysql -u root task_manager < docs/explain-queries.sql

-- 1. Regular user tasks filtered by status and ordered by due date
EXPLAIN
SELECT id, user_id, title, status, priority, due_date, created_at
FROM tasks
WHERE user_id = 2 AND status = 'todo'
ORDER BY due_date ASC, id DESC
LIMIT 10 OFFSET 0;

-- 2. Admin view of tasks filtered by status with owner details
EXPLAIN
SELECT t.id, t.user_id, t.title, t.status, t.priority, t.due_date, u.name AS owner_name, u.email AS owner_email
FROM tasks t
INNER JOIN users u ON u.id = t.user_id
WHERE t.status = 'in-progress'
ORDER BY t.due_date ASC, t.id DESC
LIMIT 10 OFFSET 0;

-- 3. Task counts grouped by user and status
EXPLAIN
SELECT user_id, status, COUNT(*) AS total
FROM tasks
GROUP BY user_id, status;
