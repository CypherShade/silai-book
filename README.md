<a id="readme-top"></a>

<!-- PROJECT SHIELDS -->
[![CI][ci-shield]][ci-url]
[![Contributors][contributors-shield]][contributors-url]
[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url]
[![Pull Requests][prs-shield]][prs-url]
[![Last Commit][last-commit-shield]][last-commit-url]



<!-- PROJECT LOGO -->
<br />
<div align="center">
  <a href="https://github.com/CypherShade/silai-book">
    <img src="docs/images/logo.png" alt="SilaiBook logo" width="120" height="120">
  </a>

  <h1 align="center">SilaiBook</h1>

  <p align="center">
    <b>Darzi order and measurement tracker</b>
    <br />
    Every customer's measurements, saved. Every suit, tracked from cutting to delivery. No more paper registers.
    <br />
    <br />
    <a href="#usage"><strong>Explore the docs »</strong></a>
    <br />
    <br />
    <a href="#getting-started">Quick Start</a>
    &middot;
    <a href="https://github.com/CypherShade/silai-book/issues/new?labels=bug">Report Bug</a>
    &middot;
    <a href="https://github.com/CypherShade/silai-book/issues/new?labels=enhancement">Request Feature</a>
  </p>
</div>



<!-- TABLE OF CONTENTS -->
<details>
  <summary><b>Table of Contents</b></summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#the-problem">The Problem</a></li>
        <li><a href="#features">Features</a></li>
        <li><a href="#built-with">Built With</a></li>
        <li><a href="#architecture">Architecture</a></li>
        <li><a href="#project-structure">Project Structure</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
        <li><a href="#environment-variables">Environment Variables</a></li>
        <li><a href="#test-accounts">Test Accounts</a></li>
      </ul>
    </li>
    <li>
      <a href="#usage">Usage</a>
      <ul>
        <li><a href="#developer-guide">Developer Guide</a></li>
        <li><a href="#scripts">Scripts</a></li>
        <li><a href="#docker">Docker</a></li>
      </ul>
    </li>
    <li><a href="#api-reference">API Reference</a></li>
    <li><a href="#database">Database</a></li>
    <li><a href="#order-workflow">Order Workflow</a></li>
    <li><a href="#security">Security</a></li>
    <li><a href="#testing">Testing</a></li>
    <li><a href="#deployment">Deployment</a></li>
    <li><a href="#troubleshooting">Troubleshooting</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#course-concept-coverage">Course Concept Coverage</a></li>
    <li><a href="#team">Team</a></li>
    <li><a href="#license">License</a></li>
    <li><a href="#contact">Contact</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>



<!-- ABOUT THE PROJECT -->
## About The Project

