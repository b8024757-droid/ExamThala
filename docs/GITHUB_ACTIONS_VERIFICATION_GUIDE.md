# GitHub Actions Full-Stack Verification Guide

This guide explains how to run the manual full-stack verification pipeline defined in `.github/workflows/examthala-verification.yml`.

## What the Workflow Verifies
The workflow uses **`workflow_dispatch`** (manual trigger only), runs on GitHub-hosted Ubuntu Linux runners with least-privilege permissions (`contents: read`), and performs **no deployments, releases, or repository writes**.

| Job | Purpose | Runtime |
|-----|---------|---------|
| `frontend` | `npm ci`, `npm test`, `npm run lint`, `npm run build`, and `dist/` bundle hygiene check | Node.js 22 |
| `backend-build-and-unit` | `backend/mvnw clean verify` (unit, DTO, service, and security slice tests — zero skipped tests) + Spring Boot JAR packaging | Temurin Java 21 |
| `mysql-integration-and-startup` | Isolated MySQL 8.0 container, Flyway `V1`–`V9`, Hibernate `ddl-auto=validate`, all 5 conditional integration tests (`RUN_MYSQL_INTEGRATION_TESTS=true`), and live JAR startup checks in both `dev` and `prod` profiles | MySQL 8.0 + Java 21 |
| `e2e-playwright` | Isolated MySQL 8.0 container, real local Tesseract OCR (`eng` + `tam`) with a generated bilingual scanned PDF fixture, one-time Super Admin bootstrap (then disabled), Vite same-origin proxy, and Playwright Chromium E2E tests | MySQL 8.0 + Java 21 + Node 22 + Tesseract |

---

## How to Run
1. Push your latest branch changes to GitHub.
2. Open your repository on GitHub and click the **Actions** tab.
3. Select **ExamThala Full-Stack Verification** in the left sidebar.
4. Click **Run workflow**, choose the target branch, and confirm.
5. Wait for all 4 jobs to complete. No step uses `continue-on-error` to mask failures.

---

## Reviewing Reports & Artifacts
Each job uploads **sanitized** reports only (no JWT secrets, passwords, `.env` files, or raw credentials):

- `frontend-verification-reports` — `npm-test.log`, `typecheck.log`, `build.log`, `bundle-hygiene.log`
- `backend-unit-surefire-reports` — Maven Surefire XML/text reports for all unit & security tests
- `mysql-integration-and-startup-reports` — Surefire reports for the 5 MySQL integration classes + `startup-checks.log`
- `playwright-e2e-reports` — Playwright JSON & HTML reports (`playwright-report/`)
- `examthala-backend-jar` — Packaged Spring Boot JAR (retained 7 days for verification jobs)

---

## Ephemeral Test Secrets & Safety
- Every sensitive CI value (`JWT_SECRET`, `TEST_BOOTSTRAP_PASSWORD`, `E2E_ADMIN_PASSWORD`) is generated randomly at runtime via `openssl`, masked with `::add-mask::`, and never written to logs or artifacts.
- Database credentials (`examthala_ci`) exist only inside the ephemeral GitHub Actions MySQL service container.
- In `e2e-playwright`, `BOOTSTRAP_SUPER_ADMIN_ENABLED=true` is used solely to seed one temporary Super Admin account and is immediately turned off (`false`) before starting the backend for E2E tests.
- Production search indexing (`SEO_PRODUCTION_INDEXING_ENABLED=false`) and Google AdSense (`ADSENSE_ENABLED=false`) remain strictly disabled throughout every job.
- Notice: `DB_SSL_MODE=DISABLED` is used in CI solely because the ephemeral local MySQL container inside the runner does not terminate TLS. Production deployments must keep `DB_SSL_MODE=REQUIRED` (the default in `application-prod.yml`).

---

## Troubleshooting Common Failures
- **Flyway / Hibernate validation failure**: Check `mysql-integration-and-startup-reports` for the exact migration version or column mismatch. Never disable `ddl-auto: validate` or edit previously applied migrations merely to hide errors.
- **Tesseract OCR check failure**: Confirm `tesseract-ocr`, `tesseract-ocr-eng`, and `tesseract-ocr-tam` installed cleanly and `tesseract --list-langs` lists both `eng` and `tam`.
- **Playwright selector or timeout failure**: Download `playwright-e2e-reports` and open `html/index.html` locally to inspect the failing spec, assertion message, and screenshot.
- **Maven wrapper permission denied**: All CI jobs run `chmod +x mvnw`. Locally, you can commit the executable bit via `git update-index --chmod=+x backend/mvnw`.
