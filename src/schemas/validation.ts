import { z } from 'zod';

export const editorialStatusSchema = z.enum([
  'draft',
  'pending_review',
  'changes_requested',
  'approved',
  'published',
  'rejected',
  'archived',
]);

export const recruitmentStatusSchema = z.enum([
  'upcoming',
  'active',
  'closed',
  'completed',
  'cancelled',
]);

export const contactFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name (at least 2 characters).'),
  email: z.string().trim().email('Please enter a valid email address.'),
  topic: z.enum([
    'Exam Information Correction',
    'Mock Test Feedback',
    'Syllabus or Resource Request',
    'General Enquiry',
  ]),
  message: z
    .string()
    .trim()
    .min(15, 'Please provide at least 15 characters describing your enquiry.')
    .max(1500, 'Message cannot exceed 1500 characters.'),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid staff email address.').max(190),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const acceptInvitationSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(20, 'Invitation token must be at least 20 characters.')
      .max(128, 'Invitation token format is invalid.'),
    password: z
      .string()
      .min(12, 'Password must be at least 12 characters.')
      .max(128, 'Password must not exceed 128 characters.')
      .regex(/[A-Z]/, 'Password must include an uppercase letter.')
      .regex(/[a-z]/, 'Password must include a lowercase letter.')
      .regex(/[0-9]/, 'Password must include a number.')
      .regex(/[^\w\s]|_/, 'Password must include a special character.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const examinationFormSchema = z.object({
  title: z.string().trim().min(3, 'Examination title is required.'),
  tamilTitle: z.string().trim().optional().nullable(),
  slug: z
    .string()
    .trim()
    .min(3, 'Slug is required.')
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens.'),
  shortCode: z.string().trim().min(2, 'Short code is required.'),
  categoryId: z.string().min(1, 'Select a category.'),
  recruitingBodyId: z.string().min(1, 'Select a recruiting body.'),
  summary: z.string().trim().min(10, 'Provide a brief examination summary.'),
  eligibilitySummary: z.string().trim().min(5, 'Eligibility summary is required.'),
  ageLimitSummary: z.string().trim().min(3, 'Age limit summary is required.'),
  recruitmentStatus: recruitmentStatusSchema,
  editorialStatus: editorialStatusSchema,
  applicationDeadline: z.string().optional().nullable(),
  tentativeExamDate: z.string().optional().nullable(),
});

export const notificationFormSchema = z.object({
  title: z.string().trim().min(4, 'Notification title is required.'),
  slug: z
    .string()
    .trim()
    .min(3)
    .regex(/^[a-z0-9-]+$/, 'Invalid slug format.'),
  examinationId: z.string().min(1, 'Select an examination.'),
  summary: z.string().trim().min(10, 'Summary is required.'),
  vacancySummary: z.string().trim().min(3, 'Vacancy summary is required.'),
  applicationEndDate: z.string().optional().nullable(),
  examDate: z.string().optional().nullable(),
  recruitmentStatus: recruitmentStatusSchema,
  editorialStatus: editorialStatusSchema,
});

export const manualQuestionSchema = z.object({
  textEn: z.string().trim().min(8, 'Question text in English must be at least 8 characters.'),
  textTa: z.string().trim().optional().nullable(),
  subject: z.string().trim().min(2, 'Subject is required.'),
  topic: z.string().trim().min(2, 'Topic is required.'),
  difficulty: z.enum(['easy', 'moderate', 'hard']),
  language: z.enum(['en', 'ta', 'bilingual']),
  marks: z.number().positive('Marks must be greater than 0.'),
  negativeMarks: z.number().min(0, 'Negative marks cannot be negative.'),
  options: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        textEn: z.string().trim().min(1, 'All answer options must have text.'),
        textTa: z.string().optional().nullable(),
      })
    )
    .min(2, 'Provide at least 2 answer options.'),
  correctOptionId: z.string().min(1, 'Correct answer selection is mandatory before saving as verified.'),
  explanationEn: z.string().trim().optional().nullable(),
});

export const mockTestConfigSchema = z.object({
  title: z.string().trim().min(4, 'Mock test title is required.'),
  slug: z
    .string()
    .trim()
    .min(3, 'URL slug is required.')
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens.'),
  examinationId: z.string().min(1, 'Select an examination.'),
  subject: z.string().trim().min(2, 'Subject is required.'),
  topic: z.string().trim().min(2, 'Topic is required.'),
  difficulty: z.enum(['easy', 'moderate', 'hard']),
  language: z.enum(['en', 'ta', 'bilingual']),
  testType: z.enum([
    'full_length',
    'subject_wise',
    'topic_wise',
    'previous_year',
    'daily_practice',
    'current_affairs_quiz',
    'weekly_test',
  ]),
  durationMinutes: z.number().min(1, 'Duration must be at least 1 minute in timed mode.'),
  marksPerCorrect: z.number().positive('Marks per correct answer must be greater than 0.'),
  negativeMarkPerWrong: z.number().min(0, 'Negative mark cannot be negative.'),
  timedModeSupported: z.boolean(),
  untimedModeSupported: z.boolean(),
});

export const questionIssueReportSchema = z.object({
  issueCategory: z.enum([
    'Incorrect question',
    'Incorrect answer key',
    'Missing or incorrect options',
    'Translation error',
    'Missing image or diagram',
    'Other issue',
  ]),
  details: z.string().trim().max(500, 'Details cannot exceed 500 characters.').optional(),
});

export const seoFormSchema = z.object({
  metaTitle: z.string().trim().min(10, 'Meta title should be at least 10 characters.').max(90),
  metaDescription: z.string().trim().min(30, 'Meta description should be at least 30 characters.').max(200),
  canonicalPath: z.string().trim().startsWith('/', 'Canonical path must start with /'),
  allowIndexing: z.boolean(),
});
