# Initial Super Admin Bootstrap Procedure

ExamThala ships with **no default administrator account, no hardcoded passwords, and no public admin registration endpoint**. Normal application startup never creates an administrator user.

## Safety Guarantees

- **Explicit opt-in**: `SuperAdminBootstrapRunner` loads only when `BOOTSTRAP_SUPER_ADMIN_ENABLED=true`. Default is `false`.
- **Single execution & concurrency safety**: `SuperAdminBootstrapService` acquires a MySQL `SELECT ... FOR UPDATE` (`PESSIMISTIC_WRITE`) lock on the `bootstrap_locks` row named `super_admin_bootstrap` seeded by Flyway `V3`.
- **Duplicate protection**: Fails with `409 Conflict` if `completed_at` is already populated or if any active `SUPER_ADMIN` user already exists.
- **Password policy**: Requires 12–128 characters with uppercase, lowercase, numeric, and special characters. Stored exclusively as a BCrypt (cost 12) hash.
- **Audit trail**: Records a `SUPER_ADMIN_BOOTSTRAPPED` event in `security_audit_events` without logging the password.

---

## Option A — Interactive Console Setup (Recommended)

Ensure MySQL is running and Flyway `V1`–`V3` have been applied.

### Linux / macOS
```bash
cd backend
export SPRING_PROFILES_ACTIVE=prod   # or dev
export DB_HOST=localhost DB_PORT=3306 DB_NAME=examthala
export DB_USERNAME=examthala_app DB_PASSWORD='<your-db-password>'
export JWT_SECRET="$(openssl rand -base64 48)"
export CORS_ALLOWED_ORIGINS='https://admin.your-domain.example'
export BOOTSTRAP_SUPER_ADMIN_ENABLED=true

./mvnw spring-boot:run
```
When prompted on the terminal, enter:
1. Display name
2. Email address
3. Password (masked input via `System.console().readPassword()`)
4. Confirm password

### Windows (PowerShell)
```powershell
cd backend
$env:SPRING_PROFILES_ACTIVE = "dev"
$env:DB_HOST = "localhost"
$env:DB_PORT = "3306"
$env:DB_NAME = "examthala"
$env:DB_USERNAME = "examthala_app"
$env:DB_PASSWORD = "<your-db-password>"
$env:JWT_SECRET = [Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
$env:CORS_ALLOWED_ORIGINS = "http://localhost:3000"
$env:BOOTSTRAP_SUPER_ADMIN_ENABLED = "true"

.\mvnw.cmd spring-boot:run
```

---

## Option B — Protected Environment Variables (Automated / Non-Interactive)

Use secret management (CI/CD vault, Kubernetes Secret, systemd `EnvironmentFile`) — **never commit credentials to source control**.

```bash
export BOOTSTRAP_SUPER_ADMIN_ENABLED=true
export BOOTSTRAP_ADMIN_NAME="Platform Administrator"
export BOOTSTRAP_ADMIN_EMAIL="admin@your-domain.example"
export BOOTSTRAP_ADMIN_PASSWORD="<strong-secret-from-vault>"
java -jar target/examthala-backend-0.1.0-SNAPSHOT.jar
```

---

## Mandatory Post-Bootstrap Cleanup

Immediately after seeing `Initial Super Admin provisioning completed`:

1. Stop the process (or restart cleanly).
2. Set `BOOTSTRAP_SUPER_ADMIN_ENABLED=false` (or unset it).
3. Unset `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD`.
4. Verify re-running with `BOOTSTRAP_SUPER_ADMIN_ENABLED=true` fails with `BOOTSTRAP_ALREADY_COMPLETED`.
5. Sign in via `POST /api/v1/auth/login` and invite additional staff using `POST /api/v1/admin/users/invite`.
