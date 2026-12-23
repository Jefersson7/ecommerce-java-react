# E-Commerce

Full-stack e-commerce application with a REST API built on Spring Boot (Java 21) and PostgreSQL, and a React + TypeScript single-page application.

> Current status: project foundation in place — API health check, OpenAPI documentation, PostgreSQL wiring with Flyway and Testcontainers, and the frontend shell with MUI and Vite. Catalog, accounts, cart, orders and admin features are added in subsequent milestones; this README is updated alongside them.

## Tech stack

| Layer | Technologies |
|---|---|
| Backend | Java 21, Spring Boot 4.2.1, Spring Web MVC, Spring Data JPA (Hibernate), Spring Security, Bean Validation, Flyway, springdoc-openapi 3.3.1, Maven |
| Database | PostgreSQL 17 (Docker) |
| Frontend | React 19, TypeScript, Vite 8, MUI 9, React Router, axios, Vitest + React Testing Library |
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

The application reads these environment variables (all optional — defaults in parentheses):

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

## Database

PostgreSQL runs in Docker (`postgres:17-alpine`). Schema changes are managed exclusively with Flyway migrations located in `backend/src/main/resources/db/migration`; Hibernate runs with `ddl-auto=validate` so entities and migrations cannot drift apart.

## Testing

Backend (unit tests plus integration tests with MockMvc against a real PostgreSQL container — Docker must be running):

```bash
cd backend
./mvnw verify
```

Frontend:

```bash
cd frontend
npm test
npm run build
npm run lint
```

## Design decisions

- **Everything under `/api`.** `server.servlet.context-path=/api` keeps every HTTP endpoint — health, Swagger UI, OpenAPI JSON, and future business endpoints — behind one prefix, which also matches the frontend dev proxy.
- **PostgreSQL everywhere.** No in-memory database: integration tests use Testcontainers with the same `postgres:17-alpine` image as local development, so Flyway migrations and Hibernate mappings are verified against the real engine.
- **Flyway + `ddl-auto=validate` from day one.** Deterministic schema evolution; the application refuses to start if an entity does not match the migrated schema.
- **Custom health endpoint.** `GET /api/health` checks the database with `SELECT 1` and returns only `status`, `database` and `timestamp` (no Actuator dependency).

## Challenges encountered

- Spring Boot 4 splits web and test starters into granular modules (`spring-boot-starter-webmvc`, `spring-boot-starter-webmvc-test`, etc.) and Testcontainers 2 moved `PostgreSQLContainer` to `org.testcontainers.postgresql`. The project uses those current coordinates and package names.
- MUI 9 no longer accepts system props such as `alignItems` directly on `Stack`; responsive alignment is applied through the `sx` prop instead.

## Roadmap

- Accounts and JWT authentication (HttpOnly cookie), role-based authorization
- Product catalog with search and filters
- Shopping cart
- Orders and order history
- Admin backoffice (products, orders, users)
- Docker packaging for the full stack
