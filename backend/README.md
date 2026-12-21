# ExamThala Backend (Spring Boot 4.2.1 — Phase 1 Hardened Foundation)

Independent **Java 21 LTS + Spring Boot 4.2.1 + Maven Wrapper (3.9.11) + MySQL 8.0+ + Flyway** backend foundation for the ExamThala government examination preparation platform.

> **Scope**: Phase 1 establishes the hardened backend skeleton, Maven Wrapper, Flyway schema migrations (`V1` & `V2`), Hibernate `ddl-auto: validate`, security baseline, standardized error handling, OpenAPI config, health checks, approved architecture decisions, and complete DB/API blueprints. **Phase 2 (authentication & RBAC endpoints) has not been implemented yet.**

---

## Verified Dependency Stack

| Component | Version / Artifact | Notes |
| :--- | :--- | :--- |
| Java | **21 LTS** | `maven.compiler.release=21` |
| Spring Boot Parent | **4.2.1** | Spring Framework 7.1, Spring Security 7.2, Hibernate 7, Jackson 3 |
| Web MVC Starter | `spring-boot-starter-webmvc` | Spring Boot 4 modular starter |
| Flyway Starter | `spring-boot-starter-flyway` + `flyway-mysql` | Authoritative schema migrations (managed by BOM) |
| Data JPA & Security | `spring-boot-starter-data-jpa`, `spring-boot-starter-security` | `hibernate.ddl-auto: validate`, `open-in-view: false` |
| Validation & Actuator | `spring-boot-starter-validation`, `spring-boot-starter-actuator` | Health details hidden (`show-details: never`) |
| MySQL Driver | `com.mysql:mysql-connector-j` | Managed by Spring Boot 4.2.1 BOM |
| Springdoc OpenAPI | **3.3.0** (`springdoc-openapi-starter-webmvc-ui`) | 3.x branch required for Spring Boot 4.x |
| JJWT | **0.13.0** (`jjwt-api`, `jjwt-impl`, `jjwt-jackson`) | Coexists with Jackson 3 via separate `com.fasterxml.jackson.*` namespace |
| Apache PDFBox | **3.0.8** (`pdfbox`) | Reserved for Phase 4 PDF extraction pipeline |
| Test Starters | `spring-boot-starter-test`, `-webmvc-test`, `-security-test` | Spring Boot 4 modular test slices |
| Maven Wrapper | **3.3.2 (`only-script`)** → Apache Maven **3.9.11** | SHA-256 verified (`mvnw` & `mvnw.cmd`) |

---

## Windows Installation & Execution Instructions

### 1. Install Java 21 LTS (Windows)

Open **PowerShell** (Run as Administrator recommended) and install Eclipse Temurin JDK 21:

```powershell
winget install --id EclipseAdoptium.Temurin.21.JDK -e
```

Close and reopen PowerShell, then verify:

```powershell
java -version
javac -version
```

If `java` is not recognized, set `JAVA_HOME` to the installed JDK directory (example: `C:\Program Files\Eclipse Adoptium\jdk-21.x.x-hotspot`) and add `%JAVA_HOME%\bin` to your System `Path`.

### 2. Install & Configure MySQL 8.0+ (Windows)

Install MySQL Server 8.0+ (via **MySQL Installer for Windows** from `https://dev.mysql.com/downloads/installer/` or `winget`):

```powershell
winget install --id Oracle.MySQL -e
```

During setup:
- Ensure **MySQL Server 8.0.x** (minimum `8.0.16` for `CHECK` constraints) runs as a Windows service (`MySQL80`) on port `3306`.
- Set a strong `root` password and store it outside source control.

Verify MySQL service and CLI access:

```powershell
Get-Service MySQL*
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" --version
```

Connect as `root` and create the `examthala` database (`utf8mb4` for English & Tamil) and a dedicated least-privilege app user:

```powershell
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p
```

```sql
CREATE DATABASE examthala
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'examthala_app'@'localhost' IDENTIFIED BY '<REPLACE_WITH_STRONG_PASSWORD>';
GRANT ALL PRIVILEGES ON examthala.* TO 'examthala_app'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

### 3. Configure Environment Variables (PowerShell)

Navigate to `backend/` and set variables **in your session** (never commit credentials or `.env` files):

```powershell
cd backend

