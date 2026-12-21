import { APIRequestContext, APIResponse, expect } from '@playwright/test';

export interface AdminSession {
  accessToken: string;
  csrfToken: string;
  userId: string;
  email: string;
}

export type EditorialStatus =
  | 'draft'
  | 'pending_review'
  | 'changes_requested'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'archived';

export function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Required E2E environment variable '${name}' is not set.`);
  }
  return value.trim();
}

/**
 * Extracts only non-sensitive error metadata from a JSON API error response.
 * Never logs request headers, cookies, credentials, access tokens, or raw body dumps.
 */
async function formatSanitizedErrorDetails(res: APIResponse): Promise<string> {
  const headerCorrelationId =
    res.headers()['x-correlation-id'] || res.headers()['x-request-id'] || undefined;
  let details: Record<string, unknown> = {};
  try {
    const contentType = res.headers()['content-type'] || '';
    if (contentType.includes('application/json')) {
      const parsed = (await res.json()) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        for (const key of ['status', 'errorCode', 'code', 'error', 'message', 'correlationId', 'path']) {
          if (parsed[key] !== undefined && parsed[key] !== null) {
            details[key] = parsed[key];
          }
        }
        if (Array.isArray(parsed.fieldErrors)) {
          details.fieldErrors = parsed.fieldErrors.slice(0, 10).map((item) => {
            if (item && typeof item === 'object') {
              const entry = item as Record<string, unknown>;
              return { field: entry.field, message: entry.message };
            }
            return String(item);
          });
        }
      }
    }
  } catch {
    details = {};
  }
  if (!details.correlationId && headerCorrelationId) {
    details.correlationId = headerCorrelationId;
  }
  return Object.keys(details).length > 0 ? JSON.stringify(details) : '(no sanitized JSON error details)';
}

export async function expectApiStatus(
  res: APIResponse,
  expected: number | number[],
  method: string,
  endpoint: string,
): Promise<void> {
  const actual = res.status();
  const allowed = Array.isArray(expected) ? expected : [expected];
  if (!allowed.includes(actual)) {
    const details = await formatSanitizedErrorDetails(res);
    throw new Error(
      `${method.toUpperCase()} ${endpoint} returned HTTP ${actual} (expected ${allowed.join(' or ')}): ${details}`,
    );
  }
}

export async function readJsonWithStatus<T>(
  res: APIResponse,
  expected: number | number[],
  method: string,
  endpoint: string,
): Promise<T> {
  await expectApiStatus(res, expected, method, endpoint);
  return (await res.json()) as T;
}

export function assertNonEmptyString(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Expected non-empty string for '${label}', received ${typeof value}.`);
  }
  return value.trim();
}

export function assertBuffer(value: unknown, label: string): Buffer {
  if (Buffer.isBuffer(value)) {
    if (value.length === 0) {
      throw new Error(`Expected non-empty Buffer for '${label}'.`);
    }
    return value;
  }
  if (value instanceof Uint8Array) {
    const buf = Buffer.from(value);
    if (buf.length === 0) {
      throw new Error(`Expected non-empty Buffer for '${label}'.`);
    }
    return buf;
  }
  throw new Error(`Expected Buffer for '${label}', received ${typeof value}.`);
}

export async function fetchCsrfToken(api: APIRequestContext): Promise<string> {
  const endpoint = '/api/v1/auth/csrf';
  const res = await api.get(endpoint);
  const body = await readJsonWithStatus<{ token?: string }>(res, 200, 'GET', endpoint);
  return assertNonEmptyString(body.token, 'CSRF token');
}

export async function loginAdmin(
  api: APIRequestContext,
  email: string,
  password: string,
): Promise<AdminSession> {
  const csrfToken = await fetchCsrfToken(api);
  const endpoint = '/api/v1/auth/login';
  const res = await api.post(endpoint, {
    data: { email, password },
  });
  const body = await readJsonWithStatus<{
    accessToken?: string;
    user?: { id?: string; email?: string };
  }>(res, 200, 'POST', endpoint);
  return {
    accessToken: assertNonEmptyString(body.accessToken, 'login accessToken'),
    csrfToken,
    userId: assertNonEmptyString(body.user?.id, 'login user.id'),
    email: assertNonEmptyString(body.user?.email, 'login user.email'),
  };
}

export function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

export async function transitionEditorialStatus(
  api: APIRequestContext,
  headers: Record<string, string>,
  resourcePath: string,
  id: string,
  nextStatus: EditorialStatus,
  comment: string,
): Promise<{ id: string; editorialStatus: string }> {
  const safeId = assertNonEmptyString(id, `${resourcePath}.id`);
  const endpoint = `/api/v1/admin/${resourcePath}/${safeId}/editorial-status`;
  const res = await api.patch(endpoint, {
    headers,
    data: { nextStatus, comment },
  });
  const body = await readJsonWithStatus<{ id: string; editorialStatus: string }>(
    res,
    200,
    'PATCH',
    endpoint,
  );
  expect(body.editorialStatus, `${endpoint} should transition to ${nextStatus}`).toBe(nextStatus);
  return body;
}

/**
 * Transitions a newly created draft entity through the full EditorialWorkflowService
 * lifecycle: draft -> pending_review -> approved -> published.
 */
export async function publishThroughWorkflow(
  api: APIRequestContext,
  headers: Record<string, string>,
  resourcePath: string,
  id: string,
  label: string,
): Promise<void> {
  const safeId = assertNonEmptyString(id, `${label}.id`);
  await transitionEditorialStatus(
    api,
    headers,
    resourcePath,
    safeId,
    'pending_review',
    `CI submit ${label} for editorial review`,
  );
  await transitionEditorialStatus(
    api,
    headers,
    resourcePath,
    safeId,
    'approved',
    `CI approve ${label} after review`,
  );
  await transitionEditorialStatus(
    api,
    headers,
    resourcePath,
    safeId,
    'published',
    `CI publish approved ${label}`,
  );
}

/**
 * Generates a minimal valid single-page PDF containing deterministic English text
 * using PDF Type1 Helvetica so PDFBox digital extraction works cleanly without
 * any external dependencies or confidential content.
 */
export function buildMinimalDigitalPdf(lines: string[]): Buffer {
  const escapedLines = lines.map((line) =>
    line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'),
  );
  const streamCommands = [
    'BT',
    '/F1 11 Tf',
    '48 760 Td',
    '16 TL',
    ...escapedLines.map((line, i) => (i === 0 ? `(${line}) Tj` : `T* (${line}) Tj`)),
    'ET',
  ].join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamCommands, 'utf8')} >>\nstream\n${streamCommands}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

export function uniqueSuffix(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