<!-- Add a screenshot at docs/images/screenshot.png and uncomment:
[![SilaiBook Screenshot][product-screenshot]](https://github.com/CypherShade/silai-book)
-->

SilaiBook is a full-stack **Next.js** app for neighbourhood tailor shops (darzi) in Pakistan. It replaces the paper *naap* register and the "is my suit ready?" phone calls with:

* saved measurement profiles for every customer and every garment type
* order booking that never goes over the shop's daily stitching capacity
* a workflow that moves each piece from **Booked → Cutting → Stitching → Ready → Delivered**
* a QR code on every order slip that lets the customer check status from their phone
* karigar (craftsman) piece-rate payouts and shop reports

It is the semester project for the **Advanced Web Technologies** course (BS Computer Science, COMSATS University Islamabad). The frontend and the REST API live in one Next.js codebase, and **every team member builds both the frontend and the backend of their own modules**.

### The Problem

| Today, on paper | With SilaiBook |
| --- | --- |
| Measurements written in a register; customers lose their slips | Measurement profiles saved per customer and garment, with history |
| Shops overbook before Eid, then miss delivery dates | Daily capacity enforced inside a database transaction |
| Customers visit 3–4 times to ask if the suit is ready | QR status page + "ready" SMS notice |
| Karigar pay counted from memory, causing disputes | Payout recorded automatically for every delivered piece |
| No idea which days or garments are busiest | Reports: load per day, revenue, turnaround, payouts |

### Features

<table>
<tr>
<td valign="top" width="50%">

**👤 Customer**
- Register and log in
- View and manage own measurement profiles
- Track own orders and their status
- Check status without logging in, by scanning the QR code on the slip

**🪡 Karigar**
- "My pieces" mobile view: assigned items, measurements, design photos, due dates
- Move own items through Cutting → Stitching → Ready

</td>
<td valign="top" width="50%">

**🏪 Shop Owner**
- Dashboard: due today, overdue, ready but not collected, counts per status
- Shop settings: daily capacity, garment types, prices, karigar rates, closed dates (the pre-Eid "booking band")
- Customers: search, walk-ins, order history, balance due
- Measurement profiles per garment type (shalwar kameez, kurta, waistcoat, pant, ladies' suit, sherwani)
- Order booking with multiple items, design photos, capacity-checked due dates and advance payment
- Kanban board, order detail with history, photos and payments
- Karigar accounts and assignment
- Printable order slip PDF with QR code
- Reports with charts and CSV export

</td>
</tr>
</table>

**⚙️ Platform**
- JWT in an `httpOnly` cookie, 3 roles, ownership checks, route protection in `middleware.ts`
- Order state machine with valid and invalid transitions
- Event-driven side effects (`EventEmitter`): audit log, SMS outbox, karigar payouts
- Streamed PDF and CSV exports
- Separate status lookup service built on Node's native `http` module
- Rate limiting, Zod validation, parameterized SQL, origin check, CSP and security headers
- Dockerized development and deployment, CI on every pull request

<p align="right">(<a href="#readme-top">back to top</a>)</p>



### Built With

[![Next][Next.js]][Next-url]
[![React][React.js]][React-url]
[![TypeScript][TypeScript]][TypeScript-url]
[![Redux][Redux]][Redux-url]
[![Tailwind][Tailwind]][Tailwind-url]
[![Node][Node.js]][Node-url]
[![PostgreSQL][PostgreSQL]][PostgreSQL-url]
[![Neon][Neon]][Neon-url]
[![Docker][Docker]][Docker-url]
[![Cloudinary][Cloudinary]][Cloudinary-url]
[![GitHub Actions][GHA]][GHA-url]
[![Vitest][Vitest]][Vitest-url]

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js (App Router), React, TypeScript (strict) |
| **Frontend** | Server Components for read pages, Client Components for interactive parts, Redux Toolkit (`createAsyncThunk`), React Hook Form + Zod, Tailwind CSS, Recharts |
| **Backend** | Next.js Route Handlers (`app/api/**/route.ts`, Node.js runtime), own `withHandler()` middleware chain, `middleware.ts` |
| **Database** | PostgreSQL on [Neon](https://neon.tech), `pg` with raw parameterized SQL, `node-pg-migrate` |
| **Auth & security** | `jose` (JWT), `bcryptjs`, Zod, own rate limiter, CSP and security headers |
| **Files** | Cloudinary (design photos), `pdfkit` + `qrcode` (slips), `pg-query-stream` + `csv-stringify` (exports) |
| **Status service** | Node.js native `http` + `url`, `pg` |
| **DevOps** | Git + GitHub, Docker (multi-stage, `standalone` output), Docker Compose, GitHub Actions, ESLint, Prettier |
| **Testing** | Vitest, Postman, Playwright (optional) |
| **Hosting** | Render or Railway (Docker) for `web` and `status-lookup`, Neon, Cloudinary |

<p align="right">(<a href="#readme-top">back to top</a>)</p>



### Architecture

```mermaid
flowchart LR
    subgraph Browser
        P["Pages<br/>(Server + Client Components)"]
        Q["Customer phone<br/>(QR scan)"]
    end

    subgraph Docker["Docker Compose"]
        subgraph WEB["web: Next.js :3000"]
            MW["middleware.ts<br/>role guard"]
            RH["Route Handlers<br/>app/api/**"]
            SV["src/server/services<br/>SQL + business rules"]
        end
        SL["status-lookup<br/>native http :4002"]
        LOGS[("logs volume")]
    end

    subgraph Cloud
        DB[("PostgreSQL<br/>Neon")]
        CL[("Cloudinary")]
    end

    P -- "page request" --> MW
    P -- "fetch /api + JWT cookie" --> RH
    MW --> SV
    RH --> SV
    SV -- "SQL (pg)" --> DB
    RH -- "upload stream" --> CL
    RH -- "logs" --> LOGS
    Q -- "GET /s?t=" --> SL
    SL -- "read-only SQL" --> DB
```

**Two ways data reaches the screen:**

| Path | Used for | How |
| --- | --- | --- |
| **Server Component** | Reading: dashboard, reports, customer lists | The page runs on the server and calls a service function directly. No API call, no spinner, database never exposed. |
| **Client Component → Route Handler** | Changing: forms, the board, uploads | The component calls the REST API with `fetch`; the Route Handler checks auth, validates with Zod, calls the same service, returns JSON. |

Both paths share one service layer in `src/server/services`, so every business rule is written once.

> [!NOTE]
> `status-lookup` is a separate lightweight service, not a full microservices architecture, because it shares the same database.

<p align="right">(<a href="#readme-top">back to top</a>)</p>



### Project Structure

<details>
<summary>Expand the full file tree (with module owners)</summary>

```
silai-book/
├── docker-compose.yml                    [A]  web + status-lookup, logs volume
├── .env.example                          [A]
├── .gitignore                            [A]  (.env, node_modules, .next/, logs/)
├── README.md                             [A]  setup steps
├── .github/workflows/ci.yml              [A]  lint, typecheck, test, docker build
├── docs/postman/                         [A + B + C]  one collection per member
│
├── web/                                  Next.js app: frontend + backend
│   ├── Dockerfile                        [A]  dev stage + standalone prod stage
│   ├── .dockerignore                     [A]
│   ├── package.json                      [A]  every package installed in Wave 0
│   ├── next.config.ts                    [A]  standalone, headers, pdfkit external
│   ├── tsconfig.json                     [A]
│   ├── middleware.ts                     [A]  role guard + origin check
│   ├── migrations/
│   │   └── 001_initial_schema.js         [A]  all 13 tables
│   ├── seeds/seed.ts                     [A + B]
│   ├── logs/.gitkeep                     (logs volume mount point)
│   ├── tests/                            *.test.ts, owner = module owner
│   └── src/
│       ├── app/                          pages (frontend) + api (backend)
│       │   ├── layout.tsx                [A]  root layout, StoreProvider
│       │   ├── page.tsx                  [A]  landing page
│       │   ├── error.tsx, not-found.tsx  [A]
│       │   ├── (auth)/login/page.tsx     [A]
│       │   ├── (auth)/register/page.tsx  [A]
│       │   ├── owner/
│       │   │   ├── layout.tsx            [A]  owner nav (all links pre-made)
│       │   │   ├── page.tsx              [A]  dashboard
│       │   │   ├── settings/page.tsx     [A]
│       │   │   ├── customers/page.tsx    [B]
│       │   │   ├── customers/[id]/page.tsx  [B]
│       │   │   ├── orders/new/page.tsx   [B]
│       │   │   ├── reports/page.tsx      [B]
│       │   │   ├── board/page.tsx        [C]
│       │   │   ├── orders/[id]/page.tsx  [C]
│       │   │   └── karigars/page.tsx     [C]
│       │   ├── karigar/
│       │   │   ├── layout.tsx            [A]
│       │   │   └── pieces/page.tsx       [C]
│       │   ├── customer/
│       │   │   ├── layout.tsx            [A]
│       │   │   ├── orders/page.tsx       [B]
│       │   │   └── measurements/page.tsx [B]
│       │   └── api/                      Route Handlers = REST API
│       │       ├── health/route.ts       [A]
│       │       ├── auth/                 [A]  login, register, logout, me, password
│       │       ├── shop/route.ts         [A]
│       │       ├── garment-types/        [A]
│       │       ├── closed-dates/         [A]
│       │       ├── dashboard/route.ts    [A]
│       │       ├── customers/            [B]  incl. [id]/profiles
│       │       ├── profiles/[id]/route.ts  [B]
│       │       ├── capacity/route.ts     [B]
│       │       ├── orders/route.ts       [B]  create + list
│       │       ├── orders/[id]/route.ts  [B]  get one
│       │       ├── orders/[id]/payments/ [B]
│       │       ├── reports/              [B]  JSON + CSV exports
│       │       ├── orders/[id]/status/   [C]
│       │       ├── orders/[id]/history/  [C]
│       │       ├── orders/[id]/items/    [C]  status, karigar, photos
│       │       ├── orders/[id]/slip/     [C]  PDF stream
│       │       ├── photos/[id]/route.ts  [C]
│       │       └── karigars/             [C]  accounts + me/items
│       ├── components/
│       │   ├── ui/                       [A]  Button, Input, Card, Modal, Table
│       │   ├── nav/                      [A]  Sidebar, UserMenu
│       │   ├── customers/, booking/      [B]
│       │   ├── measurements/, charts/    [B]
│       │   ├── payments/PaymentsPanel.tsx  [B]
│       │   └── board/, orders/, files/   [C]  StatusBadge, OrderCard, PhotoUploader
│       ├── store/
│       │   ├── StoreProvider.tsx         [A]
│       │   ├── index.ts                  [A]  both slices pre-registered
│       │   ├── authSlice.ts              [A]
│       │   └── ordersSlice.ts            [C]  board thunks
│       ├── lib/
│       │   ├── apiClient.ts              [A]  fetch wrapper for client components
│       │   └── validators/
│       │       ├── auth.ts, shop.ts      [A]
│       │       ├── garments.ts, order.ts [B]
│       │       └── workflow.ts           [C]
│       └── server/                       server-only (never sent to browser)
│           ├── db.ts                     [A]  pg Pool + withTransaction()
│           ├── env.ts                    [A]
│           ├── auth/                     [A]  jwt.ts (jose), session.ts
│           ├── http/                     [A]  withHandler, AppError, rateLimit
│           ├── logger.ts                 [A]  log file write streams
│           ├── events/orderEvents.ts     [C]
│           ├── workflow/stateMachine.ts  [C]
│           └── services/
│               ├── shop.ts, dashboard.ts [A]
│               ├── customers.ts, profiles.ts  [B]
│               ├── booking.ts, payments.ts    [B]
│               ├── reports.ts, csv.ts         [B]
│               ├── workflow.ts, karigars.ts   [C]
│               └── storage.ts, pdf.ts         [C]
│
└── status-lookup/
    ├── Dockerfile                        [A]
    ├── package.json                      [A]  (only "pg")
    └── server.js                         [A]  http.createServer + URL
```

</details>

`[A]` Owais · `[B]` Maimoona · `[C]` Tehreem. A module's pages and its Route Handlers belong to the same member. See [Team](#team).

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- GETTING STARTED -->
## Getting Started

Follow these steps to get a local copy of SilaiBook running with Docker.

### Prerequisites

| Tool | Why |
| --- | --- |
| [Git](https://git-scm.com/) | Clone and branch |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Runs `web` and `status-lookup` with the same Node version for everyone |
| [Node.js LTS](https://nodejs.org/) | Optional: for running scripts and your editor's TypeScript support outside Docker |
| Neon `dev` connection string | Ask Owais. Never commit it. |
| Cloudinary URL | Ask Tehreem. Never commit it. |

### Installation

1. Clone the repo
   ```sh
   git clone https://github.com/CypherShade/silai-book.git
   cd silai-book
   ```
2. Create your environment file and fill in `DATABASE_URL`, `JWT_SECRET` and `CLOUDINARY_URL` (see [Environment Variables](#environment-variables))
   ```sh
   cp .env.example .env
   ```
3. Build and start everything
   ```sh
   docker compose up --build
   ```

   | Service | URL |
   | --- | --- |
   | SilaiBook (pages + API) | http://localhost:3000 |
   | API health check | http://localhost:3000/api/health |
   | Status lookup | http://localhost:4002/health |

   Code changes reload automatically. On Windows, if they don't, set `WATCHPACK_POLLING=true` in `.env`.
4. Database setup (**only when told to**). The shared `dev` database is created, migrated and seeded by Owais. Do not run these unless the team agreed in the group first:
   ```sh
   docker compose exec web npm run migrate     # apply new migrations
   docker compose exec web npm run seed        # load test data (dev only)
   ```
5. Editor support (optional)
   ```sh
   cd web && npm install    # gives your editor the types; the app itself runs in Docker
   ```

### Environment Variables

One `.env` file at the repo root, used by both containers.

| Variable | Example | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development` / `production` / `test` |
| `DATABASE_URL` | `postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/silaibook?sslmode=require` | Neon **pooled** connection string (`dev` branch for development) |
| `JWT_SECRET` | `a-long-random-string` | Secret for signing tokens (at least 32 characters) |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime |
| `APP_ORIGIN` | `http://localhost:3000` | The only origin allowed to call state-changing `/api` routes |
| `CLOUDINARY_URL` | `cloudinary://key:secret@cloud-name` | Photo storage |
| `STATUS_PORT` | `4002` | Status lookup service port |
| `STATUS_BASE_URL` | `http://localhost:4002` | Used in the QR code on order slips |
| `TRUST_PROXY` | `true` | Only when deployed behind Render/Railway: rate limits read the client IP from the proxy's (last) `X-Forwarded-For` entry. Leave empty locally. |
| `CLIENT_IP_HEADER` | `x-real-ip` | Optional, status service only: a header the host sets to the real client IP. Used only with `TRUST_PROXY=true`. |
| `LOG_DIR` | `/app/logs` | Where log files are written (Docker volume) |
| `WATCHPACK_POLLING` | `true` | Only if hot reload doesn't work in Docker on Windows |

> [!IMPORTANT]
> `.env` is in `.gitignore`. Only `.env.example`, with empty values, is committed. None of these variables start with `NEXT_PUBLIC_`, so none of them are ever sent to the browser.

### Test Accounts

Available on the `dev` database after seeding:

| Role | Phone | Password |
| --- | --- | --- |
| Owner | `03000000001` | `owner123` |
| Karigar | `03000000002` | `karigar123` |
| Customer | `03000000003` | `customer123` |

> [!WARNING]
> These exist only on the `dev` branch. Change them before any public demo.

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- USAGE -->
## Usage

### Developer Guide

Every module follows the same three layers. Build them in this order.

**1. Service: SQL and business rules (`src/server/services`)**

```ts
// src/server/services/customers.ts
import 'server-only';
import { db } from '@/server/db';

export async function searchCustomers(q: string) {
  const { rows } = await db.query(
    `SELECT id, name, phone FROM users
      WHERE role = 'customer' AND (name ILIKE $1 OR phone LIKE $1)
      ORDER BY name LIMIT 20`,
    [`%${q}%`]
  );
  return rows;
}
```

**2. Route Handler: the REST endpoint (`src/app/api`)**

```ts
// src/app/api/customers/route.ts
import { withHandler } from '@/server/http/handler';
import { searchCustomers } from '@/server/services/customers';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner'] }, async ({ req }) => {
  const q = req.nextUrl.searchParams.get('search') ?? '';
  return Response.json(await searchCustomers(q));
});
```

`withHandler()` is the project's Express-style middleware chain. It runs the rate limit, checks the JWT and role (401 / 403), validates the body with the Zod `schema` you pass (400), and turns any thrown `AppError` or Postgres error into a clean JSON response.

**3. Page: the UI (`src/app`)**

```tsx
// src/app/owner/customers/page.tsx  (Server Component: reads directly)
import { searchCustomers } from '@/server/services/customers';
import CustomerSearch from '@/components/customers/CustomerSearch';

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  const customers = await searchCustomers(q);
  return <CustomerSearch initial={customers} />;   // Client Component for typing + debounce
}
```

Client Components that change data call the API through `apiClient` (`src/lib/apiClient.ts`), which sends the cookie and throws typed errors.

**Rules of thumb**

* Reading data for a page → **Server Component** calling a service.
* Typing, clicking, dragging, uploading → **Client Component** (`'use client'`) calling `/api`.
* Anything touching the database or secrets lives in `src/server` and starts with `import 'server-only'`.
* Route Handlers that use `pg`, `fs`, `pdfkit` or Cloudinary export `runtime = 'nodejs'`.
* Share one Zod schema between the form and the Route Handler (`src/lib/validators`).

### Scripts

Run inside the container with `docker compose exec web <command>` (scripts live in `web/package.json`).

| Script | Does |
| --- | --- |
| `npm run dev` | Next.js dev server on port 3000 (used by Docker Compose) |
| `npm run build` | Production build (`standalone` output) |
| `npm start` | Start the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest |
| `npm run migrate` | Apply pending migrations |
| `npm run migrate:down` | Roll back the last migration |
| `npm run migrate:create -- <name>` | New timestamped migration file |
| `npm run seed` | Load test data (**dev branch only**) |
| `npm run seed:demo` | Load clean demo data (**main branch, Owais only**) |

### Docker

| Command | Does |
| --- | --- |
| `docker compose up --build` | First run, or after changing `package.json` |
| `docker compose up` | Daily start (code reloads on save) |
| `docker compose logs -f web` | Follow app logs |
| `docker compose exec web sh` | Shell inside the app container |
| `docker compose down` | Stop (keeps the logs volume) |
| `docker compose down -v` | ⚠️ Stop **and delete** volumes |

<details>
<summary>Compose file and volumes explained</summary>

```yaml
services:
  web:
    build: { context: ./web, target: dev }
    ports: ["3000:3000"]
    env_file: .env
    command: npm run dev
    volumes:
      - ./web:/app            # bind mount: live code reload
      - /app/node_modules     # keep the container's own packages
      - /app/.next            # keep the container's build cache
      - logs:/app/logs        # named volume: access and audit logs
  status-lookup:
    build: ./status-lookup
    ports: ["4002:4002"]
    env_file: .env
volumes:
  logs:
```

`web/Dockerfile` has two stages: `dev` (used above) and a production stage that runs `next build` with `output: 'standalone'` and starts `node server.js`. The production image is what Render or Railway runs.

| Volume | Type | Purpose |
| --- | --- | --- |
| `logs` | Named volume | Log files survive restarts and rebuilds |
| `./web:/app` | Bind mount | Edits on your laptop appear in the container |
| `/app/node_modules`, `/app/.next` | Anonymous volumes | Stop the bind mount from replacing the container's packages and build cache |

The database needs no volume (it lives on Neon), and photos need none (they live on Cloudinary).

</details>

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- API REFERENCE -->
## API Reference

Base URL: `http://localhost:3000/api` · Auth: `httpOnly` JWT cookie set by `/api/auth/login`

<details>
<summary><b>Auth (Owais)</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/auth/register` | Public |
| `POST` | `/auth/login` | Public (rate-limited) |
| `POST` | `/auth/logout` | Logged in |
| `GET` | `/auth/me` | Logged in |
| `PATCH` | `/auth/password` | Logged in |

</details>

<details>
<summary><b>Shop settings and dashboard (Owais)</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` / `PUT` | `/shop` | Logged in / Owner |
| `GET` | `/garment-types` | Logged in |
| `PUT` | `/garment-types/:code` | Owner |
| `POST` | `/closed-dates` | Owner |
| `DELETE` | `/closed-dates/:date` | Owner |
| `GET` | `/dashboard` | Owner |
| `GET` | `/health` | Public |

</details>

<details>
<summary><b>Customers, measurements, booking, payments, reports (Maimoona)</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` / `POST` | `/customers?search=` | Owner |
| `GET` | `/customers/:id` | Owner, Customer (own) |
| `GET` / `POST` | `/customers/:id/profiles` | Owner, Customer (own) |
| `PUT` | `/profiles/:id` | Owner, Customer (own) |
| `GET` | `/capacity?from=&to=` | Owner, Customer |
| `POST` | `/orders` | Owner (requires `Idempotency-Key` header) |
| `GET` | `/orders?status=&due=&karigar=` | Owner; Customer gets own |
| `GET` | `/orders/:id` | Owner, Customer (own), Karigar (assigned) |
| `POST` | `/orders/:id/payments` | Owner |
| `GET` | `/reports/payouts?month=` · `/reports/load` · `/reports/revenue` · `/reports/turnaround` | Owner |
| `GET` | `/reports/payouts/export` · `/reports/orders/export` | Owner (CSV stream) |

</details>

<details>
<summary><b>Workflow, karigars and files (Tehreem)</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `PATCH` | `/orders/:id/items/:itemId/status` | Karigar (assigned), Owner |
| `PATCH` | `/orders/:id/status` | Owner (Delivered); Owner or Customer own (Cancelled) |
| `GET` | `/orders/:id/history` | Owner, Customer (own) |
| `PATCH` | `/orders/:id/items/:itemId/karigar` | Owner |
| `GET` / `POST` | `/karigars` | Owner |
| `PATCH` | `/karigars/:id` | Owner |
| `GET` | `/karigars/me/items` | Karigar |
| `POST` | `/orders/:id/items/:itemId/photos` | Owner (multipart, images ≤ 3 MB) |
| `DELETE` | `/photos/:id` | Owner |
| `GET` | `/orders/:id/slip` | Owner, Customer (own) (PDF stream) |

</details>

<details>
<summary><b>Status lookup service (port 4002, native http)</b></summary>

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/s?t=<status_token>` | Anyone with the slip's QR link (random token per order) |
| `GET` | `/health` | Public |

</details>

**Status codes**

| Code | When |
| --- | --- |
| `200` / `201` / `204` | Success (201 includes a `Location` header) |
| `400` | Validation failed |
| `401` | Missing or invalid token |
| `403` | Wrong role, not the record's owner, or request from another origin |
| `404` | Not found |
| `409` | Day is full, duplicate phone or duplicate request |
| `422` | Invalid status transition |
| `429` | Rate limit hit |
| `500` | Unexpected error (logged, details hidden) |

**Error format**

```json
{
  "error": {
    "code": "INVALID_TRANSITION",
    "message": "Cannot move item from Booked to Ready",
    "requestId": "b1f2c3d4"
  }
}
```

Postman collections (one per member) are in [`docs/postman/`](docs/postman/).

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- DATABASE -->
## Database

### Two Neon branches

Owais creates the Neon project and both branches, and shares only the `dev` connection string.

| Branch | Used by | Contains | Who has the string |
| --- | --- | --- | --- |
| `main` | Deployed app, final demo | Clean demo data | Owais + hosting env vars only |
| `dev` | All three members, daily work | Test data | Whole team (shared privately) |

```mermaid
flowchart LR
    M1["Migration file<br/>in a PR"] --> R["Reviewed"] --> D["Run on dev"] --> T["Team tests"] --> G["Merged to Git main"] --> P["Owais runs it<br/>on Neon main"]
```

* Schema reaches `main` **only** through migration files. Nobody edits `main` by hand.
* Demo data reaches `main` **only** through `npm run seed:demo`.
* Test data from `dev` is never copied to `main`.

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
        uuid status_token UK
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

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- ORDER WORKFLOW -->
## Order Workflow

The state machine (`src/server/workflow/stateMachine.ts`) runs on each **order item**. An order becomes Ready when every item is Ready.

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

**Events fired on transitions** (`src/server/events/orderEvents.ts`, a Node `EventEmitter`):

| Event | Listener does |
| --- | --- |
| `order.statusChanged` | Appends to the audit log |
| `order.ready` | Queues an SMS in `sms_outbox` ("Your suit SB-1042 is ready") |
| `order.delivered` | Writes `karigar_payouts` rows |

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- SECURITY -->
## Security

| Threat | Protection |
| --- | --- |
| SQL injection | Parameterized queries only (`$1, $2`) |
| XSS | React escaping; no `dangerouslySetInnerHTML`; CSP and security headers in `next.config.ts`; status page escapes HTML |
| CSRF / cross-origin calls | `SameSite=Lax` cookie + `middleware.ts` rejects state-changing `/api` requests whose `Origin` is not `APP_ORIGIN` |
| Token theft by scripts | JWT stored in an `httpOnly` cookie, never in `localStorage` |
| Brute-force login | Rate limit: 5 attempts per minute on `/api/auth/login` |
| Flooding | Rate limits on write routes and per-IP limit in the status service |
| Bad input | Zod on every body and param, same schemas as the forms |
| Server code leaking to the browser | Everything in `src/server` imports `server-only` |
| Unauthorized access | `middleware.ts` guards page areas; `withHandler()` checks role and ownership on every API route |
| Leaked secrets | `.env` in `.gitignore`; no `NEXT_PUBLIC_` secrets |
| Order enumeration | Status page opens only with the order's random `status_token` (122 bits, printed in the slip's QR code); order numbers and phone digits open nothing |

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- TESTING -->
## Testing

```sh
docker compose exec web npm test
```

* **Unit:** `stateMachine.ts` (every valid and invalid transition), Zod schemas, services.
* **Route Handlers:** tests call the exported `GET` / `POST` functions with a `Request` and check status codes: 401/403 by role, 409 when the day is full, 422 on invalid transitions.
* Tests create rows with their own prefix and clean them up, so the shared `dev` database stays usable.
* CI runs lint, type-check, tests and a Docker build on every pull request.

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- DEPLOYMENT -->
## Deployment

| Part | Host | Notes |
| --- | --- | --- |
| `web` | Render or Railway | Built from `web/Dockerfile` (production stage); env vars set in the dashboard with the **`main`** branch string |
| `status-lookup` | Render or Railway | Built from `status-lookup/Dockerfile` |
| Database | Neon `main` branch | Migrations + `seed:demo` run by Owais |
| Photos | Cloudinary | Same account as development |

> [!NOTE]
> **Why not Vercel?** Serverless functions don't keep memory or files between requests, so the in-memory rate limiter, the `EventEmitter` listeners and the log files would not work reliably. A long-running Docker container keeps them working.

**Release checklist**

1. Merge freeze on `main`.
2. `DATABASE_URL=<main string> npm run migrate`
3. `DATABASE_URL=<main string> npm run seed:demo`
4. Deploy, then check `/api/health`, `:4002/health`, login and one full order.

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- TROUBLESHOOTING -->
## Troubleshooting

| Problem | Fix |
| --- | --- |
| First request takes a few seconds | Neon's free tier sleeps when idle. Normal. |
| `too many connections` | Use the **pooled** string (`-pooler` in host). Pool `max` is 5. |
| Saved changes don't appear | Set `WATCHPACK_POLLING=true` in `.env` (Windows), or keep the repo inside WSL. |
| `Module not found` after adding a package | `docker compose build web` |
| `pdfkit` font file not found | Check `serverExternalPackages: ['pdfkit']` in `next.config.ts`. |
| `server-only` build error | A client component imported something from `src/server`. Call the API instead. |
| 403 on every POST | `APP_ORIGIN` must exactly match the URL in the browser, including the port. |
| Redirected to login | Cookie expired or missing. Log in again. |
| `relation does not exist` | A migration has not run on `dev`. Ask in the group before running `npm run migrate`. |
| Photo upload fails | Check `CLOUDINARY_URL`; images only, max 3 MB. |

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- ROADMAP -->
## Roadmap

- [x] Project structure, Docker setup and CI
- [ ] Auth, shop settings and dashboard
- [ ] Customers, measurements and capacity-checked booking
- [ ] Workflow board, karigar view and order slips
- [ ] Reports and CSV exports
- [ ] Real SMS gateway instead of the outbox table
- [ ] Urdu interface
- [ ] Multiple shops per deployment
- [ ] Customer self-booking with online advance payment
- [ ] Offline mode for the karigar view

See the [open issues](https://github.com/CypherShade/silai-book/issues) for a full list of proposed features (and known issues).

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- CONTRIBUTING -->
## Contributing

### Branches

* `main` is protected: changes go in only through a pull request with **1 approval** and **green CI**.
* One branch per module slice, holding both its pages and its Route Handlers: `owais/auth`, `maimoona/booking`, `tehreem/workflow`.

### Daily loop

1. Update `main` and create your branch
   ```sh
   git checkout main && git pull
   git checkout -b maimoona/booking
   ```
2. Build the service, the Route Handler and the page
3. Commit your changes
   ```sh
   git commit -m "feat(booking): capacity transaction + new order page"
   ```
4. Sync with `main` and push
   ```sh
   git pull origin main
   git push -u origin maimoona/booking
   ```
5. Open a pull request on GitHub

### Commit style

[Conventional Commits](https://www.conventionalcommits.org/): `feat(scope): ...`, `fix(scope): ...`, `docs: ...`, `test: ...`, `refactor: ...`, `chore: ...`.

### Rules

* Never push to `main`. Never commit `.env`.
* Shared files have one owner (Owais): `package.json`, `next.config.ts`, `middleware.ts`, the layouts (nav), `store/index.ts`, `src/server/db.ts`, `src/server/http/*`, `docker-compose.yml`, `.env.example`. Need a new package, nav link or env var? Ask him.
* Every page and `route.ts` already exists as a stub from Wave 0; fill your own, don't create a parallel one.
* New migrations: `npm run migrate:create`, reviewed in the PR **before** running on `dev`. Post "running migration X" in the group first. Never edit a migration that has already run.
* Never run `DROP`, `TRUNCATE` or `DELETE` without `WHERE` on `dev`. Only Owais resets or re-seeds.
* Test data uses your prefix (`a-`, `b-`, `c-`).

### Definition of done

- [ ] Route Handlers use `withHandler()` with roles and a Zod schema; correct status codes
- [ ] Parameterized SQL only, inside `src/server/services`; schema changes are new reviewed migrations
- [ ] Pages work for the right role, with loading and error states
- [ ] `npm run typecheck` passes
- [ ] At least one test per endpoint group, passing in CI
- [ ] Requests added to your Postman collection
- [ ] You can explain the page, the Route Handler and the SQL in the viva

### Top contributors

<a href="https://github.com/CypherShade/silai-book/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=CypherShade/silai-book" alt="contrib.rocks image" />
</a>

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- COURSE CONCEPT COVERAGE -->
## Course Concept Coverage

| Course topic | Where in SilaiBook |
| --- | --- |
| Node.js core: modules, event loop, callbacks, events, NPM | `src/server` modules, non-blocking I/O, stream and server callbacks |
| `EventEmitter` | `orderEvents`: audit log, SMS outbox, payouts |
| Native `http` + `url` | `status-lookup` service |
| File system and streams | Log write streams, streamed PDF and CSV, upload stream to Cloudinary |
| PostgreSQL: joins, FKs, constraints, transactions, `GROUP BY` | 13 tables, booking transaction, reports |
| Routers, middleware, controllers, error handling | Next.js equivalents: file-based Route Handlers, `middleware.ts` + `withHandler()`, services, central error mapping |
| REST: URIs, methods, status codes, statelessness, idempotency | API design, `Idempotency-Key`, `PUT` vs `PATCH` |
| Auth: JWT, roles | `httpOnly` JWT cookie, 3 roles + ownership checks |
| Security: CORS/origin, validation, XSS, rate limiting, SQL injection | See [Security](#security) |
| Business workflow: state machine | Order item lifecycle with 422 on invalid moves |
| TypeScript | Whole codebase, strict mode |
| React: JSX, props, state, hooks, forms, Redux/Thunk | All pages, React Hook Form, `createAsyncThunk` on the board |
| Next.js: App Router, Server/Client Components, layouts, Route Handlers, middleware | The whole app |

Not used on purpose: MongoDB/Mongoose (PostgreSQL + JSONB chosen), the Express framework itself (replaced by Next.js Route Handlers as required), Angular (React/Next.js chosen), sessions/Passport (stateless JWT chosen).

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- TEAM -->
## Team

Every member builds **both the frontend and the backend** of their own modules.

| | Member | Modules | Backend | Frontend |
| --- | --- | --- | --- | --- |
| **A** | **Muhammad Owais** | Auth, Shop Settings, Dashboard, Status Lookup, Platform | Neon database, migrations, seed, `withHandler()`, auth and settings APIs, status service, Docker, CI, deploy | Scaffold, layouts, Login/Register, Settings, Dashboard |
| **B** | **Maimoona** | Customers, Measurements, Booking, Payments, Reports | Customers, profiles, booking transaction, payments, reports and CSV | Customer pages, measurement form, New Order, Payments panel, Reports |
| **C** | **Tehreem** | Workflow, Karigars, Board, Files, Events | State machine, status routes, EventEmitter, karigar API, Cloudinary, PDF | Board (Redux), order detail, karigar pages, photo uploader |

Built for **Advanced Web Technologies**, BS Computer Science, COMSATS University Islamabad.

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- LICENSE -->
## License

This project was built for academic purposes. All rights reserved by the authors unless a license file is added.

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- CONTACT -->
## Contact

Muhammad Owais · [@CypherShade](https://github.com/CypherShade)

Project Link: [https://github.com/CypherShade/silai-book](https://github.com/CypherShade/silai-book)

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- ACKNOWLEDGMENTS -->
## Acknowledgments

* [Next.js Documentation](https://nextjs.org/docs)
* [Neon Serverless Postgres](https://neon.tech/docs)
* [node-pg-migrate](https://salsita.github.io/node-pg-migrate/)
* [Zod](https://zod.dev)
* [Redux Toolkit](https://redux-toolkit.js.org)
* [Cloudinary](https://cloudinary.com/documentation)
* [Conventional Commits](https://www.conventionalcommits.org/)
* [Img Shields](https://shields.io)
* [Best-README-Template](https://github.com/othneildrew/Best-README-Template)

<div align="center">

**Made with 🧵 for every darzi who still writes measurements on paper.**

</div>

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- MARKDOWN LINKS & IMAGES -->
[ci-shield]: https://img.shields.io/github/actions/workflow/status/CypherShade/silai-book/ci.yml?branch=main&style=for-the-badge&label=CI
[ci-url]: https://github.com/CypherShade/silai-book/actions/workflows/ci.yml
[contributors-shield]: https://img.shields.io/github/contributors/CypherShade/silai-book.svg?style=for-the-badge
[contributors-url]: https://github.com/CypherShade/silai-book/graphs/contributors
[forks-shield]: https://img.shields.io/github/forks/CypherShade/silai-book.svg?style=for-the-badge
[forks-url]: https://github.com/CypherShade/silai-book/network/members
[stars-shield]: https://img.shields.io/github/stars/CypherShade/silai-book.svg?style=for-the-badge
[stars-url]: https://github.com/CypherShade/silai-book/stargazers
[issues-shield]: https://img.shields.io/github/issues/CypherShade/silai-book.svg?style=for-the-badge
[issues-url]: https://github.com/CypherShade/silai-book/issues
[prs-shield]: https://img.shields.io/github/issues-pr/CypherShade/silai-book.svg?style=for-the-badge
[prs-url]: https://github.com/CypherShade/silai-book/pulls
[last-commit-shield]: https://img.shields.io/github/last-commit/CypherShade/silai-book.svg?style=for-the-badge
[last-commit-url]: https://github.com/CypherShade/silai-book/commits/main
[product-screenshot]: docs/images/screenshot.png
[Next.js]: https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white
[Next-url]: https://nextjs.org/
[React.js]: https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[React-url]: https://react.dev/
[TypeScript]: https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white
[TypeScript-url]: https://www.typescriptlang.org/
[Redux]: https://img.shields.io/badge/Redux_Toolkit-764ABC?style=for-the-badge&logo=redux&logoColor=white
[Redux-url]: https://redux-toolkit.js.org/
[Tailwind]: https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white
[Tailwind-url]: https://tailwindcss.com/
[Node.js]: https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white
[Node-url]: https://nodejs.org/
[PostgreSQL]: https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white
[PostgreSQL-url]: https://www.postgresql.org/
[Neon]: https://img.shields.io/badge/Neon-00E599?style=for-the-badge&logo=neon&logoColor=black
[Neon-url]: https://neon.tech/
[Docker]: https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white
[Docker-url]: https://www.docker.com/
[Cloudinary]: https://img.shields.io/badge/Cloudinary-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white
[Cloudinary-url]: https://cloudinary.com/
[GHA]: https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white
[GHA-url]: https://github.com/features/actions
[Vitest]: https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white
[Vitest-url]: https://vitest.dev/
