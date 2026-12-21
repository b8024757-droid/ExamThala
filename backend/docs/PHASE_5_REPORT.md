# ExamThala Backend — Phase 5 Implementation Report

## Scope Completed
Phase 5 implements the complete **PDF Question Import, Text Extraction, Local OCR, Manual Verification, and Question Bank Promotion** workflow inside `backend/`, preserving all Phase 1–4 modules, `V1`–`V7` migrations, the existing React frontend, all 43 routes, and all 63 reference files untouched.

Phase 6 (SEO, advertisements, website settings, contact enquiries) and frontend integration have **not** been started.

---

## 1. Database Schema (`V8__pdf_imports_and_ocr.sql`)
- `pdf_import_jobs`: Metadata, SHA-256 checksum, opaque `storage_key` (never returned in API responses), `total_pages`, `processed_pages`, `ocr_attempted`, `ocr_available`, `copyright_acknowledged`, `status`, `cancel_requested`, `retry_count`, `last_heartbeat_at`, `file_purged_at`, audit timestamps.
- `pdf_import_job_ocr_pages`: Per-page OCR outcome (`completed | unavailable | failed | skipped`) and diagnostic note.
- `pdf_import_extracted_questions`: Draft bilingual stems, options link, `correct_option_id` (**always `NULL` on extraction**), `verification_status`, `duplicate_similarity_percent`, `duplicate_matched_question_id`, `extraction_warning`, `promoted_question_id`.
  - Enforces `CHECK (verification_status <> 'verified' OR correct_option_id IS NOT NULL)`.
  - Enforces `UNIQUE (promoted_question_id)` as a database-level idempotency guard against duplicate promotion into the Phase 4 Question Bank.
- `pdf_import_extracted_options`: Ordered bilingual answer options (`UQ(extracted_question_id, option_order)`).
- Engine/charset: `InnoDB`, `utf8mb4` / `utf8mb4_unicode_ci`, zero seed rows.

---

