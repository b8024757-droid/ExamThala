# ExamThala Backend — Phase 3 Implementation Report

**Phase**: Phase 3 — Complete Content Management and Public Data APIs  
**Stack**: Java 21 LTS, Spring Boot `4.2.1`, Spring Security `7`, Hibernate `7`, Flyway, MySQL `8.0+`, JJWT `0.13.0`, Springdoc OpenAPI `3.3.0`, Jackson `3`.  
**Boundary**: Stops strictly after Phase 3. Question Bank / PDFBox extraction (Phase 4), Mock Tests / Attempts / Scoring (Phase 5), and SEO / Ads / Website Settings / Contact Enquiries (Phase 6) are not implemented yet.

---

## 1. Summary of Completed Modules (12 / 12)

1. **Examination Categories** — Admin CRUD, search/filter/sort/pagination, editorial status transitions, safe delete (`409 Conflict` if referenced by exams, notifications, or study resources).
2. **Recruiting Bodies** — Admin CRUD, jurisdiction filtering (`central` | `state`), editorial transitions, safe delete (`409 Conflict` if referenced).
3. **Examinations** — Admin CRUD, ordered `selectionStages`, `POST /{id}/duplicate` (creates unfeatured `draft` copy with unique slug), archival (`DELETE`), editorial transitions with parent-published checks.
4. **Notifications** — Admin CRUD, ordered `importantLinks` (with `@SafeHttpUrl`), `applicationEndDate >= applicationStartDate` validation, archival, `notifications:draft` vs `notifications:publish` gating.
5. **Syllabus** — Admin CRUD, ordered units and topics replacement (`clear()` + `flush()` to satisfy MySQL unique order constraints), archival, editorial transitions.
6. **Examination Patterns** — Admin CRUD, ordered paper breakdown replacement, archival, editorial transitions.
7. **Study Resources** — Admin CRUD, ordered highlights replacement, resource-type & language validation, archival, editorial transitions.
8. **Preparation Roadmaps** — Admin CRUD, ordered phases, objectives, and recommended resources replacement, archival, editorial transitions.
9. **Preparation Strategies** — Admin CRUD, ordered tactics replacement, archival, editorial transitions.
10. **Cutoff Records** — Admin CRUD, `cutoffMarks <= maxMarks` validation, `isIllustrative` flag preserved verbatim, hard `DELETE` matching frontend `deleteCutoff` (published cutoffs require `approvals:manage`).
11. **Current Affairs Articles** — Bilingual admin CRUD, ordered `examRelevance`, `bodyParagraphs`, and `keyTakeaways`, topic filtering, archival, editorial transitions.
12. **Content Review & Approval** — Unified approval queue (`GET /api/v1/admin/approvals/queue`), full & per-entity review history, validated `PATCH /api/v1/admin/approvals/{entityType}/{id}` dispatcher, immutable `editorial_reviews` and append-only `audit_logs`.

Additionally implemented:
- **Public Portal Read-Only APIs (`GET /api/v1/public/**`)** — homepage aggregation, categories, recruiting bodies, examinations & slug detail, notifications & slug detail, exam calendar, syllabi & slug detail, exam patterns, study resources & slug detail, roadmaps & slug detail, strategies & slug detail, cutoffs, current affairs & slug detail, and global search.
- **Database-Backed Dashboard Summary (`GET /api/v1/admin/dashboard/summary`)** — real DB counts and `moduleInventory` strictly for implemented Phase 3 modules (zero mock-test or question-bank numbers). `approvalHighlights` and `recentActivities` are filtered out unless the caller holds `approvals:manage` / `audit_logs:read`.

---

## 2. Database Migrations (Zero Fabricated Seed Data)

- `V1__initial_core_schema.sql` — *Unchanged*
- `V2__seed_rbac_metadata.sql` — *Unchanged*
- `V3__auth_invitations_and_security_events.sql` — *Unchanged*
- `V4__syllabus_and_exam_patterns.sql` — **New**: `syllabi`, `syllabus_units`, `syllabus_unit_topics`, `exam_patterns`, `exam_pattern_papers`.
- `V5__learning_content_current_affairs_and_reviews.sql` — **New**: `study_resources`, `study_resource_highlights`, `preparation_roadmaps`, `roadmap_phases`, `roadmap_phase_objectives`, `roadmap_phase_resources`, `preparation_strategies`, `strategy_tactics`, `cutoff_records`, `current_affairs_articles`, `current_affairs_exam_relevance`, `current_affairs_paragraphs`, `current_affairs_takeaways`, `editorial_reviews`, `audit_logs`.

All new tables use `InnoDB`, `utf8mb4` (full Tamil Unicode support), `CHAR(36)` UUID keys, `DATETIME(3)` UTC timestamps, explicit foreign keys, unique slug/ordering constraints, and SQL `CHECK` constraints mirroring backend validation.

---

## 3. Security & Editorial Integrity Review

