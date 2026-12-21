# ExamThala Backend — Phase 2 Implementation & Verification Report

**Phase**: Phase 2 — Authentication, User Management, and Role-Based Access Control  
**Stack**: Java 21 LTS, Spring Boot `4.2.1`, Spring Security `7`, Hibernate `7`, Flyway, MySQL `8.0+`, JJWT `0.13.0`, Springdoc OpenAPI `3.3.0`, BCrypt (cost 12)  
**Scope Boundary**: Phase 2 only. Frontend files, 43 routes, 63 reference files, mock datasets, and visual designs were left untouched. Student accounts, content management APIs, and Phase 3–5 modules were not started.

---

## Deliverables Checklist (9/9 Code & Documentation Complete)

| # | Deliverable | Status | Primary Artifacts |
| :- | :--- | :--- | :--- |
| 1 | Authentication & authorization implementation | Implemented (compile/runtime deferred) | `JwtService`, `TokenHashingService`, `LoginRateLimiter`, `AuthenticatedUser`, `JwtAuthenticationFilter`, `RefreshCookieService`, `RequestMetadataUtil`, `SecurityConfig`, `AuthService`, `AuthController` |
| 2 | Staff, invitation, role & permission APIs | Implemented (compile/runtime deferred) | `AdminUserController`, `AdminRoleController`, `InvitationController`, `SecurityAuditController`, `StaffRbacService`, `UserRbacMapper`, Phase 2 DTOs |
| 3 | One-time Super Admin provisioning | Implemented (compile/runtime deferred) | `SuperAdminBootstrapService`, `SuperAdminBootstrapRunner`, `bootstrap_locks` table, `backend/docs/SUPER_ADMIN_BOOTSTRAP.md` |
| 4 | Sequential Flyway migration (`V3`) | Implemented (`V1` & `V2` untouched) | `V3__auth_invitations_and_security_events.sql` |
| 5 | Swagger / OpenAPI annotations | Implemented (dev-only exposure) | `OpenApiConfig`, `@Tag` / `@Operation` / `@SecurityRequirement` on all Phase 2 controllers |
| 6 | Auth, RBAC & security automated tests | Implemented (execution deferred) | `PasswordPolicyValidatorTest`, `JwtServiceTest`, `TokenHashingServiceTest`, `LoginRateLimiterTest`, `AuthServiceTest`, `SuperAdminBootstrapServiceTest`, `StaffRbacServiceTest`, `AuthControllerSecurityTest`, `MySqlAuthIntegrationTest` |
| 7 | API request/response documentation | Complete | `backend/docs/PHASE_2_API_DOCS.md` |
| 8 | Phase 2 implementation & verification report | Complete | This document (`backend/docs/PHASE_2_REPORT.md`) |
| 9 | Unresolved issues & deferred local checks | Documented below | Section "Verification Status & Deferred Local Checks" |

---

## Key Security Controls Implemented

- **Stateless Bearer JWT + DB Revocation Check**: HS256 JWTs carry `sub`, `iss`, `aud`, `jti`, `iat`, `exp`, `tv` (`token_version`), `roles`, and `perms`. `JwtAuthenticationFilter` verifies signature, expiry, issuer, and audience, then confirms the live DB user is active, not soft-deleted, and matches `token_version`.
- **Rotating Refresh Tokens & Reuse Detection**: 256-bit random opaque tokens are stored strictly as SHA-256 hex digests in `refresh_tokens`, delivered in `HttpOnly; SameSite=Lax; Path=/api/v1/auth` cookies (`Secure=true` in production). Rotation acquires a `PESSIMISTIC_WRITE` row lock. Reusing any revoked token revokes the entire `family_id` and commits the revocation (`noRollbackFor = UnauthorizedException.class`).
- **CSRF + Origin Protection**: `CookieCsrfTokenRepository.withHttpOnlyFalse()` enforces `X-XSRF-TOKEN` + `XSRF-TOKEN` cookie matching specifically on cookie-authenticated endpoints (`POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`). Requests carrying a disallowed `Origin` header are rejected (`403 INVALID_ORIGIN`).
- **Login Hardening**: Sliding-window rate limiter (`LoginRateLimiter`), dummy BCrypt verification on missing/inactive users to reduce email timing enumeration, generic `INVALID_CREDENTIALS` errors, and DB account lockout after repeated failures (`noRollbackFor = UnauthorizedException.class` commits failure counters).
- **RBAC Reuse & Anti-Escalation**: Reuses exact `V2` roles (`SUPER_ADMIN`, `CONTENT_EDITOR`, `MOCK_TEST_REVIEWER`) and all 15 permission codes. Enforces `@PreAuthorize` server-side, blocks non-`SUPER_ADMIN` from inviting/assigning/modifying `SUPER_ADMIN` or editing role permissions, blocks self-suspension, blocks removing/suspending the last active `SUPER_ADMIN`, prevents removing `users:manage` from `SUPER_ADMIN`, and invalidates affected sessions on password/role/status/permission changes.
- **Staff Invitations (`MANUAL_OUT_OF_BAND`)**: Single-use hashed tokens with configurable expiry; no pretend email sending.
- **Append-Only Security Audit Log**: `SecurityAuditService` runs in `Propagation.REQUIRES_NEW`, derives actors from `SecurityContextHolder`, truncates untrusted metadata, and never logs passwords or token secrets.

