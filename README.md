# E-Commerce

Full-stack e-commerce application with a REST API built on Spring Boot (Java 21) and PostgreSQL, and a React + TypeScript single-page application.

> Current status: all planned milestones (F0–F7) are complete. The product catalog, user accounts, shopping cart, orders, admin backoffice and full-stack Docker packaging are live — browse and filter products, register, log in with an `HttpOnly` session cookie, keep a persistent cart, place orders with server-side stock reservation, confirm or cancel them from your order history, use the `/admin` pages to manage products, orders and users, or start the whole stack with `docker compose up --build -d`.

## Tech stack

| Layer | Technologies |
|---|---|
| Backend | Java 21, Spring Boot 4.2.1, Spring Web MVC, Spring Data JPA (Hibernate), Spring Security, JJWT 0.13, Bean Validation, Flyway, springdoc-openapi 3.3.1, Maven |
| Database | PostgreSQL 17 (Docker) |
| Frontend | React 19, TypeScript, Vite 8, MUI 9, React Router, Redux Toolkit, axios, Vitest + React Testing Library |
| Testing | JUnit 5, Mockito, MockMvc, Testcontainers (PostgreSQL), JaCoCo |
| Containers | Docker multi-stage builds, Docker Compose, nginx |

## Prerequisites

- Docker (with Docker Compose) — enough to run the full stack and the integration tests
- Java 21 — only needed for running the backend or tests outside Docker
- Node.js 24+ and npm 11+ — only needed for running the frontend or tests outside Docker
- Maven Wrapper is included in `backend/` (`./mvnw`), so no local Maven installation is required

## Project structure

```
ecommerce-java-react/
├── backend/                  Spring Boot REST API (Maven)
│   ├── Dockerfile            Multi-stage backend image
│   └── src/main/java/com/ecommerce/api/
├── frontend/                 React + TypeScript SPA (Vite)
│   ├── Dockerfile            Multi-stage SPA image
│   └── nginx.conf            Static SPA serving + /api reverse proxy
├── docker-compose.yml        PostgreSQL + backend + frontend
├── .env.example              Environment variables template
└── README.md
```

## Run with Docker Compose (full stack)

The fastest way to run everything is Docker Compose. It builds the backend and frontend images, starts PostgreSQL, runs Flyway migrations and exposes the storefront through nginx (which also proxies `/api` to the backend).

```bash
cp .env.example .env   # optional; defaults are used otherwise
docker compose up --build -d
```

The root `.env` file is optional and **git-ignored**: it is meant for local overrides and secrets, while `.env.example` is the versioned template. Docker Compose loads `.env` automatically from the project root and substitutes the `${VAR:-default}` values in `docker-compose.yml` (database credentials, host ports, JWT settings and allowed origins); without it, the defaults in Compose and `application.yml` are used. Never commit `.env` with real secrets, and override `JWT_SECRET` for any non-local environment.

The `-d` flag detaches the containers so the command returns and you can keep using the terminal. Wait until the `db`, `backend` and `frontend` services are healthy (`docker compose ps`), then open:

- Storefront: <http://localhost:5173>
- API health: <http://localhost:8080/api/health>
- Swagger UI: <http://localhost:8080/api/swagger-ui/index.html>

Sign in with the demo account below, or register a customer from the UI. Data is stored in the `ecommerce-db-data` volume and survives restarts; `docker compose down -v` removes it and resets the database to the seeded state.

Useful commands:

```bash
docker compose ps                # check container health and ports
docker compose logs -f backend   # follow backend logs
docker compose down              # stop the stack, keep data
docker compose up --build -d     # rebuild and start detached again
```

Host ports can be overridden with environment variables or `.env`: `SERVER_PORT` (default `8080` for the API), `FRONTEND_PORT` (default `5173` for the web app) and `DB_PORT` (default `5432`). If you change `FRONTEND_PORT`, also set `APP_ALLOWED_ORIGINS` to include the new frontend origin (for example `http://localhost:5174`) so state-changing requests pass the origin check.

## Run locally (development)

### 1. Database

Optionally copy the environment template first (`cp .env.example .env`); Docker Compose reads it for the local database service, and the defaults below are used otherwise.

```bash
docker compose up -d db
docker compose ps        # wait for ecommerce-db to be "healthy"
```

