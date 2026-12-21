package com.examthala.service;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.dto.content.ExamPatternPaperDto;
import com.examthala.dto.content.ExamPatternRequest;
import com.examthala.dto.content.ExamPatternResponse;
import com.examthala.dto.content.ImportantLinkDto;
import com.examthala.dto.content.NotificationRequest;
import com.examthala.dto.content.NotificationResponse;
import com.examthala.dto.content.StudyResourceRequest;
import com.examthala.dto.content.StudyResourceResponse;
import com.examthala.dto.content.SyllabusRequest;
import com.examthala.dto.content.SyllabusResponse;
import com.examthala.dto.content.SyllabusUnitDto;
import com.examthala.entity.Category;
import com.examthala.entity.EditorialStatus;
import com.examthala.entity.ExamPattern;
import com.examthala.entity.ExamPatternPaper;
import com.examthala.entity.Examination;
import com.examthala.entity.Notification;
import com.examthala.entity.NotificationImportantLink;
import com.examthala.entity.RecruitingBody;
import com.examthala.entity.RecruitmentStatus;
import com.examthala.entity.StudyResource;
import com.examthala.entity.StudyResourceHighlight;
import com.examthala.entity.Syllabus;
import com.examthala.entity.SyllabusUnit;
import com.examthala.entity.SyllabusUnitTopic;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ConflictException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.mapper.ContentMapper;
import com.examthala.repository.ExamPatternRepository;
import com.examthala.repository.NotificationRepository;
import com.examthala.repository.StudyResourceRepository;
import com.examthala.repository.SyllabusRepository;
import com.examthala.security.AuthenticatedUser;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Admin CRUD, safe archive, filtering, and editorial transitions for:
 * Notifications, Syllabi, Exam Patterns, and Study Resources.
 */
@Service
public class NotificationAndLearningService {

    private static final Set<String> VALID_EDITORIAL = Set.of(
            "draft", "pending_review", "changes_requested", "approved", "published", "rejected", "archived"
    );
    private static final Set<String> VALID_RECRUITMENT = Set.of(
            "upcoming", "active", "closed", "completed", "cancelled"
    );
    private static final Set<String> VALID_LANGUAGES = Set.of("en", "ta", "bilingual");
    private static final Set<String> VALID_RESOURCE_TYPES = Set.of(
            "syllabus_guide", "textbook_notes", "pyq_archive", "formula_sheet", "bilingual_glossary"
    );

    private static final Map<String, String> NOTIFICATION_SORTS = Map.of(
            "publishedDate", "publishedDate",
            "applicationEndDate", "applicationEndDate",
            "examDate", "examDate",
            "title", "title",
            "updatedAt", "updatedAt",
            "editorialStatus", "editorialStatus"
    );
    private static final Map<String, String> SYLLABUS_SORTS = Map.of(
            "title", "title",
            "stage", "stage",
            "updatedAt", "updatedAt",
            "editorialStatus", "editorialStatus"
    );
    private static final Map<String, String> PATTERN_SORTS = Map.of(
            "title", "title",
            "stage", "stage",
            "updatedAt", "updatedAt",
            "editorialStatus", "editorialStatus"
    );
    private static final Map<String, String> RESOURCE_SORTS = Map.of(
            "title", "title",
            "publishedDate", "publishedDate",
            "resourceType", "resourceType",
            "updatedAt", "updatedAt",
            "editorialStatus", "editorialStatus"
    );

    private final NotificationRepository notificationRepository;
    private final SyllabusRepository syllabusRepository;
    private final ExamPatternRepository examPatternRepository;
    private final StudyResourceRepository studyResourceRepository;
    private final TaxonomyAndExamService taxonomyAndExamService;
    private final EditorialWorkflowService workflowService;
    private final AuditLogService auditLogService;
    private final ContentMapper mapper;
    private final ContentQueryHelper queryHelper;

    public NotificationAndLearningService(
            NotificationRepository notificationRepository,
            SyllabusRepository syllabusRepository,
            ExamPatternRepository examPatternRepository,
            StudyResourceRepository studyResourceRepository,
            TaxonomyAndExamService taxonomyAndExamService,
            EditorialWorkflowService workflowService,
            AuditLogService auditLogService,
            ContentMapper mapper,
            ContentQueryHelper queryHelper
    ) {
        this.notificationRepository = notificationRepository;
        this.syllabusRepository = syllabusRepository;
        this.examPatternRepository = examPatternRepository;
        this.studyResourceRepository = studyResourceRepository;
        this.taxonomyAndExamService = taxonomyAndExamService;
        this.workflowService = workflowService;
        this.auditLogService = auditLogService;
        this.mapper = mapper;
        this.queryHelper = queryHelper;
    }

    // ---------- Notifications ----------

