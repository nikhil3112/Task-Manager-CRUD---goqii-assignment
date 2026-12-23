# Database Design & Query Optimization

## 1. Schema Summary

MySQL DDL is in [schema.sql](./schema.sql). Tables:

- `roles` (`id`, `name` unique, `description`)
- `users` (`id`, `role_id` -> `roles.id` ON DELETE RESTRICT, `name`, `email` unique, `password`)
- `tasks` (`id`, `user_id` -> `users.id` ON DELETE CASCADE, `title`, `description`, `status` enum, `priority` enum, `due_date`)
- `admin_audit_logs` (`id`, `admin_id` -> `users.id` ON DELETE CASCADE, `task_id` nullable with index and no cascade FK so delete logs persist, `target_user_id` -> `users.id` ON DELETE SET NULL, `action`, `changes` JSON)

Relationships:
- `roles` (1) -> (*) `users`
- `users` (1) -> (*) `tasks`
- `users` (1) -> (*) `admin_audit_logs`

## 2. Optimized Queries & Indexing

### Query 1: User tasks filtered by status (`GET /api/tasks?status=todo`)

```sql
SELECT id, user_id, title, status, priority, due_date, created_at
FROM tasks
WHERE user_id = 2 AND status = 'todo'
ORDER BY due_date ASC, id DESC
LIMIT 10 OFFSET 0;
```

- **Index:** `idx_tasks_user_status_due (user_id, status, due_date)`
- **Reasoning:** Both equality predicates (`user_id` and `status`) come before the sort column (`due_date`). Placing high-cardinality `user_id` first narrows the B-tree lookup much faster than indexing `status` first. When `status` is omitted, `user_id` still matches the leftmost prefix (`idx_tasks_user_status_due` and `idx_tasks_user_created`).

### Query 2: Admin all-tasks list with owner info (`GET /api/tasks` as admin)

```sql
SELECT t.id, t.user_id, t.title, t.status, t.priority, t.due_date,
       u.name AS owner_name, u.email AS owner_email
FROM tasks t
INNER JOIN users u ON u.id = t.user_id
WHERE t.status = 'in-progress'
ORDER BY t.due_date ASC, t.id DESC
LIMIT 10 OFFSET 0;
```

- **Indexes:** `idx_tasks_status_due (status, due_date)` on `tasks` and `PRIMARY` (`users.id`) for the join.
- **Reasoning:** Admin views filter across all users without a `user_id` clause, so `idx_tasks_user_status_due` cannot be used via its leading column. Adding `idx_tasks_status_due` handles global status filtering + due date ordering directly.

### Query 3: Task counts per user and status (`GET /api/admin/users`)

```sql
SELECT user_id, status, COUNT(*) AS total
FROM tasks
GROUP BY user_id, status;
```

- **Index:** `idx_tasks_user_status_due (user_id, status, due_date)`
- **Reasoning:** Since `(user_id, status)` forms the leading prefix of the index, the database aggregates counts directly from the index without reading table rows (covering index scan), avoiding N+1 count queries when rendering the admin user filter.

## 3. Execution Plan Output

Verified on SQLite against the migrated and seeded schema:

```text
=== Q1_user_status_due ===
  SEARCH tasks USING INDEX idx_tasks_user_status_due (user_id=? AND status=?)
  USE TEMP B-TREE FOR RIGHT PART OF ORDER BY

=== Q2_admin_join_status ===
  SEARCH t USING INDEX idx_tasks_status_due (status=?)
  SEARCH u USING INTEGER PRIMARY KEY (rowid=?)
  USE TEMP B-TREE FOR RIGHT PART OF ORDER BY

=== Q3_counts_group_by ===
  SCAN tasks USING COVERING INDEX idx_tasks_user_status_due
```

Note: Q1 and Q2 filter through their composite indexes and use the `due_date` order; only the `id DESC` tie-breaker requires a small sort on the filtered rows (removing `id DESC` or adding a descending key in MySQL 8+ removes that extra sort if table size grows large).

To inspect InnoDB `EXPLAIN` output on MySQL:

```bash
mysql -u root task_manager < docs/explain-queries.sql
```
