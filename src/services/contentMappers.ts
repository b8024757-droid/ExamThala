// ============================================================================
// Explicit mappers between Spring Boot content DTOs and frontend domain models.
// Guards nullable/omitted arrays, normalizes BigDecimal numeric fields, and
// preserves UUIDs, ISO dates, Tamil strings, and editorial/recruitment status.
// Pure TypeScript module (Node 22 compatible for unit testing).
// ============================================================================

import type {
  Category,
  CurrentAffairsArticle,
  CutoffRecord,
  EditorialStatus,
  Examination,
  ExamPattern,
  Notification,
  PreparationRoadmap,
  PreparationStrategy,
  RecruitingBody,
  StudyResource,
  Syllabus,
} from '../types/models.ts';
import type {
  CategoryResponse,
  CurrentAffairsArticleResponse,
  CutoffRecordResponse,
  ExaminationResponse,
  ExamPatternResponse,
  NotificationResponse,
  PreparationRoadmapResponse,
  PreparationStrategyResponse,
  RecruitingBodyResponse,
  StudyResourceResponse,
  SyllabusResponse,
} from '../types/contentApi.ts';
import type { PagedResponse } from '../types/api.ts';

function toNullableString(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? value : null;
}

function toStringArray(value: readonly string[] | null | undefined): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)) : [];
}

