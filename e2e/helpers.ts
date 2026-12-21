import { APIRequestContext, expect } from '@playwright/test';

export interface AdminSession {
  accessToken: string;
  csrfToken: string;
  userId: string;
  email: string;
}

export function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Required E2E environment variable '${name}' is not set.`);
  }
  return value.trim();
}

export async function fetchCsrfToken(api: APIRequestContext): Promise<string> {
  const res = await api.get('/api/v1/auth/csrf');
  expect(res.status(), 'GET /api/v1/auth/csrf should succeed').toBe(200);
  const body = (await res.json()) as { token?: string };
  expect(body.token, 'CSRF token must be returned').toBeTruthy();
  return body.token!;
}

export async function loginAdmin(
  api: APIRequestContext,
  email: string,
  password: string,
): Promise<AdminSession> {
  const csrfToken = await fetchCsrfToken(api);
  const res = await api.post('/api/v1/auth/login', {
    data: { email, password },
  });
  expect(res.status(), 'POST /api/v1/auth/login should succeed for valid credentials').toBe(200);
  const body = (await res.json()) as {
    accessToken: string;
    user: { id: string; email: string };
  };
  expect(body.accessToken).toBeTruthy();
  return {
    accessToken: body.accessToken,
    csrfToken,
    userId: body.user.id,
    email: body.user.email,
  };
}

export function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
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
