# Node.js / PostgreSQL Variant (Task 5)

Re-implements the authenticated `GET /api/tasks` endpoint using Express and `pg` (PostgreSQL).

## Setup

```bash
cd node-variant
cp .env.example .env
npm install
npm start
```

## Key Differences vs. Laravel / MySQL Implementation

1. **Query Parameterization & Syntax**
   - Laravel/MySQL uses `?` positional bindings via PDO (`->where('status', $status)`).
   - PostgreSQL (`pg`) uses numbered `$1, $2, ...` placeholders, `::int` casting on `COUNT(*)`, `TO_CHAR` for date formatting, `json_build_object` for nested `owner`, and native `ORDER BY t.due_date ASC NULLS LAST`.
   - PostgreSQL would replace MySQL `ENUM` columns with `CHECK (status IN ('todo', 'in-progress', 'done'))` or a custom `CREATE TYPE`.

2. **Connection Pooling**
   - Traditional PHP-FPM creates a fresh request lifecycle per call (with optional persistent PDO connections), whereas Node.js keeps a long-lived process and manages a shared `pg.Pool` (`max: 10`) across concurrent requests.

3. **Auth Middleware**
   - Laravel validates Sanctum Bearer tokens by looking up hashed rows in `personal_access_tokens` (instant server-side revocation on logout).
   - The Express variant verifies a stateless JWT (`jsonwebtoken`) in `authenticateJwt`, avoiding a DB lookup per request while requiring a token denylist or short TTL if immediate revocation is needed.
