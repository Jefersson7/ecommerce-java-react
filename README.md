# E-Commerce

Full-stack e-commerce application with a REST API built on Spring Boot (Java 21) and PostgreSQL, and a React + TypeScript single-page application.

> Current status: the product catalog is live — browse products, filter by name, category and price, sort, paginate and open product details. Accounts, shopping cart, orders and the admin backoffice are added in subsequent milestones; this README is updated alongside them.

## Tech stack

| Layer | Technologies |
|---|---|
| Backend | Java 21, Spring Boot 4.2.1, Spring Web MVC, Spring Data JPA (Hibernate), Spring Security, Bean Validation, Flyway, springdoc-openapi 3.3.1, Maven |
| Database | PostgreSQL 17 (Docker) |
| Frontend | React 19, TypeScript, Vite 8, MUI 9, React Router, Redux Toolkit, axios, Vitest + React Testing Library |
| Testing | JUnit 5, Mockito, MockMvc, Testcontainers (PostgreSQL) |

## Prerequisites

- Java 21
- Docker (with Docker Compose) — used for the local database and for integration tests
- Node.js 24+ and npm 11+
- Maven Wrapper is included in `backend/` (`./mvnw`), so no local Maven installation is required

## Project structure

```
ecommerce-java-react/
├── backend/                  Spring Boot REST API (Maven)
│   └── src/main/java/com/ecommerce/api/
├── frontend/                 React + TypeScript SPA (Vite)
├── docs/screenshots/         Screenshots of the main flows
├── docker-compose.yml        Local PostgreSQL
├── .env.example              Environment variables template
└── README.md
```

## Run locally

### 1. Database

Optionally copy the environment template first (`cp .env.example .env`); the defaults below are used otherwise.

```bash
docker compose up -d db
docker compose ps        # wait for ecommerce-db to be "healthy"
```

### 2. Backend

```bash
cd backend
./mvnw spring-boot:run
```

Flyway applies the schema and seed migrations on startup. The application reads these environment variables (all optional — defaults in parentheses):

| Variable | Default | Purpose |
|---|---|---|
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_NAME` | `ecommerce` | Database name |
| `DB_USER` | `ecommerce` | Database user |
| `DB_PASSWORD` | `ecommerce` | Database password |
| `SERVER_PORT` | `8080` | HTTP port |

Once started:

- Health check: <http://localhost:8080/api/health>
- Swagger UI: <http://localhost:8080/api/swagger-ui/index.html>
- OpenAPI JSON: <http://localhost:8080/api/v3/api-docs>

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
| GET | `/api/categories` | Public | List all categories sorted by name |
| GET | `/api/products` | Public | Search active products with filters, sorting and pagination |
| GET | `/api/products/{id}` | Public | Product detail; inactive or unknown products return `404` |
| POST | `/api/products` | Open* | Create a product (`201` + `Location` header) |
| PUT | `/api/products/{id}` | Open* | Update a product |
| DELETE | `/api/products/{id}` | Open* | Deactivate a product (soft delete, `204`) |

\* Product write endpoints are scaffolded in this milestone and will be restricted to the `ADMIN` role once JWT authentication lands.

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

Errors use the RFC 9457 Problem Details format (`application/problem+json`) with `type`, `title`, `status`, `detail`, `instance`, and a stable `code` for clients (for example `PRODUCT_NOT_FOUND`, `INVALID_SORT`, `INVALID_PRICE_RANGE`). Validation failures also include an `errors` array of `{ field, message }`.

## Database

PostgreSQL runs in Docker (`postgres:17-alpine`). Schema changes are managed exclusively with Flyway migrations located in `backend/src/main/resources/db/migration`; Hibernate runs with `ddl-auto=validate` so entities and migrations cannot drift apart.

- `V1__create_catalog_schema.sql`: `categories` and `products` tables, constraints and indexes.
- `V2__seed_catalog.sql`: 4 categories and 16 products with image URLs.

## Testing

Backend — unit tests (JUnit 5 + Mockito) and integration tests (MockMvc against a real PostgreSQL container using Testcontainers, with Flyway migrations applied). Docker must be running:

```bash
cd backend
./mvnw verify
```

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
- **Soft deletes for products.** `DELETE /api/products/{id}` marks the product as inactive; the public catalog hides inactive products and their detail endpoint returns `404`.
- **Consistent error responses.** A global exception handler maps every error to RFC 9457 `ProblemDetail` with a stable `code` and field-level `errors` for validation failures.
- **Catalog state in Redux Toolkit.** The `catalog` slice tracks items, pagination metadata, loading and error state, and discards stale responses from superseded requests using the thunk request id.
- **Redux Toolkit over Context API.** Shared state (catalog now; auth, cart and orders next) is updated from several places and drives cross-cutting UI changes, so a centralized store with selectors, predictable reducers and built-in async lifecycle keeps those updates traceable and avoids re-rendering every consumer or hand-rolling async state across multiple contexts.
- **Filters live in the URL.** Name, categories, price range, sort, page and page size (8, 12, 24 or 48 items) are stored as query parameters, so filtered views are shareable and survive reloads and back/forward navigation. Search sits in the app bar, category checkboxes (none selected means all categories) and a dual-thumb price range slider (with the selected range shown above it) live in a left sidebar that scrolls with the page, and sorting and page size are selectors in the results toolbar. The header search input is debounced, and the price range is applied when the slider interaction ends.
- **Remote product photos.** `products.image_url` stores absolute Pexels CDN URLs and the API returns them as-is; the frontend renders them with a neutral placeholder when the URL is missing or the image fails to load. Product photos are hotlinked from Pexels under its free license.

## Challenges encountered

- **Optional filters in JPQL vs PostgreSQL.** Passing `null` parameters for optional filters made Hibernate bind them as untyped values, and PostgreSQL rejected `lower(bytea)`. The search query was moved to JPA Specifications, which also made LIKE-wildcard escaping straightforward.
- **Shared database across integration tests.** All integration tests reuse one Testcontainers PostgreSQL instance and Spring context. Write tests run inside a rolled-back transaction, and seeded rows are located by unique name instead of hardcoded ids.
- **Lazy category loading and N+1 queries.** With `open-in-view=false`, DTO mapping must happen inside the transactional service, and the specification query uses an entity graph so each product's category is fetched in the same query.
- **Keeping the URL and controlled inputs in sync.** With the URL as the source of truth, the debounced header search can overwrite what the user is typing when the URL changes; the input tracks its committed value and only navigates when the trimmed value diverges, while stale API responses are ignored by request id.
- **Sourcing product images.** Pexels pages block automated browsing, so candidate photos were sourced from search results and every direct CDN URL was verified (HTTP 200 and visual check) before being added to the seed.

## Roadmap

- Accounts and JWT authentication (HttpOnly cookie), role-based authorization
- Shopping cart
- Orders and order history
- Admin backoffice (products, orders, users)
- Docker packaging for the full stack
