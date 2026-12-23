# Database Design & Query Optimization

## 1. Schema Overview

The database uses four application tables plus Sanctum's `personal_access_tokens` (full MySQL DDL is in [schema.sql](./schema.sql)):

- `roles` (`id`, `name` UNIQUE, `description`)
- `users` (`id`, `role_id` -> `roles.id` `ON DELETE RESTRICT`, `name`, `email` UNIQUE, `password`)
- `tasks` (`id`, `user_id` -> `users.id` `ON DELETE CASCADE`, `title`, `description`, `status` ENUM, `priority` ENUM, `due_date`)
- `admin_audit_logs` (`id`, `admin_id` -> `users.id` `ON DELETE CASCADE`, `task_id` nullable without FK cascade so delete logs survive, `target_user_id` -> `users.id` `ON DELETE SET NULL`, `action`, `changes` JSON)

### Relationships

```text
roles (1) ────< users (N) ────< tasks (N)
                    │
                    └────< admin_audit_logs (N)
```

---

## 2. Optimized Queries & Index Choices

### Query 1 — User's Tasks Filtered by Status (`GET /api/tasks?status=todo`)

```sql
SELECT id, user_id, title, status, priority, due_date, created_at
FROM tasks
WHERE user_id = 2 AND status = 'todo'
ORDER BY due_date ASC, id DESC
LIMIT 10 OFFSET 0;
```

- **Index used:** `idx_tasks_user_status_due (user_id, status, due_date)`
- **Why this column order:** Equality filters (`user_id`, `status`) come first to narrow the B-tree slice immediately, followed by `due_date` for sorted pagination. Using `(status, user_id)` instead would perform worse because `user_id` has much higher cardinality than a 3-value `status` enum.
- **Fallback for unfiltered user list (`GET /api/tasks` without `status`):** `user_id` is still the leftmost prefix of `idx_tasks_user_status_due` and `idx_tasks_user_created (user_id, created_at)`.

### Query 2 — Admin All-Tasks View with Owner Info (`GET /api/tasks` as admin)

```sql
SELECT t.id, t.user_id, t.title, t.status, t.priority, t.due_date,
       u.name AS owner_name, u.email AS owner_email
FROM tasks t
INNER JOIN users u ON u.id = t.user_id
WHERE t.status = 'in-progress'
ORDER BY t.due_date ASC, t.id DESC
LIMIT 10 OFFSET 0;
```

- **Indexes used:** `idx_tasks_status_due (status, due_date)` on `tasks`, and `PRIMARY` (`users.id`) for the `INNER JOIN`.
- **Why a separate `(status, due_date)` index:** When an admin filters by `status` without filtering by a specific `user_id`, `idx_tasks_user_status_due` cannot be used efficiently via B-tree range prefix because `user_id` is omitted. `idx_tasks_status_due` covers the global admin status filter directly.

### Query 3 — Task Counts per User & Status (`GET /api/admin/users`)

```sql
SELECT user_id, status, COUNT(*) AS total
FROM tasks
GROUP BY user_id, status;
```

- **Index used:** `idx_tasks_user_status_due (user_id, status, due_date)`
- **Why it is fast:** Both `user_id` and `status` are the first two columns of the index, so the database computes `COUNT(*)` directly from the index without reading row data from the table (covering index scan). In `AdminController::users`, this avoids running `N` separate count queries per user.

---

## 3. Execution Plan Verification

### Verified Local Output (SQLite `EXPLAIN QUERY PLAN` on migrated & seeded schema)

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

**Note on the tie-breaker sort:** Both Q1 and Q2 filter using the intended composite index and sort the `due_date` prefix in index order; only the secondary `id DESC` tie-breaker triggers a small temp B-tree sort on the already-filtered slice. If the table grows to millions of rows, dropping `id DESC` (sorting `due_date ASC, id ASC`) or adding a descending index key in MySQL 8.0+ eliminates that secondary sort step completely.

### Running `EXPLAIN` on MySQL

Once WAMP MySQL is started and migrated, run [explain-queries.sql](./explain-queries.sql) to inspect InnoDB `EXPLAIN` rows (`type: ref`, `Extra: Using index` on Q3):

```bash
mysql -u root task_manager < docs/explain-queries.sql
```
