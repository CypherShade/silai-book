<div align="center">

# 🧵 SilaiBook

### Darzi order and measurement tracker

**Every customer's measurements, saved. Every suit, tracked from cutting to delivery. No more paper registers.**

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Redux](https://img.shields.io/badge/Redux_Toolkit-764ABC?style=for-the-badge&logo=redux&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Neon](https://img.shields.io/badge/Neon-00E599?style=for-the-badge&logo=neon&logoColor=black)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Cloudinary](https://img.shields.io/badge/Cloudinary-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white)

[Features](#-features) ·
[Architecture](#-architecture) ·
[Quick start](#-quick-start) ·
[API](#-api-reference) ·
[Database](#-database) ·
[Team workflow](#-team-workflow) ·
[Team](#-team)

</div>

---

## 📌 About

SilaiBook is a full-stack web app for neighbourhood tailor shops (darzi) in Pakistan. It replaces the paper *naap* register and the "is my suit ready?" phone calls with:

- saved measurement profiles for every customer and every garment type,
- order booking that never goes over the shop's daily stitching capacity,
- a workflow that moves each piece from **Booked → Cutting → Stitching → Ready → Delivered**,
- a QR code on every order slip that lets the customer check status from their phone,
- karigar (craftsman) piece-rate payouts and shop reports.

It was built as the semester project for the **Advanced Web Technologies** course (BS Computer Science, COMSATS University Islamabad).

### The problem

| Today, on paper | With SilaiBook |
| --- | --- |
| Measurements written in a register; customers lose their slips | Measurement profiles saved per customer and garment, with history |
| Shops overbook before Eid, then miss delivery dates | Daily capacity enforced inside a database transaction |
| Customers visit 3–4 times to ask if the suit is ready | QR status page + "ready" SMS notice |
| Karigar pay counted from memory, causing disputes | Payout recorded automatically for every delivered piece |
| No idea which days or garments are busiest | Reports: load per day, revenue, turnaround, payouts |

---

## ✨ Features

### 👤 Customer
- Register and log in
- View and manage own measurement profiles
- Track own orders and their status
- Check status without logging in, by scanning the QR code on the slip

### 🏪 Shop Owner
- Shop settings: daily capacity, garment types, customer prices, karigar rates, closed dates (the pre-Eid "booking band")
- Customer management: search, walk-in customers without an app account, order history
- Measurement profiles per garment type (shalwar kameez, kurta, waistcoat, pant, ladies' suit, sherwani)
- Order booking with multiple items, design reference photos, due-date capacity check and advance payment
- Kanban board of all orders, today panel (due, overdue, ready but not collected)
- Assign items to karigars, deliver orders, record payments
- Printable order slip PDF with QR code
- Reports with charts and CSV export

### 🪡 Karigar
- "My pieces" mobile view: assigned items, measurements, design photos, due dates
- Move own items through Cutting → Stitching → Ready

### ⚙️ Platform
- JWT authentication with 3 roles and ownership checks
- Order state machine with valid and invalid transitions
- Event-driven side effects (`EventEmitter`): audit log, SMS outbox, karigar payouts
- Streamed PDF and CSV exports
- Separate status lookup service built on Node's native `http` module
- Rate limiting, input validation, parameterized SQL, CORS whitelist, security headers
- Dockerized development setup, CI on every pull request

---

## 🛠 Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React, Vite, React Router, Redux Toolkit (`createAsyncThunk`), React Hook Form, Zod, Axios, Tailwind CSS, Recharts |
| **Backend** | Node.js (LTS), Express, native `http` + `url` modules (status service) |
| **Database** | PostgreSQL on [Neon](https://neon.tech) (cloud), `pg` driver with raw parameterized SQL, `node-pg-migrate` |
| **Auth & security** | `jsonwebtoken`, `bcrypt`, `helmet`, `cors`, `express-rate-limit`, `express-validator`, Zod |
| **Files** | `multer` (memory storage), Cloudinary (photos), `pdfkit` + `qrcode` (slips), `pg-query-stream` + `csv-stringify` (exports) |
| **Logging** | `morgan` + `fs` write streams, stored in a Docker volume |
| **DevOps** | Git + GitHub, Docker, Docker Compose, GitHub Actions, ESLint, Prettier |
| **Testing** | Jest, Supertest, Postman |
| **Hosting** | Render or Railway (API + status service), Vercel (client), Neon (database), Cloudinary (photos) |

---

## 🏗 Architecture

```mermaid
flowchart LR
    subgraph Browser
        C["React client<br/>(Vite, Redux)"]
        Q["Customer phone<br/>(QR scan)"]
    end

    subgraph Docker["Docker Compose (development)"]
        API["api<br/>Express :5000"]
        SL["status-lookup<br/>native http :4002"]
        LOGS[("logs volume")]
    end

    subgraph Cloud
        DB[("PostgreSQL<br/>Neon")]
        CL[("Cloudinary<br/>design photos")]
    end

    C -- "REST + JWT" --> API
    Q -- "GET /s?o=&p=" --> SL
    API -- "SQL (pg)" --> DB
    SL -- "read-only SQL" --> DB
    API -- "upload stream" --> CL
    API -- "access + audit logs" --> LOGS
```

- **`client`**: one React app for all three roles, with role-protected routes.
- **`api`**: the main REST API (routers → middleware → controllers → SQL).
- **`status-lookup`**: a small separate service with no Express, used by the QR code. It keeps working even while the API is being redeployed.
- **Database**: one PostgreSQL database on Neon, shared by both services.

> The status lookup is a separate lightweight service, not a full microservices architecture, because both services share one database.

---

## 📁 Project Structure

```
silaibook/
├── docker-compose.yml                    [A]
├── .env.example                          [A]
├── .gitignore                            [A]  (.env, node_modules, uploads/, logs/)
├── README.md                             [A]  (setup steps)
├── .github/workflows/ci.yml              [A]
│
├── api/
│   ├── Dockerfile                        [A]
│   ├── .dockerignore                     [A]
│   ├── package.json                      [A]
│   ├── server.js                         [A]  starts app on PORT
│   ├── migrations/
│   │   └── 001_initial_schema.js         [A]  all 13 tables
│   ├── seeds/seed.js                     [A + B]
│   ├── uploads/.gitkeep                  (local fallback only; photos go to Cloudinary)
│   ├── logs/.gitkeep                     (logs volume mount point)
│   ├── src/
│   │   ├── app.js                        [A]  express(), middleware, routers, error handler
│   │   ├── config/
│   │   │   ├── env.js                    [A]
│   │   │   └── db.js                     [A]  pg Pool + withTransaction() helper
│   │   ├── middleware/
│   │   │   ├── authenticate.js           [A]
│   │   │   ├── requireRole.js            [A]
│   │   │   ├── validate.js               [A]
│   │   │   ├── rateLimiters.js           [A]
│   │   │   ├── upload.js                 [C]  multer config
│   │   │   ├── capacityGuard.js          [B]
│   │   │   └── errorHandler.js           [A]
│   │   ├── utils/
│   │   │   ├── AppError.js               [A]
│   │   │   ├── logger.js                 [A]  log file write streams
│   │   │   └── orderNumber.js            [B]
│   │   ├── events/orderEvents.js         [C]
│   │   ├── workflow/stateMachine.js      [C]
│   │   ├── validators/
│   │   │   ├── auth.schema.js            [A]
│   │   │   ├── garments.schema.js        [B]  Zod per garment type
│   │   │   └── order.schema.js           [B]
│   │   ├── routes/                       one file per module
│   │   │   ├── auth.routes.js            [A]
│   │   │   ├── shop.routes.js            [A]
│   │   │   ├── customers.routes.js       [B]
│   │   │   ├── profiles.routes.js        [B]
│   │   │   ├── orders.routes.js          [B + C]
│   │   │   ├── karigars.routes.js        [C]
│   │   │   ├── payments.routes.js        [B]
│   │   │   ├── files.routes.js           [C]
│   │   │   └── reports.routes.js         [B]
│   │   ├── controllers/                  same names, *.controller.js
│   │   └── services/
│   │       ├── pdf.service.js            [C]
│   │       └── csv.service.js            [B]
│   └── tests/                            *.test.js per module
│
├── status-lookup/
│   ├── Dockerfile                        [A]
│   ├── package.json                      [A]  (only "pg", no Express)
│   └── server.js                         [A]  http.createServer + URL
│
└── client/
    ├── package.json, vite.config.js      [A]
    └── src/
        ├── main.jsx, App.jsx             [A]
        ├── api/axios.js                  [A]  interceptor adds JWT
        ├── store/
        │   ├── index.js                  [A]
        │   ├── authSlice.js              [A]
        │   └── ordersSlice.js            [C]
        ├── routes/ProtectedRoute.jsx     [A]
        ├── components/                   shared UI (StatusBadge, OrderCard, ...)
        └── pages/
            ├── auth/                     [A]  Login, Register
            ├── owner/Settings.jsx        [A]
            ├── owner/Customers.jsx       [B]
            ├── owner/NewOrder.jsx        [B]
            ├── owner/Reports.jsx         [B]
            ├── owner/Board.jsx           [C]
            ├── owner/OrderDetail.jsx     [C]
            ├── karigar/MyPieces.jsx      [C]
            └── customer/MyOrders.jsx     [B]
```

`[A]` Owais · `[B]` Maimoona · `[C]` Tehreem. See [Team](#-team).

---

## 🚀 Quick Start

### Prerequisites

| Tool | Why |
| --- | --- |
| [Git](https://git-scm.com/) | Clone and branch |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Runs the API and the status service |
| [Node.js LTS](https://nodejs.org/) | Runs the React client (and the API, if not using Docker) |
| Neon `dev` connection string | Ask Owais. Never commit it. |
| Cloudinary URL | Ask Tehreem. Never commit it. |

### 1. Clone

```bash
git clone https://github.com/<owner>/silaibook.git
cd silaibook
```

### 2. Configure environment

```bash
cp .env.example .env
cp client/.env.example client/.env
```

Fill in `DATABASE_URL`, `JWT_SECRET` and `CLOUDINARY_URL` in `.env` (see [Environment variables](#-environment-variables)).

### 3. Start the backend

```bash
docker compose up --build
```

This builds two images, installs dependencies inside the containers, and starts:

| Service | URL |
| --- | --- |
| Express API | http://localhost:5000/api/health |
| Status lookup | http://localhost:4002/health |

### 4. Database (only when told to)

The shared `dev` database is already migrated and seeded by Owais. **Do not run these unless the team agreed in the group first:**

```bash
docker compose exec api npm run migrate     # apply new migrations
docker compose exec api npm run seed        # load test data (dev only)
```

### 5. Start the client

```bash
cd client
npm install
npm run dev
```

Open **http://localhost:5173**.

### Test accounts (dev seed)

| Role | Phone | Password |
| --- | --- | --- |
| Owner | `03000000001` | `owner123` |
| Karigar | `03000000002` | `karigar123` |
| Customer | `03000000003` | `customer123` |

> These exist only on the `dev` branch. Change them before any public demo.

---

## 🔐 Environment Variables

### Root `.env` (used by `api` and `status-lookup`)

| Variable | Example | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development` / `production` / `test` |
| `PORT` | `5000` | Express API port |
| `DATABASE_URL` | `postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/silaibook?sslmode=require` | Neon **pooled** connection string (`dev` branch for development) |
| `JWT_SECRET` | `a-long-random-string` | Secret for signing tokens |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Only origin allowed by CORS |
| `CLOUDINARY_URL` | `cloudinary://key:secret@cloud-name` | Photo storage |
| `STATUS_PORT` | `4002` | Status lookup service port |
| `STATUS_BASE_URL` | `http://localhost:4002` | Used in the QR code on order slips |
| `LOG_DIR` | `/app/logs` | Where log files are written (Docker volume) |

### `client/.env`

| Variable | Example | Description |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL for Axios |

> `.env` files are in `.gitignore`. Only `.env.example` files, with empty values, are committed.

---

## 🗄 Database

### Two Neon branches

| Branch | Used by | Contains | Who has the string |
| --- | --- | --- | --- |
| `main` | Deployed app, final demo | Clean demo data | Owais + hosting env vars only |
| `dev` | All three members, daily work | Test data | Whole team (shared privately) |

```mermaid
flowchart LR
    M1["Migration file<br/>in a PR"] --> R["Reviewed"] --> D["Run on dev"] --> T["Team tests"] --> G["Merged to Git main"] --> P["Owais runs it<br/>on Neon main"]
```

- Schema reaches `main` **only** through migration files. Nobody edits `main` by hand.
- Demo data reaches `main` **only** through `npm run seed:demo`.
- Test data from `dev` is never copied to `main`.

### Entity relationship diagram

```mermaid
erDiagram
    USERS ||--o{ MEASUREMENT_PROFILES : has
    USERS ||--o{ ORDERS : places
    USERS ||--o{ ORDER_ITEMS : "stitches (karigar)"
    GARMENT_TYPES ||--o{ MEASUREMENT_PROFILES : defines
    GARMENT_TYPES ||--o{ ORDER_ITEMS : "type of"
    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--o{ PAYMENTS : receives
    ORDERS ||--o{ ORDER_STATUS_HISTORY : logs
    ORDERS ||--o{ SMS_OUTBOX : queues
    ORDER_ITEMS ||--o{ ITEM_PHOTOS : has
    ORDER_ITEMS ||--o| KARIGAR_PAYOUTS : earns
    MEASUREMENT_PROFILES ||--o{ ORDER_ITEMS : "used by"
    DAY_CAPACITY ||--o{ ORDERS : "limits due date"

    USERS {
        int id PK
        text name
        text phone UK
        text password_hash
        text role
        bool is_active
    }
    GARMENT_TYPES {
        text code PK
        text name
        jsonb field_definitions
        int customer_price
        int karigar_rate
    }
    MEASUREMENT_PROFILES {
        int id PK
        int customer_id FK
        text garment_code FK
        jsonb measurements
        timestamptz taken_at
    }
    ORDERS {
        int id PK
        text order_no UK
        int customer_id FK
        date due_date
        text status
        int total
        text idempotency_key UK
    }
    ORDER_ITEMS {
        int id PK
        int order_id FK
        int profile_id FK
        int karigar_id FK
        text status
        int price
    }
    DAY_CAPACITY {
        date date PK
        int capacity
        int booked_pieces
    }
```

Also: `shop` (single row: name, daily capacity) and `closed_dates` (booking blocked).

### Booking transaction (no overbooking)

```sql
BEGIN;
INSERT INTO day_capacity (date, capacity, booked_pieces)
VALUES ($1, (SELECT daily_capacity FROM shop), 0)
ON CONFLICT (date) DO NOTHING;

SELECT capacity, booked_pieces FROM day_capacity WHERE date = $1 FOR UPDATE;
-- if booked_pieces + $2 > capacity → ROLLBACK, respond 409

UPDATE day_capacity SET booked_pieces = booked_pieces + $2 WHERE date = $1;
INSERT INTO orders (...) VALUES (...) RETURNING id;
INSERT INTO order_items (...) VALUES (...);
INSERT INTO payments (order_id, amount, method, kind) VALUES ($3, $4, $5, 'advance');
COMMIT;
```

Two people booking the last slot at the same moment: the second request waits on the row lock, sees the day is full, and gets **409 Conflict**.

---

## 🔄 Order Workflow

The state machine runs on each **order item**, since different karigars stitch different items. An order becomes Ready when every item is Ready.

```mermaid
stateDiagram-v2
    [*] --> Booked
    Booked --> Cutting: karigar / owner
    Cutting --> Stitching: karigar / owner
    Stitching --> Ready: karigar / owner
    Ready --> AlterationRequested: owner
    AlterationRequested --> Stitching: karigar / owner
    Ready --> Delivered: owner (balance paid)
    Booked --> Cancelled: owner / customer
    Delivered --> [*]
    Cancelled --> [*]
```

| Invalid move (examples) | Response |
| --- | --- |
| Booked → Ready (skipping work) | `422 Unprocessable Entity` |
| Cutting → Cancelled (fabric already cut) | `422` |
| Delivered / Cancelled → anything | `422` |
| Karigar moving someone else's item | `403 Forbidden` |
| Ready → Delivered with balance due | `422` |

**Events fired on transitions** (`orderEvents`, a Node `EventEmitter`):

| Event | Listener does |
| --- | --- |
| `order.statusChanged` | Appends to the audit log |
| `order.ready` | Queues an SMS in `sms_outbox` ("Your suit SB-1042 is ready") |
| `order.delivered` | Writes `karigar_payouts` rows |

---

## 📡 API Reference

Base URL: `http://localhost:5000/api` · Auth: `Authorization: Bearer <token>`

<details>
<summary><b>Auth and accounts</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/auth/register` | Public |
| `POST` | `/auth/login` | Public (rate-limited) |
| `GET` | `/auth/me` | Logged in |
| `PATCH` | `/auth/password` | Logged in |
| `POST` | `/karigars` | Owner |
| `PATCH` | `/karigars/:id` | Owner |

</details>

<details>
<summary><b>Shop settings</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/shop` | Logged in |
| `PUT` | `/shop` | Owner |
| `GET` | `/garment-types` | Logged in |
| `PUT` | `/garment-types/:code` | Owner |
| `POST` | `/closed-dates` | Owner |
| `DELETE` | `/closed-dates/:date` | Owner |

</details>

<details>
<summary><b>Customers and measurements</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/customers?search=` | Owner |
| `POST` | `/customers` | Owner (walk-in) |
| `GET` | `/customers/:id` | Owner, Customer (own) |
| `GET` | `/customers/:id/profiles` | Owner, Customer (own) |
| `POST` | `/customers/:id/profiles` | Owner, Customer (own) |
| `PUT` | `/profiles/:id` | Owner, Customer (own) |

</details>

<details>
<summary><b>Orders, workflow and karigar work</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/capacity?from=&to=` | Owner, Customer |
| `POST` | `/orders` | Owner (requires `Idempotency-Key` header) |
| `GET` | `/orders?status=&due=&karigar=` | Owner; Customer gets own |
| `GET` | `/orders/:id` | Owner, Customer (own), Karigar (assigned) |
| `PATCH` | `/orders/:id/items/:itemId/status` | Karigar (assigned), Owner |
| `PATCH` | `/orders/:id/status` | Owner (Delivered); Owner or Customer own (Cancelled) |
| `GET` | `/orders/:id/history` | Owner, Customer (own) |
| `PATCH` | `/orders/:id/items/:itemId/karigar` | Owner |
| `GET` | `/karigars/me/items` | Karigar |
| `POST` | `/orders/:id/payments` | Owner |

</details>

<details>
<summary><b>Files</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/orders/:id/items/:itemId/photos` | Owner (multipart, images ≤ 3 MB) |
| `DELETE` | `/photos/:id` | Owner |
| `GET` | `/photos/:id` | Owner, Customer (own), Karigar (assigned) |
| `GET` | `/orders/:id/slip.pdf` | Owner, Customer (own) |

</details>

<details>
<summary><b>Reports</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/reports/payouts?month=` | Owner |
| `GET` | `/reports/payouts.csv?month=` | Owner (streamed) |
| `GET` | `/reports/load?from=&to=` | Owner |
| `GET` | `/reports/revenue?year=` | Owner |
| `GET` | `/reports/turnaround` | Owner |
| `GET` | `/reports/orders.csv?from=&to=` | Owner (streamed) |

</details>

<details>
<summary><b>Status lookup service (port 4002, no Express)</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/s?o=SB-1042&p=4417` | Public (order number + last 4 phone digits) |
| `GET` | `/health` | Public |

</details>

### Status codes

| Code | When |
| --- | --- |
| `200` / `201` / `204` | Success (201 includes a `Location` header) |
| `400` | Validation failed |
| `401` | Missing or invalid token |
| `403` | Wrong role or not the owner of the record |
| `404` | Not found |
| `409` | Day is full, duplicate phone or duplicate request |
| `422` | Invalid status transition |
| `429` | Rate limit hit |
| `500` | Unexpected error (logged, details hidden) |

### Error format

```json
{
  "error": {
    "code": "INVALID_TRANSITION",
    "message": "Cannot move item from Booked to Ready",
    "requestId": "b1f2c3d4"
  }
}
```

A full Postman collection is in `docs/postman/`.

---

## 📜 Scripts

### `api/`

| Script | Does |
| --- | --- |
| `npm run dev` | Start with nodemon (used by Docker Compose) |
| `npm start` | Start in production mode |
| `npm run migrate` | Apply pending migrations |
| `npm run migrate:down` | Roll back the last migration |
| `npm run migrate:create -- <name>` | New timestamped migration file |
| `npm run seed` | Load test data (**dev branch only**) |
| `npm run seed:demo` | Load clean demo data (**main branch, Owais only**) |
| `npm test` | Jest + Supertest |
| `npm run lint` | ESLint |

### `client/`

| Script | Does |
| --- | --- |
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Production build |
| `npm run preview` | Preview the build |
| `npm run lint` | ESLint |

### Docker

| Command | Does |
| --- | --- |
| `docker compose up --build` | First run, or after changing `package.json` |
| `docker compose up` | Daily start (code reloads on save) |
| `docker compose logs -f api` | Follow API logs |
| `docker compose exec api sh` | Shell inside the API container |
| `docker compose down` | Stop (keeps the logs volume) |
| `docker compose down -v` | ⚠️ Stop **and delete** volumes |

---

## 🐳 Docker Setup

```yaml
services:
  api:
    build: ./api
    ports: ["5000:5000"]
    env_file: .env
    command: npm run dev
    volumes:
      - ./api:/app            # bind mount: live code reload
      - /app/node_modules     # keep the container's own packages
      - logs:/app/logs        # named volume: access and audit logs
  status-lookup:
    build: ./status-lookup
    ports: ["4002:4002"]
    env_file: .env
volumes:
  logs:
```

| Volume | Type | Purpose |
| --- | --- | --- |
| `logs` | Named volume | Log files survive container restarts and rebuilds |
| `./api:/app` | Bind mount | Edits on your laptop appear in the container; nodemon restarts |
| `/app/node_modules` | Anonymous volume | Stops the bind mount from replacing the container's Linux packages |

The database needs no volume (it lives on Neon), and photos need none (they live on Cloudinary).

---

## 🛡 Security

| Threat | Protection |
| --- | --- |
| SQL injection | Parameterized queries only (`$1, $2`), never string-built SQL |
| XSS | React escapes output; `dangerouslySetInnerHTML` is never used; status page escapes HTML; `helmet` headers |
| Brute-force login | `express-rate-limit`: 5 attempts per minute on `/auth/login` |
| Flooding | Rate limits on write routes and per-IP limit in the status service |
| Bad input | `express-validator` on every body and param; Zod for measurement JSON |
| Cross-site requests | CORS allows only `CLIENT_ORIGIN` |
| Password leaks | `bcrypt` hashes; passwords never returned or logged |
| Unauthorized access | JWT + `requireRole()` + ownership checks on every protected route |
| Leaked secrets | `.env` in `.gitignore`; secrets shared privately, never committed |
| Order enumeration | Status page needs order number **and** last 4 phone digits; same 404 for both wrong cases |

---

## 🧪 Testing

```bash
docker compose exec api npm test
```

- **Unit:** `stateMachine.js` (every valid and invalid transition), Zod schemas.
- **Integration (Supertest):** auth and roles, capacity transaction (409 when full), invalid transitions (422), CSV and PDF responses.
- Tests create their own data with a prefix and clean it up (or run inside a rolled-back transaction), so the shared `dev` database stays usable.
- CI runs lint, tests and a Docker build on every pull request (`.github/workflows/ci.yml`).

---

## 🤝 Team Workflow

### Branches

- `main` is protected: changes go in only through a pull request with **1 approval** and **green CI**.
- Branch names: `<name>/<module>`, for example `owais/auth`, `maimoona/booking`, `tehreem/workflow`.

### Daily loop

```bash
git checkout main && git pull
git checkout -b maimoona/booking
# ...code...
git commit -m "feat(booking): capacity transaction"
git pull origin main          # bring in teammates' work daily
git push -u origin maimoona/booking
# open a pull request on GitHub
```

### Commit style

[Conventional Commits](https://www.conventionalcommits.org/): `feat(scope): ...`, `fix(scope): ...`, `docs: ...`, `test: ...`, `refactor: ...`, `chore: ...`.

### Rules

- Never push to `main`. Never commit `.env`.
- Shared files have one owner (Owais): `app.js`, `db.js`, both `package.json` files, `docker-compose.yml`, `.env.example`. Need a new package or env var? Ask him.
- `orders.routes.js` is shared by Maimoona (booking block) and Tehreem (workflow block). Each edits only her own block.
- New migrations: `npm run migrate:create`, reviewed in the PR **before** running on `dev`. Post "running migration X" in the group first. Never edit a migration that has already run.
- Never run `DROP`, `TRUNCATE` or `DELETE` without `WHERE` on `dev`. Only Owais resets or re-seeds.
- Test data uses your prefix (`a-`, `b-`, `c-`).

### Definition of done

- [ ] Routes validated, role-protected, correct status codes
- [ ] Parameterized SQL only; schema changes are new reviewed migrations
- [ ] React page works for the right role, with loading and error states
- [ ] At least one test per endpoint group, passing in CI
- [ ] Requests added to your Postman collection
- [ ] You can explain the route, the SQL and the React code in the viva

---

## 🎓 Course Concept Coverage

| Course topic | Where in SilaiBook |
| --- | --- |
| Node.js core: modules, event loop, callbacks, events, NPM | Own modules, non-blocking I/O, stream and server callbacks |
| `EventEmitter` | `orderEvents`: audit log, SMS outbox, payouts |
| Native `http` + `url` | `status-lookup` service, no Express |
| File system and streams | Uploads, log write streams, streamed PDF and CSV |
| PostgreSQL: joins, FKs, constraints, transactions, `GROUP BY` | 13 tables, booking transaction, reports |
| Express: routers, middleware, controllers, error handler | `routes/`, `middleware/`, `controllers/`, `errorHandler.js` |
| REST: URIs, methods, status codes, statelessness, idempotency | API design, `Idempotency-Key`, `PUT` vs `PATCH` |
| Auth: JWT, roles | 3 roles + ownership checks |
| Security: CORS, validation, XSS, rate limiting, SQL injection | See [Security](#-security) |
| Business workflow: state machine | Order item lifecycle with 422 on invalid moves |
| React: JSX, props, state, hooks, forms, Redux/Thunk | All pages, React Hook Form, `createAsyncThunk` |

Not used on purpose: MongoDB/Mongoose (PostgreSQL + JSONB chosen), Angular (React chosen), sessions/Passport (stateless JWT chosen).

---

## ☁️ Deployment

| Part | Host | Notes |
| --- | --- | --- |
| `api` | Render or Railway | Built from `api/Dockerfile`; env vars set in the host dashboard with the **`main`** branch string |
| `status-lookup` | Render or Railway | Built from `status-lookup/Dockerfile` |
| `client` | Vercel | `VITE_API_URL` set to the live API URL |
| Database | Neon `main` branch | Migrations + `seed:demo` run by Owais |
| Photos | Cloudinary | Same account as development |

Release checklist:
1. Merge freeze on `main`.
2. `DATABASE_URL=<main string> npm run migrate`
3. `DATABASE_URL=<main string> npm run seed:demo`
4. Deploy services, then check `/api/health`, `/health`, login and one full order.

---

## 🧯 Troubleshooting

| Problem | Fix |
| --- | --- |
| First request takes a few seconds | Neon's free tier suspends when idle. Normal. |
| `too many connections` | Use the **pooled** string (`-pooler` in host). Pool `max` is 5. |
| `ECONNREFUSED` from the client | Is `docker compose up` running? Is `VITE_API_URL` correct? |
| CORS error | `CLIENT_ORIGIN` must exactly match the client URL, including the port. |
| Code changes not showing | Check the bind mount; on Windows, keep the repo inside WSL for fast reloads. |
| New package not found in container | `docker compose build api` after changing `package.json`. |
| Photo upload fails | Check `CLOUDINARY_URL`; images only, max 3 MB. |
| `relation does not exist` | A migration has not run on `dev`. Ask in the group before running `npm run migrate`. |
| 401 on every request | Token expired. Log in again. |

---

## 🗺 Roadmap

- [ ] Real SMS gateway instead of the outbox table
- [ ] Urdu interface
- [ ] Multiple shops per deployment
- [ ] Customer self-booking with online advance payment
- [ ] Offline mode for the karigar view

---

## 👥 Team

| | Member | Role | Modules |
| --- | --- | --- | --- |
| **A** | **Muhammad Owais** | Platform lead | Database (Neon), Docker, Express API core, Auth, Shop Settings, Status Lookup service, security, logging, CI, deployment |
| **B** | **Maimoona** | Measurements and booking | Customers, Measurement Profiles, Order Booking, Payments, Reports and CSV |
| **C** | **Tehreem** | Workflow and production | State Machine, Karigar accounts and work, Board, Files (Cloudinary, PDF), Events |

Built for **Advanced Web Technologies**, BS Computer Science, COMSATS University Islamabad.

---

## 📄 License

This project was built for academic purposes. All rights reserved by the authors unless a license file is added.

<div align="center">

**Made with 🧵 for every darzi who still writes measurements on paper.**

</div>