<a id="readme-top"></a>

<div align="center">

<img src="docs/images/banner.jpg" alt="SilaiBook. Cut to fit, ready on time" width="100%">

<br><br>

[![CI](https://img.shields.io/github/actions/workflow/status/CypherShade/silai-book/ci.yml?branch=main&style=flat-square&label=CI&labelColor=2a2033)](https://github.com/CypherShade/silai-book/actions/workflows/ci.yml)
[![Last commit](https://img.shields.io/github/last-commit/CypherShade/silai-book?style=flat-square&labelColor=2a2033&color=f07f2d)](https://github.com/CypherShade/silai-book/commits/main)
[![Contributors](https://img.shields.io/github/contributors/CypherShade/silai-book?style=flat-square&labelColor=2a2033&color=6a5876)](https://github.com/CypherShade/silai-book/graphs/contributors)

**[Live site](https://silaibook-production.up.railway.app)** · **[See it](#see-it)** · **[Features](#features)** · **[Run it](#run-it-in-3-steps)** · **[How it works](#how-it-works)** · **[API](#api-reference)** · **[Team](#team)**

</div>

<br>

> *"Bhai, mera suit ready hai?"*
>
> Every darzi hears it all day. The answer is in a paper register, somewhere under the cloth. **SilaiBook puts it on the customer's phone.**

SilaiBook is a full-stack Next.js app that runs a tailor shop: it saves each customer's measurements, never books more suits than the shop can stitch, follows every piece from cutting to delivery, and works out what each karigar has earned.

<img src="docs/images/journey.jpg" alt="Five steps: booked, cutting, stitching, ready, delivered" width="100%">

## See it

<table>
<tr>
<td width="50%" valign="top"><img src="docs/images/board.jpg" alt="The board, grouped by due date"><br><b>The board.</b> Late work is on top. One button moves a piece to its next step.</td>
<td width="50%" valign="top"><img src="docs/images/neworder.jpg" alt="The new order page with a calendar"><br><b>New order.</b> The calendar shows how many pieces each day can still take.</td>
</tr>
<tr>
<td valign="top"><img src="docs/images/order.jpg" alt="An order with its next step, balance and history"><br><b>One order.</b> Next step, balance, measurements and history on one screen.</td>
<td valign="top"><img src="docs/images/reports.jpg" alt="Reports with charts"><br><b>Reports.</b> Busy days, money in, money still to collect, karigar pay.</td>
</tr>
</table>

### In the karigar's hand, and the customer's pocket

<img src="docs/images/phones.jpg" alt="A darzi in his shop beside the karigar and customer phone screens" width="100%">

The karigar opens a piece and sees the sizes and one big button. The customer sees where the suit is and what is left to pay.

### The slip that answers the phone

<table>
<tr>
<td width="42%"><img src="docs/images/slip.jpg" alt="A printed order slip with a QR code"></td>
<td width="58%" valign="top"><br><b>Printed at booking, in the shop's own name.</b><br><br>The customer scans the QR code and sees the order: no app, no login, no phone call.<br><br>📏 &nbsp;Every piece, and who it is for<br>📅 &nbsp;The due date, big and clear<br>💰 &nbsp;Total, advance and balance<br>🇵🇰 &nbsp;Urdu names print properly</td>
</tr>
</table>

## Why a darzi needs it

| 📒 Today, on paper | 🧵 With SilaiBook |
| --- | --- |
| Measurements written in a register; customers lose their slips | Measurement profiles saved per customer and garment, with history |
| Shops overbook before Eid, then miss delivery dates | Daily capacity enforced inside a database transaction |
| Customers visit 3–4 times to ask if the suit is ready | A QR code on the slip shows the status any time |
| Karigar pay counted from memory, causing disputes | Payout recorded automatically for every delivered piece |
| No idea which days or garments are busiest | Reports: load per day, revenue, turnaround, payouts |

## Features

| 🏪 Shop owner | 🪡 Karigar | 👤 Customer |
| --- | --- | --- |
| Today page: late, due and ready orders | Own work list, made for a phone | Own orders with a progress line |
| Booking with capacity-checked due dates | Sizes and design photos for each piece | Own measurements, with history |
| Board with one-tap next steps | Cutting, Stitching and Ready in one tap | Balance left to pay |
| Payments, slips with a QR code, CSV files | Edit own name, phone and password | Create or change own login |
| Karigars, piece rates and monthly pay | | Follow an order by QR, without logging in |

**Under the hood:** role-based access on every route, a state machine for every piece, row locks that stop overbooking, retry-safe booking, streamed PDF and CSV files, and Urdu names on printed slips.

<p align="center"><img src="docs/images/stitch.svg" alt="" width="100%"></p>

## Built with

<p align="center">
<img src="https://img.shields.io/badge/Next.js_15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15">
<img src="https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19">
<img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
<img src="https://img.shields.io/badge/Redux_Toolkit-764ABC?style=flat-square&logo=redux&logoColor=white" alt="Redux Toolkit">
<img src="https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
<img src="https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js">
<img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL">
<img src="https://img.shields.io/badge/Neon-00E599?style=flat-square&logo=neon&logoColor=black" alt="Neon">
<img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker">
<img src="https://img.shields.io/badge/Cloudinary-3448C5?style=flat-square&logo=cloudinary&logoColor=white" alt="Cloudinary">
<img src="https://img.shields.io/badge/GitHub_Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white" alt="GitHub Actions">
<img src="https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest">
</p>

<details>
<summary>What each one does</summary>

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
| **Hosting** | Railway (Docker) for `web` and `status-lookup`, Neon, Cloudinary |

</details>

## Run it in 3 steps

You need [Git](https://git-scm.com/), [Docker Desktop](https://www.docker.com/products/docker-desktop/), a [Neon](https://neon.tech) database link and a [Cloudinary](https://cloudinary.com) link.

```sh
# 1. Get the code
git clone https://github.com/CypherShade/silai-book.git && cd silai-book

# 2. Make your settings file, then fill in DATABASE_URL, JWT_SECRET and CLOUDINARY_URL
cp .env.example .env

# 3. Start everything
docker compose up --build
```

Open **http://localhost:3000**. The status page for QR codes runs on http://localhost:4002.

**Try all three roles** (test database only):

| Role | Phone | Password |
| --- | --- | --- |
| Owner | `03000000001` | `owner123` |
| Karigar | `03000000002` | `karigar123` |
| Customer | `03000000003` | `customer123` |

<details>
<summary>First time with an empty database</summary>

```sh
docker compose exec web npm run migrate     # create the tables
docker compose exec web npm run seed        # load the test accounts and sample orders
```

The team's shared `dev` database is already set up. Agree in the group before you run these on it.

</details>

<details>
<summary>Every setting in <code>.env</code></summary>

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
| `TRUST_PROXY` | `true` | Only when deployed behind a proxy such as Railway: rate limits read the client IP from the proxy's (last) `X-Forwarded-For` entry. Leave empty locally. |
| `CLIENT_IP_HEADER` | `x-real-ip` | Optional: a header the host sets to the visitor's real address, for the rate limits. Used only with `TRUST_PROXY=true`. |
| `LOG_DIR` | `/app/logs` | Where log files are written (Docker volume) |
| `WATCHPACK_POLLING` | `true` | Only if hot reload doesn't work in Docker on Windows |

> [!IMPORTANT]
> `.env` is in `.gitignore`. Only `.env.example`, with empty values, is committed. None of these variables start with `NEXT_PUBLIC_`, so none of them are ever sent to the browser.

</details>

<details>
<summary>Scripts and Docker commands</summary>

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
| `npm run seed:demo` | Load clean demo data (**Neon `production` branch, Owais only**) |

| Command | Does |
| --- | --- |
| `docker compose up --build` | First run, or after changing `package.json` |
| `docker compose up` | Daily start (code reloads on save) |
| `docker compose logs -f web` | Follow app logs |
| `docker compose exec web sh` | Shell inside the app container |
| `docker compose down` | Stop (keeps the logs volume) |
| `docker compose down -v` | ⚠️ Stop **and delete** volumes |

</details>

<details>
<summary>Something not working?</summary>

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

</details>

<p align="center"><img src="docs/images/stitch.svg" alt="" width="100%"></p>

## How it works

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

### The life of a suit

Each piece moves on its own. The order is ready when every piece is ready.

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

<details>
<summary>Moves that are refused, and what happens after each move</summary>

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

</details>

### No overbooking

Two people take the last place at the same moment. The second one waits for the first, sees that the day is full, and gets a clear message.

<details>
<summary>The SQL behind it</summary>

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

</details>

<p align="center"><img src="docs/images/stitch.svg" alt="" width="100%"></p>

## Look inside

<details>
<summary><b>Project structure, with module owners</b></summary>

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
│       │   │   ├── measurements/page.tsx [B]
│       │   │   └── account/page.tsx      [A]
│       │   └── api/                      Route Handlers = REST API
│       │       ├── health/route.ts       [A]
│       │       ├── auth/                 [A]  login, register, logout, me, password
│       │       ├── shop/route.ts         [A]
│       │       ├── garment-types/        [A]
│       │       ├── closed-dates/         [A]
│       │       ├── dashboard/route.ts    [A]
│       │       ├── customers/            [B]  incl. [id]/profiles, [id]/login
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

`[A]` Owais · `[B]` Maimoona · `[C]` Tehreem

</details>

<details>
<summary><b>Database: 13 tables and two Neon branches</b></summary>

### Two Neon branches

Owais creates the Neon project and both branches, and shares only the `dev` connection string.

| Branch | Used by | Contains | Who has the string |
| --- | --- | --- | --- |
| `production` | Deployed app, final demo | Clean demo data | Owais + hosting env vars only |
| `dev` | All three members, daily work | Test data | Whole team (shared privately) |

```mermaid
flowchart LR
    M1["Migration file<br/>in a PR"] --> R["Reviewed"] --> D["Run on dev"] --> T["Team tests"] --> P["Owais runs it<br/>on Neon production"] --> G["Merged to Git main"]
```

* Schema reaches `production` **only** through migration files. Nobody edits `production` by hand.
* Demo data reaches `production` **only** through `npm run seed:demo`.
* Test data from `dev` is never copied to `production`.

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

</details>

<details>
<summary><b>How to write a new module</b></summary>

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

</details>

<details>
<summary><b>Course topics, and where each one is used</b></summary>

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

</details>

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
| `POST` | `/customers/:id/login` | Owner (first password of a walk-in customer) |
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
| `PATCH` | `/karigars/me` | Karigar (own name and phone) |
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

## Testing

```sh
docker compose exec web npm test
```

* **Unit:** `stateMachine.ts` (every valid and invalid transition), Zod schemas, services.
* **Route Handlers:** tests call the exported `GET` / `POST` functions with a `Request` and check status codes: 401/403 by role, 409 when the day is full, 422 on invalid transitions.
* Tests create rows with their own prefix and clean them up, so the shared `dev` database stays usable.
* CI runs lint, type-check, tests and a Docker build on every pull request.

## Deployment

**Live site: [silaibook-production.up.railway.app](https://silaibook-production.up.railway.app)**

| Part | Host | Notes |
| --- | --- | --- |
| `web` | Railway | Built from `web/Dockerfile` (production stage) |
| `status-lookup` | Railway | Built from `status-lookup/Dockerfile`; the page a slip's QR code opens |
| Database | Neon `production` branch | Migrations + `seed:demo` run by Owais |
| Photos | Cloudinary | Same account as development |

> [!NOTE]
> **Why not Vercel?** Serverless functions don't keep memory or files between requests, so the in-memory rate limiter, the `EventEmitter` listeners and the log files would not work reliably. A long-running Docker container keeps them working.

**First deploy, on Railway**

No credit card is needed. Both services live in one Railway project.

1. Neon: open the `production` branch and copy its **pooled** connection string.
2. Prepare that database from the `web` folder (PowerShell). Seed only a database without real data:
   ```powershell
   $env:DATABASE_URL = "<production string>"
   npm run migrate
   $env:DEMO_PASSWORD = "<at least 10 characters>"
   npm run seed:demo
   Remove-Item Env:DATABASE_URL, Env:DEMO_PASSWORD
   ```
3. Railway: **New Project > Deploy from GitHub repo**, and add this repository as two services, both on the `main` Git branch:

   | Service | Root Directory | Healthcheck Path |
   | --- | --- | --- |
   | `silaibook` | `/web` | `/api/health` |
   | `silaibook-status` | `/status-lookup` | `/health` |

4. Give each service an address under **Settings > Networking > Generate Domain**.
5. Fill in **Variables**. They belong to one service only, so set them on both:

   | Key | `silaibook` | `silaibook-status` |
   | --- | --- | --- |
   | `DATABASE_URL` | production string | production string |
   | `TRUST_PROXY` | `true` | `true` |
   | `CLIENT_IP_HEADER` | `x-real-ip` | `x-real-ip` |
   | `CLOUDINARY_URL` | from Cloudinary | not needed |
   | `JWT_SECRET` | a new random value, 32+ characters | not needed |
   | `JWT_EXPIRES_IN` | `1d` | not needed |
   | `APP_ORIGIN` | the website's `https://` address | not needed |
   | `STATUS_BASE_URL` | the status page's `https://` address | not needed |

6. Click **Deploy**. Saved variables are not used until you do.
7. Open `/api/health?db=1` on the website and `/health` on the status page. Then log in, print one slip and scan it.

**If a deploy fails:** `DATABASE_URL is not set` or `Invalid environment variables` in the **Deploy Logs** means a variable is missing or wrong. If logging in says the origin is not allowed, `APP_ORIGIN` does not match the website's address.

**Later releases:** run new migrations on Neon `production` before merging to `main`.

> [!NOTE]
> A new Railway account gets a trial: 30 days or $5, whichever ends first. The services then stop until someone picks the **Free** plan and redeploys. That plan includes $5 of usage a month, and services sleep when idle, so open both addresses a few minutes before a demo.

[`render.yaml`](render.yaml) sets up the same two services on Render, which asks for a credit card. It is not used by the live site.

<p align="center"><img src="docs/images/stitch.svg" alt="" width="100%"></p>

## Roadmap

- [x] Login, shop settings and the Today page
- [x] Customers, measurements and capacity-checked booking
- [x] Board, karigar view, design photos and order slips
- [x] Reports and CSV files
- [x] Urdu names on slips
- [ ] Real SMS messages instead of the outbox table
- [ ] Urdu interface
- [ ] Customers book online and pay the advance
- [ ] Offline mode for the karigar
- [ ] More than one shop

## Contributing

Branch from `main`, open a pull request, get one approval and a green CI.

<details>
<summary>The full team rules</summary>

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

</details>

## Team

Every member builds **both the frontend and the backend** of their own modules.

| | Member | Modules | Backend | Frontend |
| --- | --- | --- | --- | --- |
| **A** | **Muhammad Owais** | Auth, Shop Settings, Dashboard, Status Lookup, Platform | Neon database, migrations, seed, `withHandler()`, auth and settings APIs, status service, Docker, CI, deploy | Scaffold, layouts, Login/Register, Settings, Dashboard |
| **B** | **Maimoona** | Customers, Measurements, Booking, Payments, Reports | Customers, profiles, booking transaction, payments, reports and CSV | Customer pages, measurement form, New Order, Payments panel, Reports |
| **C** | **Tehreem** | Workflow, Karigars, Board, Files, Events | State machine, status routes, EventEmitter, karigar API, Cloudinary, PDF | Board (Redux), order detail, karigar pages, photo uploader |

Built for **Advanced Web Technologies**, BS Computer Science, COMSATS University Islamabad.

## License

Built for academic purposes. All rights reserved by the authors unless a license file is added.

<div align="center">
<br>
<img src="docs/images/logo.png" alt="SilaiBook logo" width="72">

**Made with 🧵 for every darzi who still writes measurements on paper.**

<a href="#readme-top">Back to top</a>
</div>