function toFiniteNumber(value: number | string | null | undefined, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function mapCategory(dto: CategoryResponse): Category {
  return {
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    tamilName: toNullableString(dto.tamilName),
    description: dto.description ?? '',
    iconName: dto.iconName || 'BookOpen',
    displayOrder: toFiniteNumber(dto.displayOrder, 0),
    editorialStatus: dto.editorialStatus,
    updatedAt: dto.updatedAt,
  };
}

export function mapRecruitingBody(dto: RecruitingBodyResponse): RecruitingBody {
  return {
    id: dto.id,
    slug: dto.slug,
    acronym: dto.acronym,
    name: dto.name,
    tamilName: toNullableString(dto.tamilName),
    jurisdiction: dto.jurisdiction,
    stateName: toNullableString(dto.stateName),
    officialPortalUrl: dto.officialPortalUrl ?? '',
    editorialStatus: dto.editorialStatus,
    updatedAt: dto.updatedAt,
  };
}

export function mapExamination(dto: ExaminationResponse): Examination {
  return {
    id: dto.id,
    slug: dto.slug,
    title: dto.title,
    tamilTitle: toNullableString(dto.tamilTitle),
    shortCode: dto.shortCode,
    categoryId: dto.categoryId,
    recruitingBodyId: dto.recruitingBodyId,
    level: dto.level,
    summary: dto.summary ?? '',
    eligibilitySummary: dto.eligibilitySummary ?? '',
    ageLimitSummary: dto.ageLimitSummary ?? '',
    selectionStages: toStringArray(dto.selectionStages),
    recruitmentStatus: dto.recruitmentStatus,
    editorialStatus: dto.editorialStatus,
    applicationDeadline: toNullableString(dto.applicationDeadline),
    tentativeExamDate: toNullableString(dto.tentativeExamDate),
    officialWebsiteUrl: dto.officialWebsiteUrl ?? '',
    featured: Boolean(dto.featured),
    updatedAt: dto.updatedAt,
  };
}

export function mapNotification(dto: NotificationResponse): Notification {
  return {
    id: dto.id,
    slug: dto.slug,
    examinationId: dto.examinationId,
    categoryId: dto.categoryId,
    recruitingBodyId: dto.recruitingBodyId,
    title: dto.title,
    tamilTitle: toNullableString(dto.tamilTitle),
    summary: dto.summary ?? '',
    cycleYear: dto.cycleYear ?? '',
    publishedDate: dto.publishedDate ?? '',
    applicationStartDate: toNullableString(dto.applicationStartDate),
    applicationEndDate: toNullableString(dto.applicationEndDate),
    examDate: toNullableString(dto.examDate),
    vacancySummary: dto.vacancySummary ?? '',
    applicationFeeSummary: dto.applicationFeeSummary ?? '',
    importantLinks: Array.isArray(dto.importantLinks)
      ? dto.importantLinks.map((link) => ({
          label: link.label ?? '',
          url: link.url ?? '',
          note: link.note ?? '',
        }))
      : [],
    recruitmentStatus: dto.recruitmentStatus,
    editorialStatus: dto.editorialStatus,
    closingSoon: Boolean(dto.closingSoon),
    updatedAt: dto.updatedAt,
  };
}

export function mapSyllabus(dto: SyllabusResponse): Syllabus {
  return {
    id: dto.id,
    slug: dto.slug,
    examinationId: dto.examinationId,
    title: dto.title,
    stage: dto.stage,
    language: dto.language,
    overview: dto.overview ?? '',
    units: Array.isArray(dto.units)
      ? dto.units.map((unit, index) => ({
          id: unit.id || `${dto.id}-unit-${index + 1}`,
          unitNumber: unit.unitNumber ?? String(index + 1),
          title: unit.title ?? '',
          tamilTitle: toNullableString(unit.tamilTitle),
          topics: toStringArray(unit.topics),
          weightageHint: unit.weightageHint ?? '',
        }))
      : [],
    editorialStatus: dto.editorialStatus,
    updatedAt: dto.updatedAt,
  };
}

export function mapExamPattern(dto: ExamPatternResponse): ExamPattern {
  return {
    id: dto.id,
    examinationId: dto.examinationId,
    title: dto.title,
    stage: dto.stage,
    papers: Array.isArray(dto.papers)
      ? dto.papers.map((paper) => ({
          paperName: paper.paperName ?? '',
          subjects: paper.subjects ?? '',
          questionCount: toFiniteNumber(paper.questionCount, 0),
          maxMarks: toFiniteNumber(paper.maxMarks, 0),
          durationMinutes: toFiniteNumber(paper.durationMinutes, 0),
          negativeMarking: paper.negativeMarking ?? '',
        }))
      : [],
    qualifyingNotes: dto.qualifyingNotes ?? '',
    editorialStatus: dto.editorialStatus,
    updatedAt: dto.updatedAt,
  };
}

export function mapStudyResource(dto: StudyResourceResponse): StudyResource {
  return {
    id: dto.id,
    slug: dto.slug,
    examinationId: dto.examinationId,
    categoryId: dto.categoryId,
    title: dto.title,
    tamilTitle: toNullableString(dto.tamilTitle),
    resourceType: dto.resourceType,
    subject: dto.subject ?? '',
    language: dto.language,
    summary: dto.summary ?? '',
    highlights: toStringArray(dto.highlights),
    pageCount:
      dto.pageCount === null || dto.pageCount === undefined
        ? null
        : toFiniteNumber(dto.pageCount, 0),
    publishedDate: dto.publishedDate ?? '',
    editorialStatus: dto.editorialStatus,
    updatedAt: dto.updatedAt,
  };
}

export function mapRoadmap(dto: PreparationRoadmapResponse): PreparationRoadmap {
  return {
    id: dto.id,
    slug: dto.slug,
    examinationId: dto.examinationId,
    title: dto.title,
    totalDurationWeeks: toFiniteNumber(dto.totalDurationWeeks, 1),
    targetAudience: dto.targetAudience ?? '',
    summary: dto.summary ?? '',
    phases: Array.isArray(dto.phases)
      ? dto.phases.map((phase, index) => ({
          id: phase.id || `${dto.id}-phase-${index + 1}`,
          phaseNumber: toFiniteNumber(phase.phaseNumber, index + 1),
          title: phase.title ?? '',
          durationLabel: phase.durationLabel ?? '',
          objectives: toStringArray(phase.objectives),
          recommendedResources: toStringArray(phase.recommendedResources),
        }))
      : [],
    editorialStatus: dto.editorialStatus,
    updatedAt: dto.updatedAt,
  };
}

export function mapStrategy(dto: PreparationStrategyResponse): PreparationStrategy {
  return {
    id: dto.id,
    slug: dto.slug,
    examinationId: dto.examinationId,
    title: dto.title,
    focusArea: dto.focusArea ?? '',
    summary: dto.summary ?? '',
    tactics: toStringArray(dto.tactics),
    editorialStatus: dto.editorialStatus,
    updatedAt: dto.updatedAt,
  };
}

export function mapCutoff(dto: CutoffRecordResponse): CutoffRecord {
  return {
    id: dto.id,
    examinationId: dto.examinationId,
    cycleYear: dto.cycleYear ?? '',
    stage: dto.stage ?? '',
    categoryLabel: dto.categoryLabel ?? '',
    cutoffMarks: toFiniteNumber(dto.cutoffMarks, 0),
    maxMarks: toFiniteNumber(dto.maxMarks, 0),
    isIllustrative: Boolean(dto.isIllustrative),
    notes: dto.notes ?? '',
    editorialStatus: dto.editorialStatus,
    updatedAt: dto.updatedAt,
  };
}

export function mapCurrentAffairsArticle(dto: CurrentAffairsArticleResponse): CurrentAffairsArticle {
  return {
    id: dto.id,
    slug: dto.slug,
    title: dto.title,
    tamilTitle: toNullableString(dto.tamilTitle),
    topic: dto.topic,
    examRelevance: toStringArray(dto.examRelevance),
    publishedDate: dto.publishedDate ?? '',
    readTimeMinutes: toFiniteNumber(dto.readTimeMinutes, 1),
    summary: dto.summary ?? '',
    bodyParagraphs: toStringArray(dto.bodyParagraphs),
    tamilSummary: toNullableString(dto.tamilSummary),
    keyTakeaways: toStringArray(dto.keyTakeaways),
    editorialStatus: dto.editorialStatus,
    updatedAt: dto.updatedAt,
  };
}

export function mapPagedResponse<TDto, TModel>(
  paged: PagedResponse<TDto>,
  mapper: (item: TDto) => TModel
): PagedResponse<TModel> {
  const content = Array.isArray(paged?.content) ? paged.content.map(mapper) : [];
  return {
    content,
    page: toFiniteNumber(paged?.page, 0),
    size: toFiniteNumber(paged?.size, content.length),
    totalElements: toFiniteNumber(paged?.totalElements, content.length),
    totalPages: toFiniteNumber(paged?.totalPages, content.length > 0 ? 1 : 0),
  };
}

/**
 * Mirrors backend EditorialWorkflowService.ALLOWED_TRANSITIONS & permission rules
 * purely for UX button visibility. Backend always remains authoritative.
 */
const ALLOWED_TRANSITIONS: Record<EditorialStatus, readonly EditorialStatus[]> = {
  draft: ['pending_review', 'archived'],
  pending_review: ['approved', 'changes_requested', 'rejected', 'archived'],
  changes_requested: ['pending_review', 'draft', 'archived'],
  approved: ['published', 'changes_requested', 'archived'],
  published: ['archived', 'draft'],
  rejected: ['draft', 'pending_review', 'archived'],
  archived: ['draft'],
};

const APPROVAL_RESTRICTED_TARGETS = new Set<EditorialStatus>([
  'approved',
  'published',
  'changes_requested',
  'rejected',
]);

export function getAllowedEditorialTransitions(
  current: EditorialStatus,
  options: {
    canApproveOrPublish: boolean;
    canEdit: boolean;
  }
): EditorialStatus[] {
  const candidates = ALLOWED_TRANSITIONS[current] ?? [];
  return candidates.filter((target) => {
    if (APPROVAL_RESTRICTED_TARGETS.has(target)) {
      return options.canApproveOrPublish;
    }
    if (current === 'published') {
      return options.canApproveOrPublish;
    }
    return options.canEdit || options.canApproveOrPublish;
  });
}

/**
 * Defense-in-depth filter ensuring public cache/views only ever hold published items.
 */
export function filterPublishedOnly<T extends { editorialStatus: EditorialStatus }>(
  items: readonly T[]
): T[] {
  return items.filter((item) => item.editorialStatus === 'published');
}