- **Public vs. Admin Isolation**: `SecurityConfig.java` adds `GET /api/v1/public/**` as the only new unauthenticated route group. Every `/api/v1/admin/**` route remains JWT-authenticated and guarded by `@PreAuthorize`.
- **RBAC Reuse**: Uses existing `V2` permissions exclusively (`exams:write`, `notifications:draft`, `notifications:publish`, `study_resources:write`, `current_affairs:write`, `approvals:manage`, `audit_logs:read`). `MOCK_TEST_REVIEWER` cannot read or mutate Phase 3 editorial content, approvals, audit logs, or the Phase 3 dashboard summary.
- **Workflow Bypass Prevention**: `EditorialWorkflowService` enforces the 7-state transition graph on both `PATCH` transitions and ordinary `POST`/`PUT` requests. Editors cannot create records as `published`/`approved`, approve/publish content, or unpublish/archive live records without `approvals:manage` (or `notifications:publish` for notifications).
- **Published-Only + Parent-Chain Visibility**: Public list queries (`JpaSpecificationExecutor` joins), slug queries (`findPublicBySlug`), calendar entries, homepage aggregation, and global search all enforce `editorial_status = 'published'` on the record **and** every required parent (`Category`, `RecruitingBody`, `Examination`).
- **Input & Query Safety**: `@SafeHttpUrl` restricts URLs to `http`/`https` with non-blank hosts (rejects `javascript:`, `data:`, `ftp:`). LIKE patterns escape `\`, `%`, and `_`. Sort fields use explicit allowlists.
- **Audit Integrity**: `AuditLogService` and `EditorialWorkflowService.recordReview` always derive actor identity from the verified Spring Security principal.
- **Phase 2 Regression Check**: Refresh cookie CSRF enforcement (`POST /api/v1/auth/refresh` and `/logout`), JWT validation filter, headers, CORS, and `anyRequest().authenticated()` remain unchanged and are re-verified in `Phase3SecurityWebMvcTest`.

---

## 4. Known Scope Differences & Limitations

- `PublicSearchResponse` returns `examinations`, `notifications`, `studyResources`, `currentAffairs`, and `syllabi`. `mockTests` will be added in Phase 5.
- `DashboardSummaryResponse` reports counts strictly for the 11 implemented Phase 3 content tables. Mock-test and question-bank metrics are deferred to Phases 4–5.
- `ApprovalAndDashboardService.listApprovalQueue` aggregates pending items across modules in memory because Phase 3 stores each domain module in its own normalized table. If total pending queue volume grows very large in production, add a dedicated materialized/indexed workflow queue table in a later migration.
- Hard deletion is intentionally enabled only for unreferenced taxonomy records (`categories`, `recruiting_bodies` — `409` if referenced) and `cutoff_records` (matching frontend `deleteCutoff`; published cutoffs require `approvals:manage`). All other content modules archive safely.

---

## 5. Verification Status (Honest Environment Disclosure)

`java`, `mvn`, and `mysql` are **not installed** in this container environment. Therefore:
- Java compilation (`./mvnw compile` / `./mvnw package`) was **NOT executed**.
- Flyway migrations (`V1`–`V5`) against MySQL were **NOT executed**.
- Automated JUnit / `@WebMvcTest` / MySQL integration tests were **NOT executed**.

Static checks executed in this environment are reported in the turn summary (file structure, XML validity, lexer-based Java brace/paren balance, package declarations, zero fabricated seed rows in `V4`/`V5`, untouched `V1`–`V3`, untouched frontend & 63 reference files, secret scan).

---

## 6. Local JDK 21 + MySQL Verification Checklist

Run these steps locally inside `backend/`:

1. Start MySQL `8.0+` with a `utf8mb4` database and set environment variables from `backend/.env.example`.
2. Run unit & WebMvc slice tests (no MySQL required):
   - Windows: `.\mvnw.cmd test`
   - Linux/macOS: `./mvnw test`
3. Verify Flyway `V1`–`V5` + Hibernate `ddl-auto: validate` startup:
   - `./mvnw spring-boot:run -Dspring-boot.run.profiles=dev`
4. Run conditional MySQL integration tests:
   - `RUN_MYSQL_INTEGRATION_TESTS=true TEST_BOOTSTRAP_PASSWORD='<strong-password>' ./mvnw test -Dtest="MySqlAuthIntegrationTest,MySqlPhase3IntegrationTest"`
5. Open Swagger UI (dev profile only): `http://localhost:8080/swagger-ui.html`.
6. Manually smoke-test:
   - Create Category -> Recruiting Body -> Examination (`draft`), confirm `GET /api/v1/public/examinations/{slug}` returns `404`.
   - Submit Examination -> attempt direct `publish` while Category is `draft` -> verify `409 Conflict`.
   - Publish Category, Recruiting Body, then Examination -> verify Tamil title appears on `GET /api/v1/public/examinations/{slug}` and `GET /api/v1/public/search`.
   - Archive/unpublish Category -> confirm Examination disappears immediately from public list, slug, and search endpoints.
   - Verify `MOCK_TEST_REVIEWER` receives `403 Forbidden` on `/api/v1/admin/examinations`, `/api/v1/admin/approvals/queue`, `/api/v1/admin/audit-logs`, and `/api/v1/admin/dashboard/summary`.