### 2. Backend

```bash
cd backend
./mvnw spring-boot:run
```

Flyway applies the schema and seed migrations on startup. Unlike Docker Compose, Spring Boot does not read the root `.env` file automatically: export variables in your shell (for example `SERVER_PORT=8081 ./mvnw spring-boot:run`) to override the defaults in `application.yml`. The application reads these environment variables (all optional — defaults in parentheses):

| Variable | Default | Purpose |
|---|---|---|
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_NAME` | `ecommerce` | Database name |
| `DB_USER` | `ecommerce` | Database user |
| `DB_PASSWORD` | `ecommerce` | Database password |
| `SERVER_PORT` | `8080` | HTTP port |
| `JWT_SECRET` | dev-only value in `application.yml` | HMAC secret for signing access tokens (at least 32 bytes); override in production |
| `JWT_TTL` | `2h` | Access token and session cookie lifetime |
| `COOKIE_SECURE` | `false` | Marks the session cookie `Secure` (enable behind HTTPS) |
| `APP_ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:8080` | Comma-separated origins allowed on unsafe methods |
| `FRONTEND_PORT` | `5173` | Compose only: host port mapped to the nginx frontend container |

Once started:

- Health check: <http://localhost:8080/api/health>
- Swagger UI: <http://localhost:8080/api/swagger-ui/index.html>
- OpenAPI JSON: <http://localhost:8080/api/v3/api-docs>

### Demo account

| Role | Email | Password |
|---|---|---|
| `ADMIN` | `admin@ecommerce.local` | `Admin123!` |

Customer accounts are created from the Register page.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. The Vite dev server proxies `/api/*` to `http://localhost:8080`. If the backend runs on another port, start the frontend with `VITE_API_PROXY_TARGET=http://localhost:<port> npm run dev`.

> Port `8080` already in use? Run the backend with `SERVER_PORT=8081 ./mvnw spring-boot:run` and the frontend with `VITE_API_PROXY_TARGET=http://localhost:8081 npm run dev`.

## Endpoint documentation

Interactive documentation (Swagger UI): <http://localhost:8080/api/swagger-ui/index.html> — the OpenAPI document is served at <http://localhost:8080/api/v3/api-docs>.

All endpoints live under the `/api` prefix.

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/health` | Public | Service and database availability (`200` up, `503` database unavailable) |
| POST | `/api/auth/register` | Public | Create a customer account (`201`); duplicate email returns `409` |
| POST | `/api/auth/login` | Public | Validate credentials, set the session cookie and return the user; invalid credentials return `401` |
| GET | `/api/auth/me` | Authenticated | Return the user for the current session cookie |
| POST | `/api/auth/logout` | Public | Revoke the current token and clear the session cookie (`204`) |
| GET | `/api/categories` | Public | List all categories sorted by name |
| GET | `/api/products` | Public | Search products with filters, sorting and pagination; defaults to active products |
| GET | `/api/products/{id}` | Public | Product detail; inactive products return `404` for non-admins, `ADMIN` can view them |
| POST | `/api/products` | `ADMIN` | Create a product (`201` + `Location` header) |
| PUT | `/api/products/{id}` | `ADMIN` | Update a product |
| DELETE | `/api/products/{id}` | `ADMIN` | Deactivate a product (soft delete, `204`) |
| POST | `/api/products/{id}/activate` | `ADMIN` | Reactivate a deactivated product |
| GET | `/api/users` | `ADMIN` | List users with `search`, `role`, `active` filters and pagination |
| POST | `/api/users` | `ADMIN` | Create a `CUSTOMER` or `ADMIN` account (`201` + `Location`); duplicate email returns `409 EMAIL_ALREADY_EXISTS` |
| PUT | `/api/users/{id}` | `ADMIN` | Update a user's name, email and role; own account returns `409 CANNOT_EDIT_SELF` |
| POST | `/api/users/{id}/deactivate` | `ADMIN` | Soft-deactivate a user account; deactivating yourself returns `409 CANNOT_DEACTIVATE_SELF` |
| POST | `/api/users/{id}/activate` | `ADMIN` | Reactivate a previously deactivated user account |
| POST | `/api/orders` | Authenticated | Create a `PENDING` order (`201` + `Location`), reserving stock and snapshotting prices |
| GET | `/api/orders` | Authenticated | List orders, newest first: customers see their own, `ADMIN` sees all (`page`, `size`, optional `status`) |
| GET | `/api/orders/{id}` | Authenticated | Order detail for its owner or an `ADMIN`; foreign or unknown orders return `404` |
| POST | `/api/orders/{id}/confirm` | Authenticated (owner) | Move a `PENDING` order to `CONFIRMED`; any other state returns `409 INVALID_ORDER_STATUS` |
| POST | `/api/orders/{id}/cancel` | Authenticated (owner or `ADMIN`) | Move a `PENDING` order to `CANCELLED` and release its reserved stock |

Authentication uses a JWT stored in an `HttpOnly; SameSite=Strict; Path=/api` cookie named `access_token`, set by `POST /api/auth/login` and cleared by `POST /api/auth/logout`. Requests to protected endpoints authenticate automatically through the cookie (in Swagger UI, call `POST /api/auth/login` first and subsequent requests include it). Anonymous requests to protected endpoints receive `401 UNAUTHENTICATED`; an authenticated user without the required role receives `403 FORBIDDEN`.

`POST /api/orders` takes `{ "items": [{ "productId": 1, "quantity": 2 }] }`. Orders start as `PENDING` (stock reserved, prices snapshotted); the owner can confirm them (`CONFIRMED`, terminal) or cancel them (`CANCELLED`, stock restored). Product prices and stock are always resolved server-side. Order responses include the customer (`id`, `name`, `email`) for both customers and admins, and `GET /api/orders` accepts an optional `status` filter (`PENDING`, `CONFIRMED`, `CANCELLED`). `GET /api/users` accepts `search` (name or email), `role` (`CUSTOMER`, `ADMIN`), `active` (`true`/`false`), `page` and `size`.

The admin UI lives under `/admin/products`, `/admin/orders`, `/admin/orders/:id` and `/admin/users`; those routes are rendered only for `ADMIN` and all call the same resource endpoints listed above.

Query parameters for `GET /api/products`:

| Parameter | Default | Notes |
|---|---|---|
| `name` | — | Case-insensitive partial match on the product name |
| `category` | — | Category slug: `electronics`, `fashion`, `home-living`, `sports`. Repeat the parameter to filter by several categories (e.g. `category=electronics&category=sports`); when omitted, all categories are included |
| `minPrice` | — | Minimum price, inclusive |
| `maxPrice` | — | Maximum price, inclusive |
| `page` | `0` | Zero-based page index |
| `size` | `12` | Page size, between `1` and `48` |
| `sort` | `name,asc` | `field,direction`; allowed fields: `name`, `price`, `createdAt`; directions `asc` / `desc` |
| `status` | `active` | `active`, `inactive` or `all`; `inactive` and `all` require `ADMIN` |

Errors use the RFC 9457 Problem Details format (`application/problem+json`) with `type`, `title`, `status`, `detail`, `instance`, and a stable `code` for clients (for example `PRODUCT_NOT_FOUND`, `INVALID_SORT`, `INVALID_PRICE_RANGE`). Validation failures also include an `errors` array of `{ field, message }`.

## Database

PostgreSQL runs in Docker (`postgres:17-alpine`). Schema changes are managed exclusively with Flyway migrations located in `backend/src/main/resources/db/migration`; Hibernate runs with `ddl-auto=validate` so entities and migrations cannot drift apart.

- `V1__create_catalog_schema.sql`: `users`, `revoked_tokens`, `categories`, `products`, `orders` and `order_items` tables, constraints and indexes.
- `V2__seed_catalog.sql`: admin account, 4 categories and 16 products with image URLs.

## Testing

Backend — unit tests (JUnit 5 + Mockito) and integration tests (MockMvc against a real PostgreSQL container using Testcontainers, with Flyway migrations applied). Docker must be running:

```bash
cd backend
./mvnw verify
```

`verify` also runs JaCoCo: the HTML report is generated at `backend/target/site/jacoco/index.html` and the build fails if overall line coverage drops below 80%.

Frontend — Vitest + React Testing Library:

```bash
cd frontend
npm test
npm run build
npm run lint
```

## Design decisions

- **Everything under `/api`.** `server.servlet.context-path=/api` keeps every HTTP endpoint — health, Swagger UI, OpenAPI JSON and business endpoints — behind one prefix, which also matches the frontend dev proxy.
- **PostgreSQL everywhere.** No in-memory database: integration tests use Testcontainers with the same `postgres:17-alpine` image as local development, so Flyway migrations and Hibernate mappings are verified against the real engine.
- **Flyway + `ddl-auto=validate` from day one.** Deterministic schema evolution; the application refuses to start if an entity does not match the migrated schema.
- **Custom health endpoint.** `GET /api/health` checks the database with `SELECT 1` and returns only `status`, `database` and `timestamp` (no Actuator dependency).
- **Dynamic catalog search with JPA Specifications.** Optional filters are composed into predicates only when present, and `LIKE` wildcards in user input are escaped.
- **Stable pagination contract.** Responses wrap pages in a dedicated `PageResponse` instead of exposing Spring Data's `Page` serialization; sorting is restricted to a whitelist of fields and directions.
- **Soft deletes for products.** `DELETE /api/products/{id}` marks the product as inactive; the public catalog hides inactive products and their detail endpoint returns `404`. `POST /api/products/{id}/activate` reverses it, and the existing `GET /api/products` endpoint exposes an admin-only `status=inactive|all` filter instead of a separate admin route, keeping one catalog API contract for every role.
- **Role-based access on the same resource endpoints.** There is no separate `/admin` API namespace: `SecurityConfig` and `@PreAuthorize` restrict user management, product writes/activation and inactive catalog views to `ADMIN`, while shared resources (`/api/orders`, `/api/products` reads) check the caller's role and ownership inside the service — customers only see their own orders, and foreign order ids still return `404` to avoid leaking existence. The frontend keeps admin screens under `/admin/...` behind a role guard so the protected area is explicit in the UI.
- **User administration.** Admins can create `CUSTOMER` or `ADMIN` accounts (`POST /api/users`, same validation and BCrypt hashing as public registration), edit their name, email and role (`PUT /api/users/{id}`) and toggle their active flag with `POST /api/users/{id}/deactivate` and `/activate`; self-edit and self-deactivation are rejected so an admin cannot demote or lock themselves out. Inactive users cannot sign in and their existing JWTs stop authenticating immediately because `AppUserDetailsService` marks them as disabled; reactivating the account restores access with the same credentials. Admin order actions reuse the existing cancel transition (and stock restoration) rather than introducing new order states.
- **Consistent error responses.** A global exception handler maps every error to RFC 9457 `ProblemDetail` with a stable `code` and field-level `errors` for validation failures.
- **Stateless JWT in an `HttpOnly` cookie.** `POST /api/auth/login` returns the user and sets a signed JWT (HS256, 2 h) in an `HttpOnly; SameSite=Strict; Path=/api` cookie instead of returning it in the body: JavaScript cannot read it (mitigates token theft via XSS) and same-origin requests send it automatically. `Secure` is configurable for local HTTP development.
- **CSRF defense in depth.** Because authentication rides on a cookie, state-changing requests (`POST/PUT/PATCH/DELETE`) are rejected with `403 INVALID_ORIGIN` when the `Origin` header is present and not in the allow-list, on top of `SameSite=Strict`.
- **JWT revocation on logout.** Every token carries a unique `jti`; `POST /api/auth/logout` records it in the `revoked_tokens` table (`jti`, `expires_at`) before clearing the cookie, and the JWT filter rejects revoked ids. Keeping the list in PostgreSQL means revocation survives restarts and works across instances; expired rows are pruned whenever a new revocation is written.
- **No refresh token (trade-off).** A single 2 h access token keeps the auth flow small; when it expires the user signs in again. Logout revokes the current token, but there is no token rotation or session listing. Future work: short-lived access token in memory plus a rotating refresh token hashed in the database and stored in a `Path=/api/auth` cookie, revoked on logout.
- **Password handling and generic errors.** Passwords are stored as BCrypt hashes; failed logins always return `401 Invalid email or password` regardless of whether the email exists or the account is inactive; duplicate registration returns `409 EMAIL_ALREADY_EXISTS`.
- **Entity inheritance for roles.** `User` is an abstract `SINGLE_TABLE` entity with a `user_type` discriminator mapped to `Customer` and `Admin`; registration always creates a `Customer`, and the user's role drives Spring Security authorities (`ROLE_CUSTOMER`, `ROLE_ADMIN`).
- **Authorization in two layers.** `SecurityFilterChain` rules restrict user management (`/users/**`), product writes/activation and admin-only product status filters, while `@PreAuthorize("hasRole('ADMIN')")` guards the admin write/management controllers as defense in depth; security entry points and access-denied handlers emit the same `ProblemDetail` shape as MVC errors.
- **Full-stack Docker packaging.** The backend image uses a multi-stage build (JDK + Maven wrapper to build, JRE runtime running as a non-root user); the frontend is built with `npm ci` and served by nginx from the static `dist/` output. nginx also reverse-proxies `/api/` to the `backend` service, so the browser talks to a single origin and the `HttpOnly` cookie plus origin allow-list behave exactly as in local development. Compose wires PostgreSQL and backend healthchecks into `depends_on`, so Flyway finishes before nginx starts accepting traffic; images use build contexts with `.dockerignore` files to keep `target/`, `node_modules/` and local artifacts out of the build.
- **Coverage gate in `verify`.** JaCoCo generates the HTML report during `verify` and enforces at least 80% line coverage across the backend; keeping the threshold in the build makes coverage part of the definition of done rather than a manual check.
- **Catalog state in Redux Toolkit.** The `catalog` slice tracks items, pagination metadata, loading and error state, and discards stale responses from superseded requests using the thunk request id.
- **Redux Toolkit over Context API.** Shared state (catalog, auth and cart) is updated from several places and drives cross-cutting UI changes, so a centralized store with selectors, predictable reducers and built-in async lifecycle keeps those updates traceable and avoids re-rendering every consumer or hand-rolling async state across multiple contexts.
- **Cart in Redux Toolkit persisted to `localStorage`.** The `cart` slice stores a product snapshot (`productId`, `name`, `price`, `imageUrl`, `stock`, `quantity`); it is hydrated when the store is created from a versioned key (`ecommerce.cart.v1`) and saved whenever items change. Quantities are clamped to available stock, out-of-stock products cannot be added, logout clears the cart and login keeps the guest cart. Prices and stock in the cart are a snapshot; order creation validates them and computes totals server-side.
- **Server-side pricing and stock reservation.** `POST /api/orders` only accepts product ids and quantities: the backend loads the products with pessimistic write locks (sorted by id to avoid deadlocks), validates existence, active flag and stock, calculates totals with `BigDecimal`, snapshots name, unit price and image per line, decrements stock and saves the order in a single transaction. Any failing line rolls the whole order back with no side effects. `CONFIRMED` is terminal (no shipping tracking or refunds in scope) and `CANCELLED` is only reachable from `PENDING`, releasing the reserved stock in the same transaction. Trade-off: an abandoned `PENDING` order keeps its stock reserved until the user cancels it; the current mitigation is the **Cancel order** action in the order detail, and a scheduled expiry job could auto-cancel stale pending orders in the future.
- **Order endpoints stay free of N+1 queries.** Order history (for customers and the admin-wide listing) uses a paginated order query with an entity graph for the customer, its count query and one grouped query for the item counts (three queries regardless of the number of orders). Order detail loads the order, items and customer with an entity graph and maps only snapshot columns, never touching the product relation. Creating, confirming and cancelling each load their orders/products in one locked query. Hibernate Statistics integration tests assert these constant query counts.
- **Filters live in the URL.** Name, categories, price range, sort, page and page size (8, 12, 24 or 48 items) are stored as query parameters, so filtered views are shareable and survive reloads and back/forward navigation. Search sits in the app bar, category checkboxes (none selected means all categories) and a dual-thumb price range slider (with the selected range shown above it) live in a left sidebar that scrolls with the page, and sorting and page size are selectors in the results toolbar. The header search input is debounced, and the price range is applied when the slider interaction ends.
- **Remote product photos.** `products.image_url` stores absolute Pexels CDN URLs and the API returns them as-is; the frontend renders them with a neutral placeholder when the URL is missing or the image fails to load. Product photos are hotlinked from Pexels under its free license.

## Challenges encountered

- **Optional filters in JPQL vs PostgreSQL.** Passing `null` parameters for optional filters made Hibernate bind them as untyped values, and PostgreSQL rejected `lower(bytea)`. The search query was moved to JPA Specifications, which also made LIKE-wildcard escaping straightforward.
- **Shared database across integration tests.** All integration tests reuse one Testcontainers PostgreSQL instance and Spring context. Write tests run inside a rolled-back transaction, and seeded rows are located by unique name instead of hardcoded ids.
- **Lazy category loading and N+1 queries.** With `open-in-view=false`, DTO mapping must happen inside the transactional service, and the specification query uses an entity graph so each product's category is fetched in the same query.
- **Keeping the URL and controlled inputs in sync.** With the URL as the source of truth, the debounced header search can overwrite what the user is typing when the URL changes; the input tracks its committed value and only navigates when the trimmed value diverges, while stale API responses are ignored by request id.
- **Sourcing product images.** Pexels pages block automated browsing, so candidate photos were sourced from search results and every direct CDN URL was verified (HTTP 200 and visual check) before being added to the seed.
- **Consistent errors from outside Spring MVC.** The authentication entry point, access-denied handler and `Origin` filter run before controllers, so they serialize `ProblemDetail` themselves using Boot 4's Jackson 3 `ObjectMapper`.
- **Cookies and origins through the Vite proxy.** Browser requests use the Vite origin (`http://localhost:5173`) while the cookie is scoped to `/api`; the allow-list includes both the frontend and API origins so the same flow works via the dev proxy, directly against Swagger UI and later behind nginx.
- **Revoking a stateless token.** A signed JWT cannot be deleted server-side, so logout persists its `jti` in `revoked_tokens`; the filter checks that table on authenticated requests and expired rows are pruned opportunistically, keeping the happy path stateless while making revocation durable across restarts.
- **Persisting the cart safely.** `localStorage` content is parsed defensively (malformed entries and out-of-range quantities are discarded) and storage failures are swallowed, while the reducer stays pure because hydration happens before the store is created and saving is wired through a store subscription.
- **Deterministic query-count assertions.** In transactional integration tests Hibernate Statistics also counted pending auto-flushes, so the order query-count test flushes the persistence context before clearing the statistics; this keeps the N+1 regression check stable and meaningful.
- **Keeping lint clean without derived state in effects.** Synchronising form/props state with `setState` inside `useEffect` triggered React lint warnings; the price slider and detail-page loading states were refactored to derive values from props/initial state and update loading flags from event handlers, so `npm run lint` finishes with no warnings.
- **Testing real login flows.** MockMvc integration tests register and log in real users, reuse the `Set-Cookie` JWT as a cookie on subsequent requests and assert 401/403/201 paths for anonymous, customer and admin sessions; the seeded admin hash is generated with the same `BCryptPasswordEncoder` used at runtime.
- **Filtering users by role in a single-table hierarchy.** `User` uses `SINGLE_TABLE` inheritance with `Admin`/`Customer` subclasses, so the admin user filter maps the `Role` parameter to the JPA entity type (`root.type()`) instead of duplicating a discriminator column in the entity. Because the role lives in the discriminator column, promoting or demoting an account runs a native `UPDATE` that rewrites `user_type` (keeping the same row and its orders) and clears the persistence context before re-reading the entity as the new subtype.
- **Serving the SPA and API behind nginx.** The production frontend container needs both history-API fallback (`try_files ... /index.html`) for client-side routes like `/admin/products` and a proxy for `/api/`; proxying without rewriting the path keeps the backend context path and `Path=/api` cookie intact, and forwarding the original `Host`/`Origin` headers keeps `APP_ALLOWED_ORIGINS` working through the container. The frontend healthcheck targets `127.0.0.1` explicitly because `localhost` inside the Alpine container resolved to IPv6 while nginx was listening on IPv4.
- **Role-aware controls without duplicated endpoints.** Extending `GET /api/products`, `GET /api/orders` and `POST /api/orders/{id}/cancel` with role-aware behavior kept the API surface small, but required explicit tests for every access combination (anonymous, customer owning/foreign, admin) so a customer can never widen a query or act on another user's order.
- **Deactivation invalidating live sessions.** Because JWTs are stateless, deactivating a user only has an immediate effect if authentication re-checks the account; `AppUserDetailsService` already marks inactive users as disabled, and an integration test verifies that a previously issued cookie stops working right after deactivation.

## Roadmap

All planned milestones (F0–F7) are complete.