## 2. Architecture & Security Guarantees
- **Multipart Upload Validation (`PdfUploadValidator`)**: Sanitizes filenames (strips path separators, control chars, traversal sequences), enforces `.pdf` extension, MIME allowlist, size limit (default `25 MB`), `%PDF-` signature scan in first 1024 bytes, and real parsing via **Apache PDFBox `3.0.8`** (`Loader.loadPDF(bytes)`). Rejects encrypted, password-protected, corrupted, zero-page, and over-limit PDFs (`PDF_MAX_PAGES`, default `100`). Computes SHA-256 checksum.
- **Storage Abstraction (`PdfStorageService` / `LocalFilesystemPdfStorageService`)**: Persists files under opaque `yyyy/MM/<jobId>.pdf` keys outside any public static path. Enforces canonical path containment, rejects symlinks, and **fails closed in `prod`** if `PDF_STORAGE_BASE_DIR` is not explicitly configured. Future cloud storage (S3/GCS/Azure) can be added by implementing `PdfStorageService`.
- **No Shell Execution OCR (`TesseractOcrProvider`)**: Optional local, non-cloud **Tesseract OCR** (`eng+tam`). Invoked exclusively via direct `ProcessBuilder(List<String>)` argument array with an allowlist (`eng`, `tam`, `eng+tam`, `tam+eng`), grayscale DPI rendering (`PDFRenderer`), 2 MB stdout cap, per-page timeout + `destroyForcibly()`, and temporary PNG cleanup in `finally`. If Tesseract or language traineddata is missing, the backend records `ocr_status = 'unavailable'` and reports an honest error message instead of fabricating questions or OCR text.
- **Bilingual Parser (`PdfQuestionTextParser`)**: Extracts English and Tamil Unicode (`\u0B80-\u0BFF`) question blocks (`1.`, `Q1.`, `Question 1:`, `கேள்வி 1:`) and options (`(A)`, `A.`, `A)`, `[A]`, `(அ)`–`(ஊ)`), supports multi-line stems/options across pages, flags `<2` options as `extraction_error`, flags OCR pages as `needs_review`, and **never** guesses or populates `correctOptionId`.
- **Unicode-Safe Duplicate Detection (`QuestionDuplicateDetector`)**: Uses `\p{L}\p{M}\p{N}` normalization (preserving Tamil vowel signs) and Jaccard token similarity across stems + options, flagging matches at `>= 50%`.
- **Bounded Async Worker & Recovery (`PdfAsyncConfig`, `PdfExtractionWorker`, `PdfJobRecoveryScheduler`)**: Bounded `ThreadPoolTaskExecutor` (`pdfExtractionExecutor`), per-page DB progress & heartbeat persistence, cooperative cancellation check per page, job timeout enforcement, startup/scheduled recovery of stale interrupted jobs to `failed` (safe to retry), and scheduled retention cleanup of expired source PDFs (`PDF_RETENTION_DAYS`, default `30`).
- **Authorized API (`AdminPdfImportController`)**: All endpoints under `/api/v1/admin/pdf-imports` require `@PreAuthorize("hasAuthority('question_bank:verify')")`:
  - `GET /ocr-status`
  - `POST` (multipart upload → `202 Accepted`)
  - `GET` (search/filter/sort/paginate)
  - `GET /{jobId}`
  - `GET /{jobId}/progress`
  - `GET /{jobId}/extracted`
  - `GET /{jobId}/file` (authorized stream, `attachment`, sanitized filename, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`)
  - `POST /{jobId}/cancel`
  - `POST /{jobId}/retry` (`202 Accepted`)
  - `PATCH /{jobId}/extracted/{extractedId}`
  - `POST /{jobId}/finalize` (transactional, idempotent promotion with `source='pdf_import'` and `pdfImportJobId`)
- **Non-Exposure**: `storageKey` and server filesystem paths are never included in `PdfImportJobResponse` or `PdfImportJobProgressResponse`.

---

## 3. Configuration Environment Variables
All configurable via `backend/.env` / environment variables (documented in `backend/.env.example`):

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PDF_MAX_SIZE_MB` | `25` | Max uploaded PDF size (also matched by Spring multipart limit) |
| `PDF_STORAGE_BASE_DIR` | temp dir in `dev`; **required in `prod`** | Persistent directory outside webroot |
| `PDF_MAX_PAGES` | `100` | Maximum allowed pages per upload |
| `PDF_RETENTION_DAYS` | `30` | Days to retain terminal job PDFs before cleanup |
| `PDF_WORKER_POOL_SIZE` | `2` | Max concurrent extraction worker threads |
| `PDF_WORKER_QUEUE_CAPACITY` | `20` | Bounded queue capacity before returning retryable failure |
| `PDF_JOB_TIMEOUT_SECONDS` | `300` | Per-job cooperative wall-clock timeout |
| `PDF_OCR_ENABLED` | `true` | Enable/disable local Tesseract OCR invocation |
| `PDF_OCR_EXECUTABLE` | `tesseract` | Path or executable name for Tesseract binary |
| `PDF_OCR_DPI` | `200` | Render DPI for scanned pages (`100`–`400`) |
| `PDF_OCR_PAGE_TIMEOUT_SECONDS` | `30` | Timeout per OCR page before forcible process termination |
| `PDF_OCR_MAX_PAGES` | `25` | Maximum scanned pages OCR'd per job |
| `PDF_OCR_LANGUAGES` | `eng+tam` | Default Tesseract language pack (`eng`, `tam`, `eng+tam`, `tam+eng`) |
| `PDF_OCR_MIN_DIGITAL_TEXT_CHARS` | `40` | Threshold below which a page triggers OCR fallback |
| `PDF_STALE_RECOVERY_MINUTES` | `10` | Heartbeat age before interrupted jobs transition to `failed` |

---

## 4. Installing Local Tesseract OCR (English + Tamil)

### Windows
1. Download the Tesseract 5.x installer from the UB-Mannheim release page (`tesseract-ocr-w64-setup-*.exe`).
2. During installation, under **Additional language data (download)**, check **Tamil (`tam`)** (English `eng` is included by default).
3. Add `C:\Program Files\Tesseract-OCR` to the system `PATH`, OR set `PDF_OCR_EXECUTABLE=C:\Program Files\Tesseract-OCR\tesseract.exe`.
4. Verify in Command Prompt / PowerShell:
   ```powershell
   tesseract --version
   tesseract --list-langs
   ```
   Confirm both `eng` and `tam` appear in the list.

### Linux (Ubuntu / Debian)
```bash
sudo apt-get update
sudo apt-get install -y tesseract-ocr tesseract-ocr-eng tesseract-ocr-tam
tesseract --version
tesseract --list-langs
```

If Tesseract is not installed, digital (text-based) PDF extraction continues to work normally, and scanned pages report `ocr_status = 'unavailable'` cleanly.

---

## 5. Automated Tests Added
- `src/test/java/com/examthala/service/pdf/PdfUploadValidatorTest.java`
- `src/test/java/com/examthala/service/pdf/LocalFilesystemPdfStorageServiceTest.java`
- `src/test/java/com/examthala/service/pdf/PdfQuestionTextParserTest.java`
- `src/test/java/com/examthala/service/pdf/QuestionDuplicateDetectorTest.java`
- `src/test/java/com/examthala/service/pdf/PdfExtractionWorkerTest.java`
- `src/test/java/com/examthala/service/PdfImportJobServiceTest.java`
- `src/test/java/com/examthala/controller/Phase5SecurityWebMvcTest.java`
- `src/test/java/com/examthala/MySqlPhase5IntegrationTest.java` (conditional on `RUN_MYSQL_INTEGRATION_TESTS=true`)

---

## 6. Known Limitations
- Complex multi-column layouts, embedded mathematical equations, and diagram-heavy or table-based PDFs may require manual text/option edits during verification (images/diagrams are not auto-cropped).
- OCR accuracy for scanned Tamil papers depends heavily on scan resolution (`>= 200 DPI` recommended) and font clarity; OCR-derived questions are always flagged `needs_review` for human confirmation.
- `LocalFilesystemPdfStorageService` is designed for single-node persistent storage; multi-node deployments should swap in an object-storage implementation of `PdfStorageService`.
- **Container Verification Status**: `java`, `mvn`, `mysql`, and `tesseract` are **not installed** in this workspace container. Runtime compilation, Flyway `V1`–`V8` execution, MySQL connectivity, Tesseract OCR execution, and JUnit/Spring Boot tests were **not** executed here and must be run locally:
  ```bash
  cd backend
  ./mvnw test
  RUN_MYSQL_INTEGRATION_TESTS=true ./mvnw test -Dtest=MySqlPhase5IntegrationTest
  ```
