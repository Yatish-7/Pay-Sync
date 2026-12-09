# PaySync — Architecture

Diagrams for the PaySync portal (**React + Spring Boot + PostgreSQL**).
They render automatically on GitHub (Mermaid). See [README.md](README.md) for
features, setup and the API list.

---

## 1. System architecture

```mermaid
flowchart LR
  subgraph Client["Browser — React SPA (Vite + Tailwind)"]
    direction TB
    UI["Pages and Components"]
    Ctx["Auth / Toast / Confirm contexts"]
    Axios["Axios client — Authorization: Bearer JWT"]
    UI --> Ctx --> Axios
  end

  Axios -->|"/api/** (Vite proxy in dev)"| SB

  subgraph SB["Spring Boot 4.2 — port 4414"]
    direction TB
    Filter["JwtAuthenticationFilter + Security headers + CORS"]
    Ctrl["Controllers"]
    Svc["Services (interface + Impl)"]
    Repo["Spring Data JPA Repositories"]
    Filter --> Ctrl --> Svc --> Repo
  end

  Repo -->|JDBC| DB[("PostgreSQL — users, books, book_access, audit_logs")]
```

---

## 2. Backend layers (package responsibilities)

```mermaid
flowchart TB
  Req([HTTP request]) --> Sec

  subgraph config
    Sec["SecurityConfig<br/>JwtAuthenticationFilter<br/>JwtService · AuthUser"]
    Err["GlobalExceptionHandler"]
  end

  Sec --> Ctrl

  subgraph controller
    Ctrl["AuthController · UserController<br/>BookController · AuditController"]
  end

  Ctrl --> Svc

  subgraph services
    Svc["AuthService · UserService · BookService<br/>ExcelService · AuditService<br/>(each: interface + Impl)"]
  end

  Svc --> Repo

  subgraph repository
    Repo["UserRepository · BookRepository<br/>BookAccessRepository · AuditLogRepository"]
  end

  Repo --> Model

  subgraph model
    Model["Entities: User · Book · BookAccess · AuditLog<br/>Payloads: *Request / *Response"]
  end

  Model --> DB[(PostgreSQL)]
  Ctrl -. errors .-> Err
```

---

## 3. Data model

```mermaid
erDiagram
  USERS ||--o{ BOOKS : "owns"
  USERS ||--o{ BOOK_ACCESS : "is granted"
  BOOKS ||--o{ BOOK_ACCESS : "shared via"

  USERS {
    bigint id PK
    varchar username
    varchar email UK
    varchar password "BCrypt hash"
    varchar role "ADMIN or USER"
    boolean enabled
    timestamp created_at
  }
  BOOKS {
    bigint id PK
    varchar name
    bigint owner_id FK
    text grid_data "JSON: columns, rows, deleted"
    varchar last_updated_by
    timestamp created_at
    timestamp updated_at
  }
  BOOK_ACCESS {
    bigint id PK
    bigint book_id FK
    bigint user_id FK
    varchar access_level "VIEW or WRITE"
    timestamp created_at
  }
  AUDIT_LOGS {
    bigint id PK
    varchar username "actor email"
    varchar action "LOGIN, BOOK_UPDATE, ..."
    varchar details
    timestamp created_at
  }
```

A book's sheet is stored as a single JSON string in `books.grid_data`:

```json
{ "columns": ["S No.", "Consultant Names", "Amount Credit", "..."],
  "rows":    [["1", "Dr. Rajesh Kumar", "25000", "..."]],
  "deleted": [{ "columns": ["..."], "cells": ["..."], "by": "a@b.com", "at": "..." }] }
```

---

## 4. Authentication flow

```mermaid
sequenceDiagram
  participant U as Browser (React)
  participant A as AuthController
  participant S as AuthServiceImpl
  participant DB as PostgreSQL

  U->>A: POST /api/auth/login { email, password }
  A->>S: login()
  S->>S: brute-force check (5 / 15 min per email)
  S->>DB: findByEmail(email)
  S->>S: BCrypt verify
  S-->>A: JWT (subject = email, claim = role)
  A-->>U: { token, email, role }
  Note over U: token stored in localStorage

  U->>A: GET /api/books — Authorization: Bearer JWT
  Note over A: JwtAuthenticationFilter validates<br/>and builds AuthUser(userId, email, role)
  A-->>U: data the user is allowed to see
```

---

## 5. Per-book access control

Every book action is authorized **on the server** (hiding a button is never the only check).

```mermaid
flowchart TD
  Start([Action on a book]) --> Admin{Is admin?}
  Admin -->|yes| Full["Full access — view, edit, delete, share"]
  Admin -->|no| Owner{Is owner?}
  Owner -->|yes| Full
  Owner -->|no| Grant{BookAccess grant?}
  Grant -->|WRITE| Write["View + Edit + Import + Export"]
  Grant -->|VIEW| View["Read-only grid + Export"]
  Grant -->|none| Deny["Not visible — 404"]
```

| Capability | Owner | Admin | Edit (WRITE) | View |
|------------|:-----:|:-----:|:------------:|:----:|
| See the book | ✅ | ✅ | ✅ | ✅ |
| Edit / import / save | ✅ | ✅ | ✅ | — |
| Export | ✅ | ✅ | ✅ | ✅ |
| Delete | ✅ | ✅ | — | — |
| Manage sharing | ✅ | ✅ | — | — |

---

## 6. Frontend view map

```mermaid
flowchart LR
  Landing["/ Landing"] --> Login["/login"]
  Login -->|JWT| Dash["/dashboard"]
  Dash --> Overview["Overview: KPIs + book cards"]
  Dash --> Records["All Records: cross-sheet filters"]
  Dash --> Book["Book sheet: grid, filters, share, import/export"]
  Dash -->|admin| Users["/users"]
  Dash -->|admin| Audit["/audit"]
```