$env:SPRING_PROFILES_ACTIVE = "dev"
$env:SERVER_PORT = "8080"
$env:DB_HOST = "localhost"
$env:DB_PORT = "3306"
$env:DB_NAME = "examthala"
$env:DB_USERNAME = "examthala_app"
$env:DB_PASSWORD = "<REPLACE_WITH_STRONG_PASSWORD>"
$env:DB_SSL_MODE = "PREFERRED"
$env:CORS_ALLOWED_ORIGINS = "http://localhost:3000,http://127.0.0.1:3000"
$env:CORS_ALLOW_CREDENTIALS = "true"
$env:COOKIE_SECURE = "false"
$env:SPRINGDOC_API_DOCS_ENABLED = "true"
$env:SPRINGDOC_SWAGGER_UI_ENABLED = "true"
# Optional persistent PDF storage directory (create folder first if testing PDF paths later)
$env:PDF_STORAGE_BASE_DIR = "C:\examthala-data\pdfs"
```

*(For Command Prompt `cmd.exe`, use `set DB_PASSWORD=<REPLACE_WITH_STRONG_PASSWORD>` instead of `$env:`.)*

*(Reference template: `backend\.env.example`.)*

### 4. Build, Test, and Run Using the Maven Wrapper (`mvnw.cmd`)

No global Maven installation is required — `mvnw.cmd` downloads and SHA-256 verifies Apache Maven **3.9.11** on first run:

```powershell
# Compile and run unit tests (no MySQL required for SlugValidatorTest)
.\mvnw.cmd clean test

# Build executable JAR (skipping tests if already run)
.\mvnw.cmd package -DskipTests

# Start Spring Boot backend on port 8080 (requires MySQL running & env vars set)
.\mvnw.cmd spring-boot:run
```

On startup:
1. Flyway automatically executes `V1__initial_core_schema.sql` and `V2__seed_rbac_metadata.sql`.
2. Hibernate validates every entity mapping against MySQL (`ddl-auto: validate`) without creating or altering tables.

### 5. Verify Endpoints (PowerShell)

```powershell
# Public health check (expected: 200 OK, status UP, database UP)
Invoke-RestMethod http://localhost:8080/api/v1/health

# Public actuator health (expected: 200 OK, {"status":"UP"})
Invoke-RestMethod http://localhost:8080/actuator/health

# Protected route check (expected: 401 Unauthorized JSON ApiErrorResponse)
try { Invoke-WebRequest http://localhost:8080/api/v1/admin/exams } catch { $_.Exception.Response.StatusCode.value__ }

# Swagger UI (dev profile only)
Start-Process "http://localhost:8080/swagger-ui.html"
```

---

## Linux / macOS Quick Reference

```bash
cd backend
export SPRING_PROFILES_ACTIVE=dev
export DB_HOST=localhost DB_PORT=3306 DB_NAME=examthala
export DB_USERNAME=examthala_app DB_PASSWORD='<REPLACE_WITH_STRONG_PASSWORD>'
export CORS_ALLOWED_ORIGINS='http://localhost:3000,http://127.0.0.1:3000'
export COOKIE_SECURE=false

./mvnw clean test
./mvnw spring-boot:run
```

---

## Public Access Rules (Phase 1)

Only the following endpoints are publicly accessible:
- `GET /api/v1/health`
- `GET /actuator/health`, `GET /actuator/health/**`, `GET /actuator/info`
- `GET /swagger-ui.html`, `GET /swagger-ui/**`, `GET /v3/api-docs/**` *(**dev only** — disabled by default in `prod`)*

Every other route returns HTTP `401 Unauthorized` with a sanitized JSON `ApiErrorResponse`.

## Documentation Index

- [`docs/ARCHITECTURE_DECISIONS.md`](docs/ARCHITECTURE_DECISIONS.md) — Approved ADR-001 through ADR-006
- [`docs/DATABASE_BLUEPRINT.md`](docs/DATABASE_BLUEPRINT.md) — Full relational schema, ERD & invariants
- [`docs/FUTURE_MIGRATIONS.md`](docs/FUTURE_MIGRATIONS.md) — Planned Flyway migrations `V3`–`V8`
- [`docs/API_MAPPING.md`](docs/API_MAPPING.md) — Mapping of all 23 public routes, 20 admin routes & 4 mock-test workflows
- [`docs/PHASE_1_CORRECTION_REPORT.md`](docs/PHASE_1_CORRECTION_REPORT.md) — Hardening changes, Flyway audit & local verification checklist
