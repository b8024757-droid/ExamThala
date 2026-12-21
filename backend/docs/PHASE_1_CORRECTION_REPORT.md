# Phase 1 Hardening & Correction Report

## 1. Summary of Changes Applied

1. **Spring Boot Upgrade (`3.4.5` → `4.2.1`, Java 21 LTS retained)**:
   - Updated `backend/pom.xml` parent to `org.springframework.boot:spring-boot-starter-parent:4.2.1`.
   - Switched to Spring Boot 4 modular starters:
     - `spring-boot-starter-web` → `spring-boot-starter-webmvc`
     - Added **`spring-boot-starter-flyway`** (required for Flyway auto-configuration in Boot 4) alongside `flyway-mysql`
     - Added `spring-boot-starter-webmvc-test` and `spring-boot-starter-security-test` alongside `spring-boot-starter-test`
   - Pinned verified compatible third-party versions:
     - `org.springdoc:springdoc-openapi-starter-webmvc-ui`: `2.8.6` → **`3.3.0`** (Spring Boot 4 line)
     - `io.jsonwebtoken:jjwt-*`: `0.12.6` → **`0.13.0`** *(note: `jjwt-jackson:0.13.0` uses Jackson 2 internally in a separate package namespace `com.fasterxml.jackson.*`, coexisting safely with Spring Boot 4's Jackson 3 `tools.jackson.*`; track JJWT `0.14+` for native Jackson 3 support later)*
     - `org.apache.pdfbox:pdfbox`: `3.0.4` → **`3.0.8`**
     - `com.mysql:mysql-connector-j`, `flyway-mysql`: managed by Spring Boot 4.2.1 BOM.

2. **Jackson 3 & Hibernate 7 Compatibility Fixes**:
   - `SecurityProblemSupport.java`: Migrated from `com.fasterxml.jackson.databind.ObjectMapper` to Spring Boot 4 / Jackson 3 **`tools.jackson.databind.json.JsonMapper`**.
   - `application.yml`: Updated `spring.jackson.serialization.write-dates-as-timestamps: false` → **`spring.jackson.datatype.datetime.write-dates-as-timestamps: false`** to prevent Spring Boot 4 startup `BindException`.
   - `BaseAuditableEntity.java`: Added explicit `columnDefinition = "CHAR(36)"` on `id` and `columnDefinition = "DATETIME(3)"` on `created_at` / `updated_at` to match Flyway MySQL DDL strictly under Hibernate 7 `ddl-auto: validate`.

3. **Functional Maven Wrapper (Windows & Linux/macOS)**:
   - Added `backend/.mvn/wrapper/maven-wrapper.properties` (Maven Wrapper **3.3.2**, `only-script`, Apache Maven **3.9.11** with verified SHA-256 `0d7125e8c91097b36edb990ea5934e6c68b4440eef4ea96510a0f6815e7eeadb`).
   - Added `backend/mvnw` (POSIX shell script with `sha256sum`/`shasum` verification, `chmod +x` applied) and `backend/mvnw.cmd` (Windows batch + PowerShell script with TLS 1.2 & `Get-FileHash` SHA-256 verification).

4. **Flyway Migration Audit (`V1` & `V2`)**:
   - Engine: All 11 tables use `InnoDB`, `DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci` (safe for English, Tamil, and 4-byte Unicode symbols).
   - UUID consistency: Every PK and FK uses `CHAR(36)` consistently; zero `AUTO_INCREMENT` integer IDs.
   - Foreign keys: All 15 FK columns match referenced PK type/length (`CHAR(36)`) with explicit `ON DELETE RESTRICT`/`CASCADE`/`SET NULL` semantics.
   - Unique key byte limits: `slug` (`VARCHAR(180)`) and `email` (`VARCHAR(190)`) remain well within InnoDB's key size limits under `utf8mb4`.
   - Status separation: `editorial_status` and `recruitment_status` remain independent with distinct `CHECK` constraints across both `examinations` and `notifications`.
   - Added **`chk_notifications_app_dates`** constraint enforcing `application_end_date >= application_start_date` when both dates are present.
   - `users.avatar_initial` verified as `VARCHAR(8)` (safe for multi-codepoint Tamil/Unicode initials).
   - Zero fabricated examination data, zero user accounts, and zero default administrator passwords in `V1` or `V2`.
   - Hibernate remains strictly set to `ddl-auto: validate` and `open-in-view: false`; Flyway is the sole authoritative schema tool (`clean-disabled: true` in `prod`).

5. **Security & Configuration Hardening**:
   - Confirmed only `GET /api/v1/health`, `GET /actuator/health`, `GET /actuator/health/**`, `GET /actuator/info`, and (when explicitly enabled in `dev`) `GET` Swagger/OpenAPI endpoints are permitted; every other endpoint requires authentication.
   - Added `CookieProperties` (`app.security.cookie.*`) registered on `ExamThalaBackendApplication`, configuring `COOKIE_SECURE=true` in base/`prod` (overridable to `false` only in local HTTP `dev`).
   - Added `X-XSRF-TOKEN` and `X-Attempt-Token` to allowed CORS headers, kept wildcard `*` prohibited, and kept `CORS_ALLOW_CREDENTIALS` env-configurable.
   - Updated `backend/.env.example` with cookie, CSRF, persistent PDF storage, and commented bootstrap admin placeholders (zero real credentials/secrets).

6. **Documentation & Approved Decisions**:
   - Created `backend/docs/ARCHITECTURE_DECISIONS.md` recording ADR-001 through ADR-006 (one-time Super Admin provisioning without default passwords, short-lived JWT + rotating HttpOnly Secure refresh cookies with CSRF, anonymous mock-test attempts with attempt-specific tokens & server scoring, configurable persistent PDF storage, secrets outside source control, Spring Boot 4.2.1 baseline).
   - Updated `backend/README.md` with exact Windows Java 21 LTS, MySQL 8.0+, PowerShell environment setup, `.\mvnw.cmd` execution instructions, and verification commands.

## 2. Honest Verification Status (This Environment)

- **NOT executed in this container**: `java`, `mvn`, and `mysql` are **not installed** in this runtime environment. Therefore, Maven dependency resolution, Java compilation, `SlugValidatorTest`, Flyway migration execution against MySQL, Hibernate schema validation, and Spring Boot startup were **NOT** executed and are **NOT** claimed as passed.
- **Verified in this container**:
  - XML well-formedness of `backend/pom.xml`
  - POSIX shell syntax check (`sh -n backend/mvnw`) and executable bit on `backend/mvnw`
  - Static secret/password scan across `backend/`
  - All 63 reference files in `references/` preserved untouched
  - All existing frontend files (`src/`, `index.html`, `package.json`, `vite.config.ts`) and 43 routes preserved untouched.

## 3. Local Verification Checklist (Run on Windows / Dev Machine)

Run these steps locally in `backend/` and confirm each passes before approving **Phase 2**:

- [ ] `java -version` prints Java **21.x** (Eclipse Temurin / OpenJDK 21 LTS).
- [ ] MySQL **8.0.16+** service is running on `localhost:3306` with database `examthala` (`utf8mb4` / `utf8mb4_unicode_ci`) and user `examthala_app`.
- [ ] Environment variables from `backend/.env.example` are exported in your shell (no secrets committed).
- [ ] `.\mvnw.cmd -v` downloads Apache Maven **3.9.11**, verifies SHA-256 checksum, and prints version `3.9.11`.
- [ ] `.\mvnw.cmd clean test` resolves Spring Boot `4.2.1` + `springdoc 3.3.0` + `jjwt 0.13.0` + `pdfbox 3.0.8` cleanly and passes `SlugValidatorTest`.
- [ ] `.\mvnw.cmd package -DskipTests` produces `target/examthala-backend-0.1.0-SNAPSHOT.jar`.
- [ ] `.\mvnw.cmd spring-boot:run` starts on port `8080`, executes Flyway `V1` & `V2` cleanly, and passes Hibernate `ddl-auto: validate` with zero errors.
- [ ] `SELECT version, success FROM examthala.flyway_schema_history;` shows `1` and `2` with `success = 1`.
- [ ] `SELECT COUNT(*) FROM examthala.users;` returns `0`, `SELECT COUNT(*) FROM examthala.examinations;` returns `0`, and `SELECT COUNT(*) FROM examthala.roles;` returns `3`.
- [ ] `GET http://localhost:8080/api/v1/health` returns HTTP `200` with `status: "UP"` and `database: "UP"`.
- [ ] `GET http://localhost:8080/actuator/health` returns HTTP `200` with `{"status":"UP"}` (no internal details exposed).
- [ ] `GET http://localhost:8080/swagger-ui.html` loads cleanly in `dev` profile.
- [ ] `GET http://localhost:8080/api/v1/admin/exams` returns HTTP `401` with JSON `ApiErrorResponse`.
- [ ] Starting with `SPRING_PROFILES_ACTIVE=prod` (with `DB_SSL_MODE` & `CORS_ALLOWED_ORIGINS` set) disables `/swagger-ui.html` and `/v3/api-docs` (returning `401`/`404`).
- [ ] Inserting a test Tamil string inside a transaction (and rolling back) confirms `utf8mb4` storage without corruption or mojibake.

## 4. Minor Follow-Up Items to Watch on First Build

- Verify `springdoc-openapi-starter-webmvc-ui:3.3.0` + `spring-boot-starter-webmvc:4.2.1` resolves cleanly from Maven Central with zero transitive conflicts (`.\mvnw.cmd dependency:tree`).
- Verify whether `application.yml` `spring.jackson.time-zone: UTC` triggers any deprecation warning in Boot 4.2.1 (safe to omit if Jackson 3 defaults to UTC).
- Confirm `jjwt-jackson:0.13.0` upgrade path to `0.14+` once Phase 2 JWT coding begins.
- **No Phase 2 code has been implemented.** Waiting for local checklist verification and approval.
