# Task Manager

Full-stack Task Manager built with Laravel (REST API + Sanctum + MySQL/SQLite) and React (Vite + React Router + Bootstrap).

## Folder Structure

- `backend/` - Laravel REST API, migrations, seeders, policies, PHPUnit tests
- `frontend/` - React SPA (Bootstrap 5 + Axios + React Router)
- `docs/` - MySQL DDL (`schema.sql`), query index notes (`query-analysis.md`), and EXPLAIN queries (`explain-queries.sql`)
- `node-variant/` - Optional Express + PostgreSQL implementation of `GET /api/tasks`
- `docker-compose.yml` - Optional multi-container setup (MySQL, phpMyAdmin, Laravel, Nginx + React)

## Setup & Run (Local)

### 1. Backend (Laravel)

Create a MySQL database (`task_manager`) if running on MySQL/WAMP:

```sql
CREATE DATABASE task_manager CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Or for quick local testing without MySQL, set `DB_CONNECTION=sqlite` in `backend/.env` and create an empty `backend/database/database.sqlite` file.

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

API runs at `http://127.0.0.1:8000`.

### 2. Frontend (React)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` (Vite proxies `/api` requests to `http://127.0.0.1:8000`).

## Test Accounts (Seeded)

| Role | Email | Password |
| :--- | :--- | :--- |
| admin | `admin@example.com` | `Admin@123` |
| user | `nikhil@example.com` | `User@123` |
| user | `priya@example.com` | `User@123` |

## API Endpoints

| Method | Path | Access | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Registers a `user` account and returns Bearer token |
| `POST` | `/api/auth/login` | Public | Returns user details, Bearer token, and `expires_at` |
| `GET` | `/api/auth/me` | Auth | Returns logged-in user + role |
| `POST` | `/api/auth/logout` | Auth | Revokes current Sanctum token |
| `GET` | `/api/tasks` | Auth | Paginated list; supports `status`, `priority`, `search`, and `user_id` (admin) |
| `POST` | `/api/tasks` | Auth | Creates task (admin can set `user_id`) |
| `GET` | `/api/tasks/{id}` | Owner / Admin | `403` for other users' tasks |
| `PUT/PATCH` | `/api/tasks/{id}` | Owner / Admin | Updates task; logs admin edits on other users' tasks |
| `DELETE` | `/api/tasks/{id}` | Owner / Admin | Deletes task; logs admin deletes on other users' tasks |
| `GET` | `/api/admin/users` | Admin | Users list with per-status task counts |
| `GET` | `/api/admin/audit-logs` | Admin | Paginated admin audit history |

## Tests

```bash
cd backend
php artisan test
```

Tests run against SQLite `:memory:` (`backend/phpunit.xml`) and cover auth, token expiry (`401`), RBAC (`403`), task CRUD, status filtering, pagination, validation (`422`), and admin audit logs.

## Architecture Notes

- **Auth & Expiry:** Used Sanctum Bearer tokens with a 120-minute TTL (`SANCTUM_EXPIRATION=120`) instead of cookie sessions so the API works identically with React, Postman, or mobile clients. The React Axios interceptor clears session state if `expires_at` has passed or if the server returns `401`.
- **Authorization:** Roles live in the `roles` table (`admin`, `user`). Route-level access uses `EnsureRole` middleware (`role:admin`) and per-record ownership uses `TaskPolicy`.
- **Audit Logging:** `admin_audit_logs` stores admin changes/deletes on other users' tasks without a cascading FK on `task_id` so delete history is retained.
- **Database Indexes:** Composite indexes `(user_id, status, due_date)` and `(status, due_date)` are explained in `docs/query-analysis.md`.

## Tasks Status

- **Task 1 (Core CRUD):** Completed.
- **Task 2 (Auth & RBAC + Audit Log bonus):** Completed.
- **Task 3 (Schema & Query Optimization):** Completed (`docs/schema.sql`, `docs/query-analysis.md`). Note: MySQL service was stopped during local runs so query plans were verified on SQLite and `docs/explain-queries.sql` is ready to run against MySQL.
- **Task 4 (Docker):** Added `backend/Dockerfile`, `frontend/Dockerfile`, and `docker-compose.yml` using environment variables (not executed locally because Docker is not installed on this system).
- **Task 5 (Node.js / PostgreSQL):** Added Express + `pg` implementation of `GET /api/tasks` in `node-variant/` with comparison notes.
- **Task 6 (Cloud Deployment - Notes):** For AWS, I would deploy the React build (`npm run build`) to S3 + CloudFront, run the Laravel API on EC2 (or ECS) behind Nginx, use RDS MySQL for the database, keep secrets in AWS Secrets Manager / SSM Parameter Store, and automate `php artisan test` + deploy via GitHub Actions.
- **Task 7 (AI Feature - Notes):** To support Gemini-assisted priority/due-date suggestions, I would add a `POST /api/tasks/suggest` endpoint calling the Gemini API with task `title` and `description`, request strict JSON output (`priority`, `suggested_due_days`), validate against allowed enum values, and pre-fill the form with a silent fallback if the API fails.

Time spent: ~5-6 hours.
