# ExamThala Backend — Phase 2 API Documentation

All endpoints are rooted at `http://localhost:8080` in development and protected by Spring Security 7 (`SecurityConfig`). Standard errors use `ApiErrorResponse` JSON with `X-Request-Id` correlation headers.

> **Interactive Swagger UI (development profile only)**: `http://localhost:8080/swagger-ui.html`  
> OpenAPI JSON: `http://localhost:8080/v3/api-docs`  
> Disabled by default in production (`application-prod.yml`).

---

## Security Mechanisms

| Mechanism | Details |
| :--- | :--- |
| **Access Token** | Short-lived HS256 JWT (`JWT_ACCESS_EXPIRATION_MINUTES`, default 15 min) sent in `Authorization: Bearer <token>`. Verified against signature, `exp`, `iss`, `aud`, live DB `status == active`, `deleted_at IS NULL`, and `token_version`. |
| **Refresh Token** | 256-bit random opaque token stored **only as SHA-256 hex digest** in MySQL (`refresh_tokens`). Delivered exclusively via `HttpOnly; SameSite=Lax; Path=/api/v1/auth` cookie (`Secure=true` in prod). Rotated transactionally with `PESSIMISTIC_WRITE` lock and family-based reuse detection. |
| **CSRF Protection** | Required on cookie-authenticated endpoints (`POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`). Fetch token from `GET /api/v1/auth/csrf`, which sets `XSRF-TOKEN` cookie and returns `{ token, headerName: "X-XSRF-TOKEN" }`. Also validates `Origin` header against `CORS_ALLOWED_ORIGINS` when present. |
| **Sensitive Field Policy** | `password_hash`, refresh token hashes, and invitation token hashes are **never** serialized in API responses or written to audit logs. |

---

## 1. Authentication Endpoints (`/api/v1/auth`)

### `GET /api/v1/auth/csrf` — Public
Issues a CSRF token cookie (`XSRF-TOKEN`) and returns the header value required for `/refresh` and `/logout`.

**Response `200 OK`**
```json
{
  "token": "<csrf-token>",
  "headerName": "X-XSRF-TOKEN",
  "cookieName": "XSRF-TOKEN"
}
```

### `POST /api/v1/auth/login` — Public (rate-limited)
Authenticates an active staff account. Rejects unknown, deleted, suspended, invited, or locked accounts with a generic `401 INVALID_CREDENTIALS` message.

**Request**
```json
{
  "email": "admin@examthala.example",
  "password": "<strong-password>"
}
```

**Response `200 OK`**  
Sets header: `Set-Cookie: examthala_rt=<opaque-token>; Path=/api/v1/auth; Max-Age=604800; HttpOnly; SameSite=Lax; Secure`
```json
{
  "accessToken": "<jwt-access-token>",
  "tokenType": "Bearer",
  "expiresInSeconds": 900,
  "expiresAt": "2026-12-21T06:25:00Z",
  "user": {
    "id": "uuid",
    "displayName": "Super Admin",
    "avatarInitial": "S",
    "email": "admin@examthala.example",
    "status": "active",
    "roleId": "10000000-0000-4000-8000-000000000001",
    "roleCode": "SUPER_ADMIN",
    "roleName": "Super Administrator",
    "roles": ["SUPER_ADMIN"],
    "permissions": ["users:manage", "audit_logs:read", "..."],
    "lastActiveAt": "2026-12-21T06:10:00Z"
  }
}
```

**Error Codes**: `400 VALIDATION_FAILED`, `401 INVALID_CREDENTIALS`, `429 TOO_MANY_REQUESTS`.

### `POST /api/v1/auth/refresh` — Cookie + CSRF required
Requires `examthala_rt` cookie and matching `XSRF-TOKEN` cookie + `X-XSRF-TOKEN` header. Rotates the refresh token atomically. Reusing an already-rotated/revoked token revokes the entire token family immediately (`401 REFRESH_TOKEN_REUSED`) and clears the cookie.

**Response `200 OK`**: Same shape as `/login` with a new `Set-Cookie: examthala_rt=...`.