    @Transactional(readOnly = true)
    public PagedResponse<NotificationResponse> listNotifications(
            String q,
            String examinationId,
            String categoryId,
            String recruitmentStatus,
            String editorialStatus,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normalizedQuery = queryHelper.normalizeSearchQuery(q);
        String examFilter = queryHelper.trimToNull(examinationId);
        String catFilter = queryHelper.trimToNull(categoryId);
        String recruitFilter = queryHelper.normalizeFilter(recruitmentStatus, VALID_RECRUITMENT, "recruitmentStatus");
        String editorialFilter = queryHelper.normalizeFilter(editorialStatus, VALID_EDITORIAL, "editorialStatus");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, NOTIFICATION_SORTS, "publishedDate", Sort.Direction.DESC
        );

        Specification<Notification> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (examFilter != null) {
                predicates.add(cb.equal(root.get("examination").get("id"), examFilter));
            }
            if (catFilter != null) {
                predicates.add(cb.equal(root.get("category").get("id"), catFilter));
            }
            if (recruitFilter != null) {
                predicates.add(cb.equal(root.get("recruitmentStatus"), recruitFilter));
            }
            if (editorialFilter != null) {
                predicates.add(cb.equal(root.get("editorialStatus"), editorialFilter));
            }
            if (normalizedQuery != null) {
                String pattern = queryHelper.escapeLikePattern(normalizedQuery);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilTitle")), pattern, '\\'),
                        cb.like(cb.lower(root.get("slug")), pattern, '\\'),
                        cb.like(cb.lower(root.get("cycleYear")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(notificationRepository.findAll(spec, pageable).map(mapper::toNotificationResponse));
    }

    @Transactional(readOnly = true)
    public NotificationResponse getNotification(String id) {
        return mapper.toNotificationResponse(findNotificationOrThrow(id));
    }

    @Transactional
    public NotificationResponse createNotification(NotificationRequest request, AuthenticatedUser actor) {
        String slug = queryHelper.normalizeSlug(request.slug());
        if (notificationRepository.existsBySlugIgnoreCase(slug)) {
            throw new ConflictException("A notification with slug '" + slug + "' already exists.");
        }
        validateNotificationDates(request);

        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        Category category = taxonomyAndExamService.findCategoryOrThrow(request.categoryId());
        RecruitingBody body = taxonomyAndExamService.findRecruitingBodyOrThrow(request.recruitingBodyId());
        RecruitmentStatus recruitStatus = parseRecruitmentStatus(request.recruitmentStatus());
        EditorialStatus initialStatus = workflowService.resolveInitialStatus(request.editorialStatus(), actor, true);

        Notification notification = new Notification();
        applyNotificationFields(notification, request, slug, exam, category, body, recruitStatus, initialStatus);
        notification.setCreatedByUserId(actor != null ? actor.getId() : null);
        notification.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceImportantLinks(notification, request.importantLinks(), false);

        Notification saved = notificationRepository.save(notification);
        auditLogService.recordForActor(
                actor, "notification.created", "notification", saved.getId(), saved.getTitle(),
                "Created notification '" + saved.getTitle() + "'"
        );
        return mapper.toNotificationResponse(saved);
    }

    @Transactional
    public NotificationResponse updateNotification(String id, NotificationRequest request, AuthenticatedUser actor) {
        Notification notification = findNotificationOrThrow(id);
        String slug = queryHelper.normalizeSlug(request.slug());
        if (notificationRepository.existsBySlugIgnoreCaseAndIdNot(slug, id)) {
            throw new ConflictException("A notification with slug '" + slug + "' already exists.");
        }
        validateNotificationDates(request);

        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        Category category = taxonomyAndExamService.findCategoryOrThrow(request.categoryId());
        RecruitingBody body = taxonomyAndExamService.findRecruitingBodyOrThrow(request.recruitingBodyId());
        RecruitmentStatus recruitStatus = parseRecruitmentStatus(request.recruitmentStatus());

        EditorialStatus current = workflowService.parseEditorialStatus(notification.getEditorialStatus());
        EditorialStatus next = workflowService.resolveUpdatedStatus(current, request.editorialStatus(), actor, true);
        if (next == EditorialStatus.PUBLISHED) {
            workflowService.assertNotificationParentsPublished(exam, category, body);
        }

        applyNotificationFields(notification, request, slug, exam, category, body, recruitStatus, next);
        notification.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceImportantLinks(notification, request.importantLinks(), true);

        Notification saved = notificationRepository.save(notification);
        if (next != current) {
            workflowService.recordReview("notification", saved.getId(), saved.getTitle(), current, next, "Updated via editor.", actor);
        }
        auditLogService.recordForActor(
                actor, "notification.updated", "notification", saved.getId(), saved.getTitle(),
                "Updated notification '" + saved.getTitle() + "'"
        );
        return mapper.toNotificationResponse(saved);
    }

    @Transactional
    public NotificationResponse transitionNotificationStatus(
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        Notification notification = findNotificationOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(notification.getEditorialStatus());
        EditorialStatus to = workflowService.parseEditorialStatus(request.nextStatus());
        workflowService.assertTransitionAllowed(from, to, actor, true);
        if (to == EditorialStatus.PUBLISHED) {
            workflowService.assertNotificationParentsPublished(
                    notification.getExamination(), notification.getCategory(), notification.getRecruitingBody()
            );
        }

        notification.setEditorialStatus(to.getValue());
        notification.setUpdatedByUserId(actor != null ? actor.getId() : null);
        Notification saved = notificationRepository.save(notification);
        workflowService.recordReview("notification", saved.getId(), saved.getTitle(), from, to, request.comment(), actor);
        auditLogService.recordForActor(
                actor, "notification.status_changed", "notification", saved.getId(), saved.getTitle(),
                "Transitioned notification from " + from.getValue() + " to " + to.getValue()
        );
        return mapper.toNotificationResponse(saved);
    }

    @Transactional
    public NotificationResponse archiveNotification(String id, AuthenticatedUser actor) {
        Notification notification = findNotificationOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(notification.getEditorialStatus());
        if (from == EditorialStatus.ARCHIVED) {
            return mapper.toNotificationResponse(notification);
        }
        workflowService.assertTransitionAllowed(from, EditorialStatus.ARCHIVED, actor, true);
        notification.setEditorialStatus(EditorialStatus.ARCHIVED.getValue());
        notification.setClosingSoon(false);
        notification.setUpdatedByUserId(actor != null ? actor.getId() : null);
        Notification saved = notificationRepository.save(notification);
        workflowService.recordReview("notification", saved.getId(), saved.getTitle(), from, EditorialStatus.ARCHIVED, "Archived record.", actor);
        auditLogService.recordForActor(
                actor, "notification.archived", "notification", saved.getId(), saved.getTitle(),
                "Archived notification '" + saved.getTitle() + "'"
        );
        return mapper.toNotificationResponse(saved);
    }

    // ---------- Syllabi ----------

    @Transactional(readOnly = true)
    public PagedResponse<SyllabusResponse> listSyllabi(
            String q,
            String examinationId,
            String editorialStatus,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normalizedQuery = queryHelper.normalizeSearchQuery(q);
        String examFilter = queryHelper.trimToNull(examinationId);
        String editorialFilter = queryHelper.normalizeFilter(editorialStatus, VALID_EDITORIAL, "editorialStatus");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, SYLLABUS_SORTS, "updatedAt", Sort.Direction.DESC
        );

        Specification<Syllabus> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (examFilter != null) {
                predicates.add(cb.equal(root.get("examination").get("id"), examFilter));
            }
            if (editorialFilter != null) {
                predicates.add(cb.equal(root.get("editorialStatus"), editorialFilter));
            }
            if (normalizedQuery != null) {
                String pattern = queryHelper.escapeLikePattern(normalizedQuery);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("stage")), pattern, '\\'),
                        cb.like(cb.lower(root.get("slug")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(syllabusRepository.findAll(spec, pageable).map(mapper::toSyllabusResponse));
    }

    @Transactional(readOnly = true)
    public SyllabusResponse getSyllabus(String id) {
        return mapper.toSyllabusResponse(findSyllabusOrThrow(id));
    }

    @Transactional
    public SyllabusResponse createSyllabus(SyllabusRequest request, AuthenticatedUser actor) {
        String slug = queryHelper.normalizeSlug(request.slug());
        if (syllabusRepository.existsBySlugIgnoreCase(slug)) {
            throw new ConflictException("A syllabus with slug '" + slug + "' already exists.");
        }
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        validateAllowedLabel(request.language(), VALID_LANGUAGES, "language");
        EditorialStatus initialStatus = workflowService.resolveInitialStatus(request.editorialStatus(), actor, false);

        Syllabus syllabus = new Syllabus();
        syllabus.setSlug(slug);
        syllabus.setExamination(exam);
        syllabus.setTitle(queryHelper.trimRequired(request.title(), "Syllabus title"));
        syllabus.setStage(queryHelper.trimRequired(request.stage(), "Stage"));
        syllabus.setLanguage(request.language().trim());
        syllabus.setOverview(queryHelper.trimRequired(request.overview(), "Overview"));
        syllabus.setEditorialStatus(initialStatus.getValue());
        syllabus.setCreatedByUserId(actor != null ? actor.getId() : null);
        syllabus.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceSyllabusUnits(syllabus, request.units(), false);

        Syllabus saved = syllabusRepository.save(syllabus);
        auditLogService.recordForActor(
                actor, "syllabus.created", "syllabus", saved.getId(), saved.getTitle(),
                "Created syllabus '" + saved.getTitle() + "'"
        );
        return mapper.toSyllabusResponse(saved);
    }

    @Transactional
    public SyllabusResponse updateSyllabus(String id, SyllabusRequest request, AuthenticatedUser actor) {
        Syllabus syllabus = findSyllabusOrThrow(id);
        String slug = queryHelper.normalizeSlug(request.slug());
        if (syllabusRepository.existsBySlugIgnoreCaseAndIdNot(slug, id)) {
            throw new ConflictException("A syllabus with slug '" + slug + "' already exists.");
        }
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        validateAllowedLabel(request.language(), VALID_LANGUAGES, "language");
        EditorialStatus current = workflowService.parseEditorialStatus(syllabus.getEditorialStatus());
        EditorialStatus next = workflowService.resolveUpdatedStatus(current, request.editorialStatus(), actor, false);
        if (next == EditorialStatus.PUBLISHED) {
            workflowService.assertPublishedParent(exam, "syllabus");
        }

        syllabus.setSlug(slug);
        syllabus.setExamination(exam);
        syllabus.setTitle(queryHelper.trimRequired(request.title(), "Syllabus title"));
        syllabus.setStage(queryHelper.trimRequired(request.stage(), "Stage"));
        syllabus.setLanguage(request.language().trim());
        syllabus.setOverview(queryHelper.trimRequired(request.overview(), "Overview"));
        syllabus.setEditorialStatus(next.getValue());
        syllabus.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceSyllabusUnits(syllabus, request.units(), true);

        Syllabus saved = syllabusRepository.save(syllabus);
        if (next != current) {
            workflowService.recordReview("syllabus", saved.getId(), saved.getTitle(), current, next, "Updated via editor.", actor);
        }
        auditLogService.recordForActor(
                actor, "syllabus.updated", "syllabus", saved.getId(), saved.getTitle(),
                "Updated syllabus '" + saved.getTitle() + "'"
        );
        return mapper.toSyllabusResponse(saved);
    }

    @Transactional
    public SyllabusResponse transitionSyllabusStatus(
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        Syllabus syllabus = findSyllabusOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(syllabus.getEditorialStatus());
        EditorialStatus to = workflowService.parseEditorialStatus(request.nextStatus());
        workflowService.assertTransitionAllowed(from, to, actor, false);
        if (to == EditorialStatus.PUBLISHED) {
            workflowService.assertPublishedParent(syllabus.getExamination(), "syllabus");
        }

        syllabus.setEditorialStatus(to.getValue());
        syllabus.setUpdatedByUserId(actor != null ? actor.getId() : null);
        Syllabus saved = syllabusRepository.save(syllabus);
        workflowService.recordReview("syllabus", saved.getId(), saved.getTitle(), from, to, request.comment(), actor);
        auditLogService.recordForActor(
                actor, "syllabus.status_changed", "syllabus", saved.getId(), saved.getTitle(),
                "Transitioned syllabus from " + from.getValue() + " to " + to.getValue()
        );
        return mapper.toSyllabusResponse(saved);
    }

    @Transactional
    public SyllabusResponse archiveSyllabus(String id, AuthenticatedUser actor) {
        Syllabus syllabus = findSyllabusOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(syllabus.getEditorialStatus());
        if (from == EditorialStatus.ARCHIVED) {
            return mapper.toSyllabusResponse(syllabus);
        }
        workflowService.assertTransitionAllowed(from, EditorialStatus.ARCHIVED, actor, false);
        syllabus.setEditorialStatus(EditorialStatus.ARCHIVED.getValue());
        syllabus.setUpdatedByUserId(actor != null ? actor.getId() : null);
        Syllabus saved = syllabusRepository.save(syllabus);
        workflowService.recordReview("syllabus", saved.getId(), saved.getTitle(), from, EditorialStatus.ARCHIVED, "Archived record.", actor);
        auditLogService.recordForActor(
                actor, "syllabus.archived", "syllabus", saved.getId(), saved.getTitle(),
                "Archived syllabus '" + saved.getTitle() + "'"
        );
        return mapper.toSyllabusResponse(saved);
    }

    // ---------- Exam Patterns ----------

    @Transactional(readOnly = true)
    public PagedResponse<ExamPatternResponse> listExamPatterns(
            String q,
            String examinationId,
            String editorialStatus,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normalizedQuery = queryHelper.normalizeSearchQuery(q);
        String examFilter = queryHelper.trimToNull(examinationId);
        String editorialFilter = queryHelper.normalizeFilter(editorialStatus, VALID_EDITORIAL, "editorialStatus");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, PATTERN_SORTS, "updatedAt", Sort.Direction.DESC
        );

        Specification<ExamPattern> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (examFilter != null) {
                predicates.add(cb.equal(root.get("examination").get("id"), examFilter));
            }
            if (editorialFilter != null) {
                predicates.add(cb.equal(root.get("editorialStatus"), editorialFilter));
            }
            if (normalizedQuery != null) {
                String pattern = queryHelper.escapeLikePattern(normalizedQuery);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("stage")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(examPatternRepository.findAll(spec, pageable).map(mapper::toExamPatternResponse));
    }

    @Transactional(readOnly = true)
    public ExamPatternResponse getExamPattern(String id) {
        return mapper.toExamPatternResponse(findExamPatternOrThrow(id));
    }

    @Transactional
    public ExamPatternResponse createExamPattern(ExamPatternRequest request, AuthenticatedUser actor) {
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        EditorialStatus initialStatus = workflowService.resolveInitialStatus(request.editorialStatus(), actor, false);

        ExamPattern pattern = new ExamPattern();
        pattern.setExamination(exam);
        pattern.setTitle(queryHelper.trimRequired(request.title(), "Exam pattern title"));
        pattern.setStage(queryHelper.trimRequired(request.stage(), "Stage"));
        pattern.setQualifyingNotes(queryHelper.trimToNull(request.qualifyingNotes()));
        pattern.setEditorialStatus(initialStatus.getValue());
        pattern.setCreatedByUserId(actor != null ? actor.getId() : null);
        pattern.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replacePatternPapers(pattern, request.papers(), false);

        ExamPattern saved = examPatternRepository.save(pattern);
        auditLogService.recordForActor(
                actor, "exam_pattern.created", "exam_pattern", saved.getId(), saved.getTitle(),
                "Created exam pattern '" + saved.getTitle() + "'"
        );
        return mapper.toExamPatternResponse(saved);
    }

    @Transactional
    public ExamPatternResponse updateExamPattern(String id, ExamPatternRequest request, AuthenticatedUser actor) {
        ExamPattern pattern = findExamPatternOrThrow(id);
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        EditorialStatus current = workflowService.parseEditorialStatus(pattern.getEditorialStatus());
        EditorialStatus next = workflowService.resolveUpdatedStatus(current, request.editorialStatus(), actor, false);
        if (next == EditorialStatus.PUBLISHED) {
            workflowService.assertPublishedParent(exam, "exam pattern");
        }

        pattern.setExamination(exam);
        pattern.setTitle(queryHelper.trimRequired(request.title(), "Exam pattern title"));
        pattern.setStage(queryHelper.trimRequired(request.stage(), "Stage"));
        pattern.setQualifyingNotes(queryHelper.trimToNull(request.qualifyingNotes()));
        pattern.setEditorialStatus(next.getValue());
        pattern.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replacePatternPapers(pattern, request.papers(), true);

        ExamPattern saved = examPatternRepository.save(pattern);
        if (next != current) {
            workflowService.recordReview("exam_pattern", saved.getId(), saved.getTitle(), current, next, "Updated via editor.", actor);
        }
        auditLogService.recordForActor(
                actor, "exam_pattern.updated", "exam_pattern", saved.getId(), saved.getTitle(),
                "Updated exam pattern '" + saved.getTitle() + "'"
        );
        return mapper.toExamPatternResponse(saved);
    }

    @Transactional
    public ExamPatternResponse transitionExamPatternStatus(
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        ExamPattern pattern = findExamPatternOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(pattern.getEditorialStatus());
        EditorialStatus to = workflowService.parseEditorialStatus(request.nextStatus());
        workflowService.assertTransitionAllowed(from, to, actor, false);
        if (to == EditorialStatus.PUBLISHED) {
            workflowService.assertPublishedParent(pattern.getExamination(), "exam pattern");
        }

        pattern.setEditorialStatus(to.getValue());
        pattern.setUpdatedByUserId(actor != null ? actor.getId() : null);
        ExamPattern saved = examPatternRepository.save(pattern);
        workflowService.recordReview("exam_pattern", saved.getId(), saved.getTitle(), from, to, request.comment(), actor);
        auditLogService.recordForActor(
                actor, "exam_pattern.status_changed", "exam_pattern", saved.getId(), saved.getTitle(),
                "Transitioned exam pattern from " + from.getValue() + " to " + to.getValue()
        );
        return mapper.toExamPatternResponse(saved);
    }

    @Transactional
    public ExamPatternResponse archiveExamPattern(String id, AuthenticatedUser actor) {
        ExamPattern pattern = findExamPatternOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(pattern.getEditorialStatus());
        if (from == EditorialStatus.ARCHIVED) {
            return mapper.toExamPatternResponse(pattern);
        }
        workflowService.assertTransitionAllowed(from, EditorialStatus.ARCHIVED, actor, false);
        pattern.setEditorialStatus(EditorialStatus.ARCHIVED.getValue());
        pattern.setUpdatedByUserId(actor != null ? actor.getId() : null);
        ExamPattern saved = examPatternRepository.save(pattern);
        workflowService.recordReview("exam_pattern", saved.getId(), saved.getTitle(), from, EditorialStatus.ARCHIVED, "Archived record.", actor);
        auditLogService.recordForActor(
                actor, "exam_pattern.archived", "exam_pattern", saved.getId(), saved.getTitle(),
                "Archived exam pattern '" + saved.getTitle() + "'"
        );
        return mapper.toExamPatternResponse(saved);
    }

    // ---------- Study Resources ----------

    @Transactional(readOnly = true)
    public PagedResponse<StudyResourceResponse> listStudyResources(
            String q,
            String examinationId,
            String categoryId,
            String resourceType,
            String editorialStatus,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normalizedQuery = queryHelper.normalizeSearchQuery(q);
        String examFilter = queryHelper.trimToNull(examinationId);
        String catFilter = queryHelper.trimToNull(categoryId);
        String typeFilter = queryHelper.normalizeFilter(resourceType, VALID_RESOURCE_TYPES, "resourceType");
        String editorialFilter = queryHelper.normalizeFilter(editorialStatus, VALID_EDITORIAL, "editorialStatus");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, RESOURCE_SORTS, "publishedDate", Sort.Direction.DESC
        );

        Specification<StudyResource> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (examFilter != null) {
                predicates.add(cb.equal(root.get("examination").get("id"), examFilter));
            }
            if (catFilter != null) {
                predicates.add(cb.equal(root.get("category").get("id"), catFilter));
            }
            if (typeFilter != null) {
                predicates.add(cb.equal(root.get("resourceType"), typeFilter));
            }
            if (editorialFilter != null) {
                predicates.add(cb.equal(root.get("editorialStatus"), editorialFilter));
            }
            if (normalizedQuery != null) {
                String pattern = queryHelper.escapeLikePattern(normalizedQuery);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilTitle")), pattern, '\\'),
                        cb.like(cb.lower(root.get("subject")), pattern, '\\'),
                        cb.like(cb.lower(root.get("slug")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(studyResourceRepository.findAll(spec, pageable).map(mapper::toStudyResourceResponse));
    }

    @Transactional(readOnly = true)
    public StudyResourceResponse getStudyResource(String id) {
        return mapper.toStudyResourceResponse(findStudyResourceOrThrow(id));
    }

    @Transactional
    public StudyResourceResponse createStudyResource(StudyResourceRequest request, AuthenticatedUser actor) {
        String slug = queryHelper.normalizeSlug(request.slug());
        if (studyResourceRepository.existsBySlugIgnoreCase(slug)) {
            throw new ConflictException("A study resource with slug '" + slug + "' already exists.");
        }
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        Category category = taxonomyAndExamService.findCategoryOrThrow(request.categoryId());
        String resourceType = queryHelper.normalizeFilter(request.resourceType(), VALID_RESOURCE_TYPES, "resourceType");
        validateAllowedLabel(request.language(), VALID_LANGUAGES, "language");
        EditorialStatus initialStatus = workflowService.resolveInitialStatus(request.editorialStatus(), actor, false);

        StudyResource resource = new StudyResource();
        applyStudyResourceFields(resource, request, slug, exam, category, resourceType, initialStatus);
        resource.setCreatedByUserId(actor != null ? actor.getId() : null);
        resource.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceResourceHighlights(resource, request.highlights(), false);

        StudyResource saved = studyResourceRepository.save(resource);
        auditLogService.recordForActor(
                actor, "study_resource.created", "study_resource", saved.getId(), saved.getTitle(),
                "Created study resource '" + saved.getTitle() + "'"
        );
        return mapper.toStudyResourceResponse(saved);
    }

    @Transactional
    public StudyResourceResponse updateStudyResource(String id, StudyResourceRequest request, AuthenticatedUser actor) {
        StudyResource resource = findStudyResourceOrThrow(id);
        String slug = queryHelper.normalizeSlug(request.slug());
        if (studyResourceRepository.existsBySlugIgnoreCaseAndIdNot(slug, id)) {
            throw new ConflictException("A study resource with slug '" + slug + "' already exists.");
        }
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        Category category = taxonomyAndExamService.findCategoryOrThrow(request.categoryId());
        String resourceType = queryHelper.normalizeFilter(request.resourceType(), VALID_RESOURCE_TYPES, "resourceType");
        validateAllowedLabel(request.language(), VALID_LANGUAGES, "language");

        EditorialStatus current = workflowService.parseEditorialStatus(resource.getEditorialStatus());
        EditorialStatus next = workflowService.resolveUpdatedStatus(current, request.editorialStatus(), actor, false);
        if (next == EditorialStatus.PUBLISHED) {
            workflowService.assertStudyResourceParentsPublished(exam, category);
        }

        applyStudyResourceFields(resource, request, slug, exam, category, resourceType, next);
        resource.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceResourceHighlights(resource, request.highlights(), true);

        StudyResource saved = studyResourceRepository.save(resource);
        if (next != current) {
            workflowService.recordReview("study_resource", saved.getId(), saved.getTitle(), current, next, "Updated via editor.", actor);
        }
        auditLogService.recordForActor(
                actor, "study_resource.updated", "study_resource", saved.getId(), saved.getTitle(),
                "Updated study resource '" + saved.getTitle() + "'"
        );
        return mapper.toStudyResourceResponse(saved);
    }

    @Transactional
    public StudyResourceResponse transitionStudyResourceStatus(
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        StudyResource resource = findStudyResourceOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(resource.getEditorialStatus());
        EditorialStatus to = workflowService.parseEditorialStatus(request.nextStatus());
        workflowService.assertTransitionAllowed(from, to, actor, false);
        if (to == EditorialStatus.PUBLISHED) {
            workflowService.assertStudyResourceParentsPublished(resource.getExamination(), resource.getCategory());
        }

        resource.setEditorialStatus(to.getValue());
        resource.setUpdatedByUserId(actor != null ? actor.getId() : null);
        StudyResource saved = studyResourceRepository.save(resource);
        workflowService.recordReview("study_resource", saved.getId(), saved.getTitle(), from, to, request.comment(), actor);
        auditLogService.recordForActor(
                actor, "study_resource.status_changed", "study_resource", saved.getId(), saved.getTitle(),
                "Transitioned study resource from " + from.getValue() + " to " + to.getValue()
        );
        return mapper.toStudyResourceResponse(saved);
    }

    @Transactional
    public StudyResourceResponse archiveStudyResource(String id, AuthenticatedUser actor) {
        StudyResource resource = findStudyResourceOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(resource.getEditorialStatus());
        if (from == EditorialStatus.ARCHIVED) {
            return mapper.toStudyResourceResponse(resource);
        }
        workflowService.assertTransitionAllowed(from, EditorialStatus.ARCHIVED, actor, false);
        resource.setEditorialStatus(EditorialStatus.ARCHIVED.getValue());
        resource.setUpdatedByUserId(actor != null ? actor.getId() : null);
        StudyResource saved = studyResourceRepository.save(resource);
        workflowService.recordReview("study_resource", saved.getId(), saved.getTitle(), from, EditorialStatus.ARCHIVED, "Archived record.", actor);
        auditLogService.recordForActor(
                actor, "study_resource.archived", "study_resource", saved.getId(), saved.getTitle(),
                "Archived study resource '" + saved.getTitle() + "'"
        );
        return mapper.toStudyResourceResponse(saved);
    }

    // ---------- Helpers ----------

    private void validateNotificationDates(NotificationRequest request) {
        if (request.applicationStartDate() != null
                && request.applicationEndDate() != null
                && request.applicationEndDate().isBefore(request.applicationStartDate())) {
            throw new BadRequestException("Application end date cannot be earlier than application start date.");
        }
    }

    private void applyNotificationFields(
            Notification notification,
            NotificationRequest request,
            String slug,
            Examination exam,
            Category category,
            RecruitingBody body,
            RecruitmentStatus recruitStatus,
            EditorialStatus editorialStatus
    ) {
        notification.setSlug(slug);
        notification.setExamination(exam);
        notification.setCategory(category);
        notification.setRecruitingBody(body);
        notification.setTitle(queryHelper.trimRequired(request.title(), "Notification title"));
        notification.setTamilTitle(queryHelper.trimRequired(request.tamilTitle(), "Tamil title"));
        notification.setSummary(queryHelper.trimRequired(request.summary(), "Summary"));
        notification.setCycleYear(queryHelper.trimRequired(request.cycleYear(), "Cycle year"));
        notification.setPublishedDate(request.publishedDate());
        notification.setApplicationStartDate(request.applicationStartDate());
        notification.setApplicationEndDate(request.applicationEndDate());
        notification.setExamDate(request.examDate());
        notification.setVacancySummary(queryHelper.trimRequired(request.vacancySummary(), "Vacancy summary"));
        notification.setApplicationFeeSummary(queryHelper.trimRequired(request.applicationFeeSummary(), "Application fee summary"));
        notification.setRecruitmentStatus(recruitStatus.getValue());
        notification.setEditorialStatus(editorialStatus.getValue());
        notification.setClosingSoon(request.closingSoon());
    }

    private void replaceImportantLinks(Notification notification, List<ImportantLinkDto> links, boolean flushFirst) {
        notification.getImportantLinks().clear();
        if (flushFirst) {
            notificationRepository.flush();
        }
        int order = 1;
        for (ImportantLinkDto dto : links) {
            NotificationImportantLink link = new NotificationImportantLink();
            link.setId(UUID.randomUUID().toString());
            link.setNotification(notification);
            link.setLinkOrder(order++);
            link.setLabel(queryHelper.trimRequired(dto.label(), "Link label"));
            link.setUrl(queryHelper.trimRequired(dto.url(), "Link URL"));
            link.setNote(queryHelper.trimRequired(dto.note(), "Link note"));
            notification.getImportantLinks().add(link);
        }
    }

    private void replaceSyllabusUnits(Syllabus syllabus, List<SyllabusUnitDto> units, boolean flushFirst) {
        syllabus.getUnits().clear();
        if (flushFirst) {
            syllabusRepository.flush();
        }
        int unitOrder = 1;
        for (SyllabusUnitDto dto : units) {
            SyllabusUnit unit = new SyllabusUnit();
            unit.setId(UUID.randomUUID().toString());
            unit.setSyllabus(syllabus);
            unit.setUnitOrder(unitOrder++);
            unit.setUnitNumber(queryHelper.trimRequired(dto.unitNumber(), "Unit number"));
            unit.setTitle(queryHelper.trimRequired(dto.title(), "Unit title"));
            unit.setTamilTitle(queryHelper.trimToNull(dto.tamilTitle()));
            unit.setWeightageHint(queryHelper.trimRequired(dto.weightageHint(), "Weightage hint"));

            int topicOrder = 1;
            for (String topicText : dto.topics()) {
                SyllabusUnitTopic topic = new SyllabusUnitTopic();
                topic.setId(UUID.randomUUID().toString());
                topic.setUnit(unit);
                topic.setTopicOrder(topicOrder++);
                topic.setTopicText(queryHelper.trimRequired(topicText, "Topic"));
                unit.getTopics().add(topic);
            }
            syllabus.getUnits().add(unit);
        }
    }

    private void replacePatternPapers(ExamPattern pattern, List<ExamPatternPaperDto> papers, boolean flushFirst) {
        pattern.getPapers().clear();
        if (flushFirst) {
            examPatternRepository.flush();
        }
        int paperOrder = 1;
        for (ExamPatternPaperDto dto : papers) {
            ExamPatternPaper paper = new ExamPatternPaper();
            paper.setId(UUID.randomUUID().toString());
            paper.setExamPattern(pattern);
            paper.setPaperOrder(paperOrder++);
            paper.setPaperName(queryHelper.trimRequired(dto.paperName(), "Paper name"));
            paper.setSubjects(queryHelper.trimRequired(dto.subjects(), "Subjects"));
            paper.setQuestionCount(dto.questionCount());
            paper.setMaxMarks(dto.maxMarks());
            paper.setDurationMinutes(dto.durationMinutes());
            paper.setNegativeMarking(queryHelper.trimRequired(dto.negativeMarking(), "Negative marking note"));
            pattern.getPapers().add(paper);
        }
    }

    private void applyStudyResourceFields(
            StudyResource resource,
            StudyResourceRequest request,
            String slug,
            Examination exam,
            Category category,
            String resourceType,
            EditorialStatus editorialStatus
    ) {
        resource.setSlug(slug);
        resource.setExamination(exam);
        resource.setCategory(category);
        resource.setTitle(queryHelper.trimRequired(request.title(), "Study resource title"));
        resource.setTamilTitle(queryHelper.trimToNull(request.tamilTitle()));
        resource.setResourceType(resourceType);
        resource.setSubject(queryHelper.trimRequired(request.subject(), "Subject"));
        resource.setLanguage(request.language().trim());
        resource.setSummary(queryHelper.trimRequired(request.summary(), "Summary"));
        resource.setPageCount(request.pageCount());
        resource.setPublishedDate(request.publishedDate());
        resource.setEditorialStatus(editorialStatus.getValue());
    }

    private void replaceResourceHighlights(StudyResource resource, List<String> highlights, boolean flushFirst) {
        resource.getHighlights().clear();
        if (flushFirst) {
            studyResourceRepository.flush();
        }
        int order = 1;
        for (String text : highlights) {
            StudyResourceHighlight highlight = new StudyResourceHighlight();
            highlight.setId(UUID.randomUUID().toString());
            highlight.setStudyResource(resource);
            highlight.setHighlightOrder(order++);
            highlight.setHighlightText(queryHelper.trimRequired(text, "Highlight"));
            resource.getHighlights().add(highlight);
        }
    }

    private void validateAllowedLabel(String raw, Set<String> allowed, String fieldLabel) {
        if (raw == null || !allowed.contains(raw.trim())) {
            throw new BadRequestException("Invalid " + fieldLabel + ": " + raw);
        }
    }

    private RecruitmentStatus parseRecruitmentStatus(String raw) {
        try {
            return RecruitmentStatus.fromValue(raw);
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid recruitment status: " + raw);
        }
    }

    Notification findNotificationOrThrow(String id) {
        return notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found: " + id));
    }

    Syllabus findSyllabusOrThrow(String id) {
        return syllabusRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Syllabus not found: " + id));
    }

    ExamPattern findExamPatternOrThrow(String id) {
        return examPatternRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Exam pattern not found: " + id));
    }

    StudyResource findStudyResourceOrThrow(String id) {
        return studyResourceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Study resource not found: " + id));
    }

    private <T> PagedResponse<T> toPaged(Page<T> page) {
        return new PagedResponse<>(
                page.getContent(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages()
        );
    }
}
