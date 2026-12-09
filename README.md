# PaySync — Portal for Unified Synchronization of Invoices

A Java full‑stack portal for tracking payment/invoice sheets collaboratively:
**Spring Boot + React + PostgreSQL**.

- **`PaySync/`** — Spring Boot backend (Java 21, Spring Boot 4.2), package root `com.intellectt`, runs on **port 4414**.
- **`paysync-portal/`** — React + Vite + Tailwind frontend (dev server **port 5173**).

> Detailed diagrams (system, data model, auth flow, request lifecycle) live in
> **[ARCHITECTURE.md](ARCHITECTURE.md)**.

---

## What it does

- **Landing page** with product info; **email + password login** (JWT). Only authorized users get in.
- **First‑run setup**: when the `users` table is empty, the login screen lets you create the first **ADMIN**.
- **Dashboard** with cross‑book analytics: KPI tiles (Books, Records, Total Credit, Total Paid, **In Hand**) and **book cards** (owner, who has access, collection %).
- **Books (sheets)** — editable spreadsheet grids with:
  - Default columns: `S No. · Date Physical · Date · Consultant Names · Amount Received From · Amount Credit · Amount Paid To · Paid Amount · Remarks · (blank) · Last Updated · Action`.
  - Working **SUM / plus‑minus formulas** (`=A1-B1`, `=SUM(A1:A5)`) with live column totals.
  - An auto‑filling **Action** column — *Added by / Edited by / Imported by `<email>`*.
  - A **Deleted records** log shown below the sheet.
  - **Import** `.xls / .xlsx / .csv` (Apache POI) and **export** to xlsx / xls / csv.
  - **Filters**: a quick search plus Excel‑style **per‑column filters** (text match, or numeric conditions like `>1000`, `<=500`).
- **All Records** — a centralized view that aggregates every record across all your books into one filterable table (filter by person, date, credit, paid, …).
- **Per‑book access control** — the owner shares each book with specific users as **View** or **Edit**; an **admin can see and do anything**. View‑only users get a read‑only grid.
- **Users admin** — create users by email, enable/disable, delete (ADMIN only).
- **Audit log** — every action (login, user + book create/update/delete, import, export, share) is recorded and shown to admins.
- **Mobile‑responsive**, with a clean "ink + blue" Manrope theme.

---

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite 5, Tailwind CSS 3, React Router 6, Axios, Manrope font |
| Backend | Spring Boot 4.2 (Spring Web MVC, Security 7, Data JPA), Java 21 |
| Auth | JWT (jjwt / HS256), BCrypt password hashing |
| Files | Apache POI (XLS/XLSX), custom CSV, Jackson 3 (`tools.jackson`) |
| Database | PostgreSQL |
| Build | Maven (wrapper), npm |

---

## Backend structure (`com.intellectt`)

```
config/      SecurityConfig · JwtService · JwtAuthenticationFilter · AuthUser · GlobalExceptionHandler
controller/  AuthController · UserController · BookController · AuditController
model/       Entities: User · Book · BookAccess · AuditLog
             Payloads: LoginRequest · RegisterRequest · AuthResponse · UserResponse
                       BookRequest · BookResponse · BookAccessResponse · AuditResponse
repository/  UserRepository · BookRepository · BookAccessRepository · AuditLogRepository
services/    AuthService(+Impl) · UserService(+Impl) · BookService(+Impl)
             ExcelService(+Impl) · AuditService(+Impl)
```

Each service is an **interface + `…Impl`**. Tables are created from the `model`
entities (Hibernate `ddl-auto=update`): `users`, `books`, `book_access`, `audit_logs`.

## Frontend structure (`paysync-portal/src`)

```
pages/       LandingPage · LoginPage · DashboardPage (Overview, BookDetail, AllRecords) · UsersPage · AuditLogsPage
components/   AppHeader · Footer · SheetGrid · StatCard · ProtectedRoute
context/     AuthContext · ToastContext · ConfirmContext
api/         client (axios + JWT interceptor) · auth · books · users · audit
utils/       formula (SUM / +‑/ engine) · analytics
```

---

## API overview

| Method | Path | Access | Purpose |
|--------|------|--------|---------|
| POST | `/api/auth/login` | public | Log in with email + password → JWT |
| GET | `/api/auth/setup-status` | public | Whether first‑run admin setup is needed |
| POST | `/api/auth/setup` | public (empty DB only) | Create the first ADMIN |
| GET | `/api/auth/me` | auth | Current user from the token |
| GET | `/api/books` | auth | Books you own or are shared |
| GET | `/api/books/members` | auth | User directory (for sharing) |
| POST | `/api/books` | auth | Create a book |
| GET/PUT/DELETE | `/api/books/{id}` | owner/share/admin | Open / save / delete a book |
| POST | `/api/books/{id}/import` | write | Import XLS/XLSX/CSV |
| GET | `/api/books/{id}/export?format=` | view | Export xlsx/xls/csv |
| GET/PUT | `/api/books/{id}/access` | owner/admin | List / set a user's View/Edit/None |
| GET/POST | `/api/users` | ADMIN | List / create users |
| PATCH | `/api/users/{id}/enabled` | ADMIN | Enable/disable |
| DELETE | `/api/users/{id}` | ADMIN | Delete |
| GET | `/api/audit` | ADMIN | Recent audit trail |

Auth is **stateless JWT** sent as `Authorization: Bearer <token>` (no cookies / no CSRF surface).

---

## Running locally

### 1. PostgreSQL
Create the database the backend expects:

```sql
CREATE DATABASE "PaySync";
```

Connection defaults are in `PaySync/src/main/resources/application.properties`
and are **env‑overridable** (see Configuration below).

### 2. Backend (port 4414) — requires **JDK 21**

```powershell
$env:JAVA_HOME="C:\Program Files\Java\jdk-21"
cd "PaySync"
.\mvnw spring-boot:run
```

On first start (empty `users` table) open the portal and create the first admin
via the login screen's setup form.

### 3. Frontend (port 5173)

```powershell
cd "paysync-portal"
npm install
npm run dev
```

Open http://localhost:5173. Vite proxies `/api/**` to the backend on `4414`.

---

## Configuration (environment variables)

Secrets are read from env vars with dev fallbacks — **always set these in production**:

| Variable | Purpose | Dev fallback |
|----------|---------|--------------|
| `APP_JWT_SECRET` | JWT signing secret (long random string) | committed dev value — **change it** |
| `APP_JWT_EXPIRATION_MS` | Token lifetime | `86400000` (24 h) |
| `DB_URL` | JDBC URL | `jdbc:postgresql://localhost:5432/PaySync` |
| `DB_USERNAME` | DB user | `postgres` |
| `DB_PASSWORD` | DB password | committed dev value — **change it** |

---

## Security notes

- **Auth**: email/password → BCrypt‑verified → signed JWT (HS256); identity (token subject, audit, row stamps) is the email.
- **Brute‑force throttle**: after 5 failed logins for an email within 15 min, further attempts return `429`.
- **Headers**: `X‑Frame‑Options: DENY`, `Content‑Security‑Policy` (frame‑ancestors none), `X‑Content‑Type‑Options: nosniff`, `Referrer‑Policy: same-origin`.
- **CSRF** is intentionally disabled — the API is stateless and authenticated by a Bearer token in a header, not a cookie.
- **Queries** are all Spring Data JPA (parameterized); no raw SQL. React escapes all rendered data.
- For production: set the env secrets above, use `ddl-auto=validate`, set `spring.jpa.show-sql=false`, and put rate limiting / TLS at the edge.