**Error Codes**: `401 INVALID_REFRESH_TOKEN`, `401 REFRESH_TOKEN_EXPIRED`, `401 REFRESH_TOKEN_REUSED`, `403 ACCESS_DENIED` (missing/bad CSRF), `403 INVALID_ORIGIN`.

### `POST /api/v1/auth/logout` — Cookie + CSRF required
Revokes the current refresh token family and clears `examthala_rt`.

**Response `204 No Content`**

### `GET /api/v1/auth/me` — Bearer JWT required
Returns the live `CurrentUserResponse` for the authenticated staff member.

### `POST /api/v1/auth/change-password` — Bearer JWT required
Verifies `currentPassword`, validates `newPassword` (12–128 chars, mixed case + digit + symbol, different from current), updates BCrypt hash, increments `token_version`, revokes all refresh tokens, and clears the refresh cookie.

**Request**
```json
{
  "currentPassword": "<old-password>",
  "newPassword": "<new-strong-password>"
}
```

**Response `204 No Content`**

---

## 2. Invitation Acceptance (`/api/v1/invitations`)

### `POST /api/v1/invitations/accept` — Public
Consumes a single-use, unexpired, unrevoked staff invitation token, sets the account password (BCrypt), and transitions the user from `invited` to `active`.

**Request**
```json
{
  "token": "<raw-invitation-token>",
  "password": "<new-strong-password>"
}
```

**Response `200 OK`**: `AdminUserResponse` with `status: "active"` and `hasPendingInvitation: false`.

**Error Codes**: `400 INVALID_INVITATION`, `400 WEAK_PASSWORD`, `409 INVITATION_ALREADY_USED`, `409 INVITATION_NOT_APPLICABLE`.

---

## 3. Staff Management (`/api/v1/admin/users`)
Requires Bearer JWT with authority `users:manage`.

| Method & Path | Description | Guards |
| :--- | :--- | :--- |
| `GET /api/v1/admin/users` | List all non-deleted staff members (matches `AdminUser` model) | `users:manage` |
| `GET /api/v1/admin/users/{id}` | Get single staff member detail | `users:manage` |
| `POST /api/v1/admin/users/invite` | Invite new staff (`MANUAL_OUT_OF_BAND` mode — returns one-time `invitationToken` once; email is not sent in Phase 2) | `users:manage`; `SUPER_ADMIN` role required to invite `SUPER_ADMIN` |
| `POST /api/v1/admin/users/{id}/invitations/revoke` | Revoke pending invitation(s) | `users:manage` |
| `PATCH /api/v1/admin/users/{id}/role` | Update role (`{ "roleId": "uuid" }`). Increments `token_version` and revokes refresh sessions. | `users:manage`; anti-escalation; blocks demoting last active `SUPER_ADMIN` |
| `PATCH /api/v1/admin/users/{id}/status` | Update status (`{ "status": "active" \| "suspended" }`). Suspending invalidates sessions. | `users:manage`; blocks self-suspension & suspending last active `SUPER_ADMIN`; invited users must accept invite first |

---

## 4. Roles & Permissions (`/api/v1/admin`)

| Method & Path | Description | Guards |
| :--- | :--- | :--- |
| `GET /api/v1/admin/roles` | List RBAC roles (`SUPER_ADMIN`, `CONTENT_EDITOR`, `MOCK_TEST_REVIEWER`) and their permissions | `users:manage` |
| `GET /api/v1/admin/permissions` | List all 15 RBAC permission codes | `users:manage` |
| `PUT /api/v1/admin/roles/{id}/permissions` | Replace role permissions (`{ "permissionCodes": ["..."] }`). Invalidates sessions for all holders of the role. | `ROLE_SUPER_ADMIN` + `users:manage`; blocks removing `users:manage` from `SUPER_ADMIN` |

---

## 5. Security Audit Events (`/api/v1/admin/security-events`)

| Method & Path | Description | Guards |
| :--- | :--- | :--- |
| `GET /api/v1/admin/security-events?eventType=&page=0&size=25` | Paginated read-only view of append-only authentication & RBAC audit events (`size` capped at 100) | `audit_logs:read` |