---

## Verification Status & Deferred Local Checks

**Important**: `java`, `mvn`, and `mysql` are **not installed** in this workspace container. Therefore:
- Java compilation (`./mvnw compile` / `./mvnw test-compile`) was **NOT executed**.
- Unit tests and `@WebMvcTest` security tests were **NOT executed**.
- Flyway `V1`–`V3` execution against MySQL 8.0+ and Hibernate `ddl-auto: validate` were **NOT executed**.
- Live HTTP testing (login, cookie refresh, CSRF rejection, reuse detection, bootstrap runner, Swagger UI) was **NOT executed**.

### Deferred Local Verification Checklist (Run on Windows/Linux with Java 21 + MySQL 8.0+)

1. Start MySQL 8.0+ with UTF-8 (`utf8mb4_unicode_ci`) database `examthala`.
2. Export `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` (>= 32 random bytes Base64), `CORS_ALLOWED_ORIGINS=http://localhost:3000`.
3. Run unit & WebMvc slice tests:
   - Windows: `.\mvnw.cmd test`
   - Linux/macOS: `./mvnw test`
4. Start app once with `BOOTSTRAP_SUPER_ADMIN_ENABLED=true` to apply Flyway `V1`–`V3`, validate Hibernate mappings, and provision the initial Super Admin.
5. Verify repeated bootstrap fails with `BOOTSTRAP_ALREADY_COMPLETED`.
6. Restart with `BOOTSTRAP_SUPER_ADMIN_ENABLED=false` and verify:
   - `GET /api/v1/health` returns `200 UP`.
   - `GET /api/v1/auth/csrf` sets `XSRF-TOKEN` cookie and returns token.
   - `POST /api/v1/auth/login` sets `HttpOnly` refresh cookie and returns short-lived JWT.
   - `POST /api/v1/auth/refresh` returns `403` without `X-XSRF-TOKEN`, succeeds with token, and revokes token family when old token is replayed.
   - `GET /api/v1/admin/users`, `GET /api/v1/admin/roles`, `GET /api/v1/admin/security-events` return `401` unauthenticated and `403` for `CONTENT_EDITOR`.
   - `POST /api/v1/admin/users/invite` -> `POST /api/v1/invitations/accept` activates a staff member once and rejects reuse.
   - `PATCH /api/v1/admin/users/{id}/role`, `PATCH /api/v1/admin/users/{id}/status`, and `PUT /api/v1/admin/roles/{id}/permissions` immediately invalidate existing JWTs.
7. Optionally run `MySqlAuthIntegrationTest` on a **fresh test database** with `RUN_MYSQL_INTEGRATION_TESTS=true` and `TEST_BOOTSTRAP_PASSWORD` set.

---

## Known Limitations / Unresolved Items for Future Hardening

1. **Single-instance rate limiter**: `LoginRateLimiter` is in-memory (`ConcurrentHashMap`). Multi-instance production deployments should enforce rate limiting at an API gateway or shared Redis store.
2. **Email delivery not wired**: Staff invitations intentionally operate in `MANUAL_OUT_OF_BAND` mode in Phase 2 until an SMTP/email provider is approved and configured.
3. **Spring Boot 4.2.1 / Springdoc 3.3.0 / JJWT 0.13.0 compile check pending**: Imports (`org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest`, `org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher`, `tools.jackson.databind.json.JsonMapper`) must be confirmed by local Maven compilation because no JDK/Maven exists in this container.
4. **Refresh cookie `SameSite` / cross-origin deployment**: Frontend and backend must share a parent domain (or use a reverse proxy under `/api`) for `SameSite=Lax` cookies to flow seamlessly in production over HTTPS.
5. **Frontend integration deferred**: React `AdminLoginPage` and `UserRoleManagementPage` remain on in-memory mock data until frontend API wiring is approved.

**Status**: Phase 2 implementation complete (pending local JDK/MySQL verification). Ready for review before starting Phase 3.
