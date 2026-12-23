# Task Manager — Full-Stack Assessment

Full-stack Task Manager with role-based access control built with **Laravel** (REST API + Sanctum + MySQL) and **React** (Vite + React Router).

## Project Structure

```text
task-manager/
├── backend/          # Laravel REST API, migrations, seeders, policies, PHPUnit tests
├── frontend/         # React SPA (Vite + Axios + React Router)
├── docs/
│   ├── schema.sql          # MySQL DDL for roles, users, tasks, admin_audit_logs
│   ├── query-analysis.md   # Optimized queries, index rationale, and EXPLAIN output
│   └── explain-queries.sql # Ready-to-run MySQL EXPLAIN script
├── node-variant/     # Optional Task 5: Express + PostgreSQL GET /api/tasks endpoint
├── docker-compose.yml
└── .env.example
```

## Local Setup (PHP / MySQL / React)

### 1. Database & Backend (Laravel)

Create the MySQL database in WAMP/phpMyAdmin (or MySQL CLI):

```sql
CREATE DATABASE task_manager CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Configure and migrate the backend:

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

The API runs at `http://127.0.0.1:8000`.

### 2. Frontend (React)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

The React app runs at `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:8000` via `vite.config.js`.

## Seeded Test Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@example.com` | `Admin@123` |
| User | `nikhil@example.com` | `User@123` |
| User | `priya@example.com` | `User@123` |

## API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new `user` account and return Bearer token |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue token with 120-min expiry |
| `GET` | `/api/auth/me` | Authenticated | Get logged-in user and role |
| `POST` | `/api/auth/logout` | Authenticated | Revoke current access token |
| `GET` | `/api/tasks` | Authenticated | List tasks (`user`: own tasks; `admin`: all tasks) with `status`, `search`, `user_id`, and `page` filters |
| `POST` | `/api/tasks` | Authenticated | Create a task (admins can assign `user_id`) |
| `GET` | `/api/tasks/{id}` | Owner / Admin | View single task (`403` if unauthorized) |
| `PUT/PATCH` | `/api/tasks/{id}` | Owner / Admin | Update task (`403` if unauthorized; logs admin edits on other users' tasks) |
| `DELETE` | `/api/tasks/{id}` | Owner / Admin | Delete task (`403` if unauthorized; logs admin deletes on other users' tasks) |
| `GET` | `/api/admin/users` | Admin | List users with per-status task counts |
| `GET` | `/api/admin/audit-logs` | Admin | Paginated audit trail of admin actions on other users' tasks |

## Running Tests

```bash
cd backend
php artisan test
```

PHPUnit runs against an in-memory SQLite database configured in `backend/phpunit.xml` and covers registration, login, token expiry (`401`), RBAC (`403` on cross-user access and admin endpoints), CRUD, status filtering, pagination, audit logging, and seeders.

## Key Design Decisions

- **Authentication & Token Expiry:** Chose Sanctum Bearer tokens with an explicit `expires_at` timestamp (`SANCTUM_EXPIRATION=120` minutes) instead of cookie sessions so the API stays decoupled for React, Postman, or mobile clients. The frontend clears stored auth state both proactively when `expires_at` passes and reactively on `401` responses.
- **Role-Based Access Control:** Stored roles in a normalized `roles` table referenced by `users.role_id`. Route-level admin access is enforced by `EnsureRole` middleware (`role:admin`), while record-level ownership checks live in `TaskPolicy`.
- **Admin Audit Trail:** Updates and deletions performed by an admin on another user's task are recorded in `admin_audit_logs` with a field-level diff (`changes` JSON). `task_id` intentionally has no cascading foreign key so delete records remain intact.
- **Query Optimization:** Composite indexes (`idx_tasks_user_status_due` and `idx_tasks_status_due`) match the filter and sort columns used in `TaskController::index` and `AdminController::users`. See [docs/query-analysis.md](./docs/query-analysis.md) for SQL and execution plans.

## Assessment Tasks Checklist

- **Task 1 — Full-Stack CRUD App (Core):** Completed. Laravel REST API + React UI for listing, creating, editing, quick-updating status, deleting, filtering by status/search, and pagination with loading and error states.
- **Task 2 — Authentication & Authorization (Core):** Completed. Bcrypt password hashing, Sanctum Bearer tokens with 120-minute expiration, `admin`/`user` RBAC (`401`/`403`), protected React routes, and admin audit logging bonus.
- **Task 3 — Database Design & Query Optimization (Core):** Completed. Formal DDL in [docs/schema.sql](./docs/schema.sql) and query/index analysis in [docs/query-analysis.md](./docs/query-analysis.md). (Note: MySQL service was stopped on the local WAMP machine during initial testing, so execution plans were verified on SQLite and [docs/explain-queries.sql](./docs/explain-queries.sql) is included to run directly against MySQL.)
- **Task 4 — Docker Containerization (Optional):** Dockerfiles (`backend/Dockerfile`, `frontend/Dockerfile`) and `docker-compose.yml` (MySQL 8, phpMyAdmin, Laravel, Nginx+React) are configured using environment variables. Not executed locally because Docker is not installed on this machine.
- **Task 5 — Node.js / PostgreSQL Variant (Optional):** Implemented `GET /api/tasks` in [node-variant/index.js](./node-variant/index.js) using Express, `pg.Pool`, and JWT middleware, with a comparison note in [node-variant/README.md](./node-variant/README.md).
- **Task 6 — Cloud Deployment (Optional, Described):** For AWS free-tier/low-cost deployment, I would host the built React static bundle on S3 + CloudFront, run the Laravel API container on an EC2 instance (or ECS/App Runner) behind Nginx with HTTPS, and move MySQL to RDS. Secrets (`APP_KEY`, `DB_PASSWORD`) would live in AWS Systems Manager Parameter Store / Secrets Manager injected into the runtime environment, with GitHub Actions running `php artisan test`, `npm run build`, and deploying on merges to `main`.
- **Task 7 — AI Feature (Optional, Described):** To add Gemini-assisted priority/category suggestions without blocking task creation, I would add a `POST /api/tasks/suggest` endpoint calling the Gemini REST API with `title` and `description`, asking for strict JSON (`{"priority":"low|medium|high","suggested_due_days":3}`), validating the parsed output against the allowed enum before pre-filling the React form, and falling back silently to defaults on timeout.

## Time Spent

Approximately 5.5 hours (schema & API: 2h, React UI: 1.5h, tests & query analysis: 1h, optional Docker/Node variant & documentation: 1h).
