package com.examthala.service;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.CategoryRequest;
import com.examthala.dto.content.CategoryResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.dto.content.ExaminationRequest;
import com.examthala.dto.content.ExaminationResponse;
import com.examthala.dto.content.RecruitingBodyRequest;
import com.examthala.dto.content.RecruitingBodyResponse;
import com.examthala.entity.Category;
import com.examthala.entity.EditorialStatus;
import com.examthala.entity.Examination;
import com.examthala.entity.ExaminationSelectionStage;
import com.examthala.entity.RecruitingBody;
import com.examthala.entity.RecruitmentStatus;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ConflictException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.mapper.ContentMapper;
import com.examthala.repository.CategoryRepository;
import com.examthala.repository.ExaminationRepository;
import com.examthala.repository.NotificationRepository;
import com.examthala.repository.RecruitingBodyRepository;
import com.examthala.repository.StudyResourceRepository;
import com.examthala.security.AuthenticatedUser;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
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
 * Admin CRUD, safe delete/archive, duplication, and editorial transitions for
 * Categories, Recruiting Bodies, and Examinations.
 */
@Service
public class TaxonomyAndExamService {

    private static final Set<String> VALID_EDITORIAL = Set.of(
            "draft", "pending_review", "changes_requested", "approved", "published", "rejected", "archived"
    );
    private static final Set<String> VALID_RECRUITMENT = Set.of(
            "upcoming", "active", "closed", "completed", "cancelled"
    );
    private static final Set<String> VALID_JURISDICTIONS = Set.of("central", "state");
    private static final Set<String> VALID_EXAM_LEVELS = Set.of("graduate", "higher_secondary", "diploma", "all_india");

    private static final Map<String, String> CATEGORY_SORTS = Map.of(
            "displayOrder", "displayOrder",
            "name", "name",
            "updatedAt", "updatedAt",
            "editorialStatus", "editorialStatus"
    );
    private static final Map<String, String> BODY_SORTS = Map.of(
            "acronym", "acronym",
            "name", "name",
            "updatedAt", "updatedAt",
            "editorialStatus", "editorialStatus"
    );
    private static final Map<String, String> EXAM_SORTS = Map.of(
            "title", "title",
            "shortCode", "shortCode",
            "applicationDeadline", "applicationDeadline",
            "tentativeExamDate", "tentativeExamDate",
            "updatedAt", "updatedAt",
            "editorialStatus", "editorialStatus",
            "recruitmentStatus", "recruitmentStatus"
    );

    private final CategoryRepository categoryRepository;
    private final RecruitingBodyRepository recruitingBodyRepository;
    private final ExaminationRepository examinationRepository;
    private final NotificationRepository notificationRepository;
    private final StudyResourceRepository studyResourceRepository;
    private final EditorialWorkflowService workflowService;
    private final AuditLogService auditLogService;
    private final ContentMapper mapper;
    private final ContentQueryHelper queryHelper;

    public TaxonomyAndExamService(
            CategoryRepository categoryRepository,
            RecruitingBodyRepository recruitingBodyRepository,
            ExaminationRepository examinationRepository,
            NotificationRepository notificationRepository,
            StudyResourceRepository studyResourceRepository,
            EditorialWorkflowService workflowService,
            AuditLogService auditLogService,
            ContentMapper mapper,
            ContentQueryHelper queryHelper
    ) {
        this.categoryRepository = categoryRepository;
        this.recruitingBodyRepository = recruitingBodyRepository;
        this.examinationRepository = examinationRepository;
        this.notificationRepository = notificationRepository;
        this.studyResourceRepository = studyResourceRepository;
        this.workflowService = workflowService;
        this.auditLogService = auditLogService;
        this.mapper = mapper;
        this.queryHelper = queryHelper;
    }

    // ---------- Categories ----------

    @Transactional(readOnly = true)
    public PagedResponse<CategoryResponse> listCategories(
            String q,
            String editorialStatus,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normalizedQuery = queryHelper.normalizeSearchQuery(q);
        String statusFilter = queryHelper.normalizeFilter(editorialStatus, VALID_EDITORIAL, "editorialStatus");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, CATEGORY_SORTS, "displayOrder", Sort.Direction.ASC
        );

        Specification<Category> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (statusFilter != null) {
                predicates.add(cb.equal(root.get("editorialStatus"), statusFilter));
            }
            if (normalizedQuery != null) {
                String pattern = queryHelper.escapeLikePattern(normalizedQuery);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilName")), pattern, '\\'),
                        cb.like(cb.lower(root.get("slug")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<Category> result = categoryRepository.findAll(spec, pageable);
        return toPaged(result.map(mapper::toCategoryResponse));
    }

    @Transactional(readOnly = true)
    public CategoryResponse getCategory(String id) {
        return mapper.toCategoryResponse(findCategoryOrThrow(id));
    }

    @Transactional
    public CategoryResponse createCategory(CategoryRequest request, AuthenticatedUser actor) {
        String slug = queryHelper.normalizeSlug(request.slug());
        if (categoryRepository.existsBySlugIgnoreCase(slug)) {
            throw new ConflictException("A category with slug '" + slug + "' already exists.");
        }
        EditorialStatus initialStatus = workflowService.resolveInitialStatus(request.editorialStatus(), actor, false);

        Category category = new Category();
        category.setSlug(slug);
        category.setName(queryHelper.trimRequired(request.name(), "Category name"));
        category.setTamilName(queryHelper.trimRequired(request.tamilName(), "Tamil name"));
        category.setDescription(queryHelper.trimRequired(request.description(), "Description"));
        category.setIconName(queryHelper.trimRequired(request.iconName(), "Icon name"));
        category.setDisplayOrder(request.displayOrder());
        category.setEditorialStatus(initialStatus.getValue());

        Category saved = categoryRepository.save(category);
        auditLogService.recordForActor(
                actor, "category.created", "category", saved.getId(), saved.getName(),
                "Created category '" + saved.getName() + "' with status " + saved.getEditorialStatus()
        );
        return mapper.toCategoryResponse(saved);
    }

    @Transactional
    public CategoryResponse updateCategory(String id, CategoryRequest request, AuthenticatedUser actor) {
        Category category = findCategoryOrThrow(id);
        String slug = queryHelper.normalizeSlug(request.slug());
        if (categoryRepository.existsBySlugIgnoreCaseAndIdNot(slug, id)) {
            throw new ConflictException("A category with slug '" + slug + "' already exists.");
        }
        EditorialStatus current = workflowService.parseEditorialStatus(category.getEditorialStatus());
        EditorialStatus next = workflowService.resolveUpdatedStatus(current, request.editorialStatus(), actor, false);

        category.setSlug(slug);
        category.setName(queryHelper.trimRequired(request.name(), "Category name"));
        category.setTamilName(queryHelper.trimRequired(request.tamilName(), "Tamil name"));
        category.setDescription(queryHelper.trimRequired(request.description(), "Description"));
        category.setIconName(queryHelper.trimRequired(request.iconName(), "Icon name"));
        category.setDisplayOrder(request.displayOrder());
        category.setEditorialStatus(next.getValue());

        Category saved = categoryRepository.save(category);
        if (next != current) {
            workflowService.recordReview("category", saved.getId(), saved.getName(), current, next, "Updated via editor.", actor);
        }
        auditLogService.recordForActor(
                actor, "category.updated", "category", saved.getId(), saved.getName(),
                "Updated category '" + saved.getName() + "'"
        );
        return mapper.toCategoryResponse(saved);
    }

    @Transactional
    public CategoryResponse transitionCategoryStatus(
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        Category category = findCategoryOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(category.getEditorialStatus());
        EditorialStatus to = workflowService.parseEditorialStatus(request.nextStatus());
        workflowService.assertTransitionAllowed(from, to, actor, false);

        category.setEditorialStatus(to.getValue());
        Category saved = categoryRepository.save(category);
        workflowService.recordReview("category", saved.getId(), saved.getName(), from, to, request.comment(), actor);
        auditLogService.recordForActor(
                actor, "category.status_changed", "category", saved.getId(), saved.getName(),
                "Transitioned category from " + from.getValue() + " to " + to.getValue()
        );
        return mapper.toCategoryResponse(saved);
    }

    @Transactional
    public void deleteCategory(String id, AuthenticatedUser actor) {
        Category category = findCategoryOrThrow(id);
        if (examinationRepository.existsByCategoryId(id)
                || notificationRepository.existsByCategoryId(id)
                || studyResourceRepository.existsByCategoryId(id)) {
            throw new ConflictException(
                    "Cannot delete category '" + category.getName() + "' because examinations, notifications, or study resources reference it. Archive it instead."
            );
        }
        categoryRepository.delete(category);
        auditLogService.recordForActor(
                actor, "category.deleted", "category", id, category.getName(),
                "Deleted unreferenced category '" + category.getName() + "'"
        );
    }

    // ---------- Recruiting Bodies ----------

    @Transactional(readOnly = true)
    public PagedResponse<RecruitingBodyResponse> listRecruitingBodies(
            String q,
            String jurisdiction,
            String editorialStatus,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normalizedQuery = queryHelper.normalizeSearchQuery(q);
        String jurisdictionFilter = queryHelper.normalizeFilter(jurisdiction, VALID_JURISDICTIONS, "jurisdiction");
        String statusFilter = queryHelper.normalizeFilter(editorialStatus, VALID_EDITORIAL, "editorialStatus");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, BODY_SORTS, "acronym", Sort.Direction.ASC
        );

        Specification<RecruitingBody> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (jurisdictionFilter != null) {
                predicates.add(cb.equal(root.get("jurisdiction"), jurisdictionFilter));
            }
            if (statusFilter != null) {
                predicates.add(cb.equal(root.get("editorialStatus"), statusFilter));
            }
            if (normalizedQuery != null) {
                String pattern = queryHelper.escapeLikePattern(normalizedQuery);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("acronym")), pattern, '\\'),
                        cb.like(cb.lower(root.get("name")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilName")), pattern, '\\'),
                        cb.like(cb.lower(root.get("slug")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(recruitingBodyRepository.findAll(spec, pageable).map(mapper::toRecruitingBodyResponse));
    }

    @Transactional(readOnly = true)
    public RecruitingBodyResponse getRecruitingBody(String id) {
        return mapper.toRecruitingBodyResponse(findRecruitingBodyOrThrow(id));
    }

    @Transactional
    public RecruitingBodyResponse createRecruitingBody(RecruitingBodyRequest request, AuthenticatedUser actor) {
        String slug = queryHelper.normalizeSlug(request.slug());
        if (recruitingBodyRepository.existsBySlugIgnoreCase(slug)) {
            throw new ConflictException("A recruiting body with slug '" + slug + "' already exists.");
        }
        String jurisdiction = queryHelper.normalizeFilter(request.jurisdiction(), VALID_JURISDICTIONS, "jurisdiction");
        EditorialStatus initialStatus = workflowService.resolveInitialStatus(request.editorialStatus(), actor, false);

        RecruitingBody body = new RecruitingBody();
        body.setSlug(slug);
        body.setAcronym(queryHelper.trimRequired(request.acronym(), "Acronym"));
        body.setName(queryHelper.trimRequired(request.name(), "Recruiting body name"));
        body.setTamilName(queryHelper.trimRequired(request.tamilName(), "Tamil name"));
        body.setJurisdiction(jurisdiction);
        body.setStateName(queryHelper.trimToNull(request.stateName()));
        body.setOfficialPortalUrl(queryHelper.trimRequired(request.officialPortalUrl(), "Official portal URL"));
        body.setEditorialStatus(initialStatus.getValue());

        RecruitingBody saved = recruitingBodyRepository.save(body);
        auditLogService.recordForActor(
                actor, "recruiting_body.created", "recruiting_body", saved.getId(), saved.getAcronym(),
                "Created recruiting body '" + saved.getAcronym() + "'"
        );
        return mapper.toRecruitingBodyResponse(saved);
    }

    @Transactional
    public RecruitingBodyResponse updateRecruitingBody(String id, RecruitingBodyRequest request, AuthenticatedUser actor) {
        RecruitingBody body = findRecruitingBodyOrThrow(id);
        String slug = queryHelper.normalizeSlug(request.slug());
        if (recruitingBodyRepository.existsBySlugIgnoreCaseAndIdNot(slug, id)) {
            throw new ConflictException("A recruiting body with slug '" + slug + "' already exists.");
        }
        String jurisdiction = queryHelper.normalizeFilter(request.jurisdiction(), VALID_JURISDICTIONS, "jurisdiction");
        EditorialStatus current = workflowService.parseEditorialStatus(body.getEditorialStatus());
        EditorialStatus next = workflowService.resolveUpdatedStatus(current, request.editorialStatus(), actor, false);

        body.setSlug(slug);
        body.setAcronym(queryHelper.trimRequired(request.acronym(), "Acronym"));
        body.setName(queryHelper.trimRequired(request.name(), "Recruiting body name"));
        body.setTamilName(queryHelper.trimRequired(request.tamilName(), "Tamil name"));
        body.setJurisdiction(jurisdiction);
        body.setStateName(queryHelper.trimToNull(request.stateName()));
        body.setOfficialPortalUrl(queryHelper.trimRequired(request.officialPortalUrl(), "Official portal URL"));
        body.setEditorialStatus(next.getValue());

        RecruitingBody saved = recruitingBodyRepository.save(body);
        if (next != current) {
            workflowService.recordReview("recruiting_body", saved.getId(), saved.getAcronym(), current, next, "Updated via editor.", actor);
        }
        auditLogService.recordForActor(
                actor, "recruiting_body.updated", "recruiting_body", saved.getId(), saved.getAcronym(),
                "Updated recruiting body '" + saved.getAcronym() + "'"
        );
        return mapper.toRecruitingBodyResponse(saved);
    }

    @Transactional
    public RecruitingBodyResponse transitionRecruitingBodyStatus(
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        RecruitingBody body = findRecruitingBodyOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(body.getEditorialStatus());
        EditorialStatus to = workflowService.parseEditorialStatus(request.nextStatus());
        workflowService.assertTransitionAllowed(from, to, actor, false);

        body.setEditorialStatus(to.getValue());
        RecruitingBody saved = recruitingBodyRepository.save(body);
        workflowService.recordReview("recruiting_body", saved.getId(), saved.getAcronym(), from, to, request.comment(), actor);
        auditLogService.recordForActor(
                actor, "recruiting_body.status_changed", "recruiting_body", saved.getId(), saved.getAcronym(),
                "Transitioned recruiting body from " + from.getValue() + " to " + to.getValue()
        );
        return mapper.toRecruitingBodyResponse(saved);
    }

    @Transactional
    public void deleteRecruitingBody(String id, AuthenticatedUser actor) {
        RecruitingBody body = findRecruitingBodyOrThrow(id);
        if (examinationRepository.existsByRecruitingBodyId(id)
                || notificationRepository.existsByRecruitingBodyId(id)) {
            throw new ConflictException(
                    "Cannot delete recruiting body '" + body.getAcronym() + "' because examinations or notifications reference it. Archive it instead."
            );
        }
        recruitingBodyRepository.delete(body);
        auditLogService.recordForActor(
                actor, "recruiting_body.deleted", "recruiting_body", id, body.getAcronym(),
                "Deleted unreferenced recruiting body '" + body.getAcronym() + "'"
        );
    }

    // ---------- Examinations ----------

    @Transactional(readOnly = true)
    public PagedResponse<ExaminationResponse> listExaminations(
            String q,
            String categoryId,
            String recruitingBodyId,
            String level,
            String editorialStatus,
            String recruitmentStatus,
            Boolean featured,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normalizedQuery = queryHelper.normalizeSearchQuery(q);
        String catFilter = queryHelper.trimToNull(categoryId);
        String bodyFilter = queryHelper.trimToNull(recruitingBodyId);
        String levelFilter = queryHelper.normalizeFilter(level, VALID_EXAM_LEVELS, "level");
        String editorialFilter = queryHelper.normalizeFilter(editorialStatus, VALID_EDITORIAL, "editorialStatus");
        String recruitmentFilter = queryHelper.normalizeFilter(recruitmentStatus, VALID_RECRUITMENT, "recruitmentStatus");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, EXAM_SORTS, "updatedAt", Sort.Direction.DESC
        );

        Specification<Examination> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (catFilter != null) {
                predicates.add(cb.equal(root.get("category").get("id"), catFilter));
            }
            if (bodyFilter != null) {
                predicates.add(cb.equal(root.get("recruitingBody").get("id"), bodyFilter));
            }
            if (levelFilter != null) {
                predicates.add(cb.equal(root.get("level"), levelFilter));
            }
            if (editorialFilter != null) {
                predicates.add(cb.equal(root.get("editorialStatus"), editorialFilter));
            }
            if (recruitmentFilter != null) {
                predicates.add(cb.equal(root.get("recruitmentStatus"), recruitmentFilter));
            }
            if (featured != null) {
                predicates.add(cb.equal(root.get("featured"), featured));
            }
            if (normalizedQuery != null) {
                String pattern = queryHelper.escapeLikePattern(normalizedQuery);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilTitle")), pattern, '\\'),
                        cb.like(cb.lower(root.get("shortCode")), pattern, '\\'),
                        cb.like(cb.lower(root.get("slug")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(examinationRepository.findAll(spec, pageable).map(mapper::toExaminationResponse));
    }

    @Transactional(readOnly = true)
    public ExaminationResponse getExamination(String id) {
        return mapper.toExaminationResponse(findExaminationOrThrow(id));
    }

    @Transactional
    public ExaminationResponse createExamination(ExaminationRequest request, AuthenticatedUser actor) {
        String slug = queryHelper.normalizeSlug(request.slug());
        if (examinationRepository.existsBySlugIgnoreCase(slug)) {
            throw new ConflictException("An examination with slug '" + slug + "' already exists.");
        }
        Category category = findCategoryOrThrow(request.categoryId());
        RecruitingBody body = findRecruitingBodyOrThrow(request.recruitingBodyId());
        String level = queryHelper.normalizeFilter(request.level(), VALID_EXAM_LEVELS, "level");
        RecruitmentStatus recruitmentStatus = parseRecruitmentStatus(request.recruitmentStatus());
        EditorialStatus initialStatus = workflowService.resolveInitialStatus(request.editorialStatus(), actor, false);

        Examination exam = new Examination();
        applyExaminationFields(exam, request, slug, category, body, level, recruitmentStatus, initialStatus);
        exam.setCreatedByUserId(actor != null ? actor.getId() : null);
        exam.setUpdatedByUserId(actor != null ? actor.getId() : null);

        replaceSelectionStages(exam, request.selectionStages(), false);
        Examination saved = examinationRepository.save(exam);
        auditLogService.recordForActor(
                actor, "examination.created", "examination", saved.getId(), saved.getTitle(),
                "Created examination '" + saved.getTitle() + "' as " + saved.getEditorialStatus()
        );
        return mapper.toExaminationResponse(saved);
    }

    @Transactional
    public ExaminationResponse updateExamination(String id, ExaminationRequest request, AuthenticatedUser actor) {
        Examination exam = findExaminationOrThrow(id);
        String slug = queryHelper.normalizeSlug(request.slug());
        if (examinationRepository.existsBySlugIgnoreCaseAndIdNot(slug, id)) {
            throw new ConflictException("An examination with slug '" + slug + "' already exists.");
        }
        Category category = findCategoryOrThrow(request.categoryId());
        RecruitingBody body = findRecruitingBodyOrThrow(request.recruitingBodyId());
        String level = queryHelper.normalizeFilter(request.level(), VALID_EXAM_LEVELS, "level");
        RecruitmentStatus recruitmentStatus = parseRecruitmentStatus(request.recruitmentStatus());

        EditorialStatus current = workflowService.parseEditorialStatus(exam.getEditorialStatus());
        EditorialStatus next = workflowService.resolveUpdatedStatus(current, request.editorialStatus(), actor, false);
        if (next == EditorialStatus.PUBLISHED) {
            workflowService.assertExaminationParentsPublished(category, body);
        }

        applyExaminationFields(exam, request, slug, category, body, level, recruitmentStatus, next);
        exam.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceSelectionStages(exam, request.selectionStages(), true);

        Examination saved = examinationRepository.save(exam);
        if (next != current) {
            workflowService.recordReview("examination", saved.getId(), saved.getTitle(), current, next, "Updated via editor.", actor);
        }
        auditLogService.recordForActor(
                actor, "examination.updated", "examination", saved.getId(), saved.getTitle(),
                "Updated examination '" + saved.getTitle() + "'"
        );
        return mapper.toExaminationResponse(saved);
    }

    @Transactional
    public ExaminationResponse duplicateExamination(String id, AuthenticatedUser actor) {
        Examination source = findExaminationOrThrow(id);
        String baseSlug = source.getSlug() + "-copy";
        String candidateSlug = baseSlug;
        int suffix = 2;
        while (examinationRepository.existsBySlugIgnoreCase(candidateSlug)) {
            candidateSlug = baseSlug + "-" + suffix;
            suffix++;
        }

        Examination copy = new Examination();
        copy.setSlug(candidateSlug);
        copy.setTitle(source.getTitle() + " (Copy)");
        copy.setTamilTitle(source.getTamilTitle());
        copy.setShortCode(source.getShortCode());
        copy.setCategory(source.getCategory());
        copy.setRecruitingBody(source.getRecruitingBody());
        copy.setLevel(source.getLevel());
        copy.setSummary(source.getSummary());
        copy.setEligibilitySummary(source.getEligibilitySummary());
        copy.setAgeLimitSummary(source.getAgeLimitSummary());
        copy.setRecruitmentStatus(RecruitmentStatus.UPCOMING.getValue());
        copy.setEditorialStatus(EditorialStatus.DRAFT.getValue());
        copy.setApplicationDeadline(source.getApplicationDeadline());
        copy.setTentativeExamDate(source.getTentativeExamDate());
        copy.setOfficialWebsiteUrl(source.getOfficialWebsiteUrl());
        copy.setFeatured(false);
        copy.setCreatedByUserId(actor != null ? actor.getId() : null);
        copy.setUpdatedByUserId(actor != null ? actor.getId() : null);

        List<String> copiedStages = source.getSelectionStages().stream()
                .map(ExaminationSelectionStage::getStageLabel)
                .toList();
        replaceSelectionStages(copy, copiedStages, false);

        Examination saved = examinationRepository.save(copy);
        auditLogService.recordForActor(
                actor, "examination.duplicated", "examination", saved.getId(), saved.getTitle(),
                "Duplicated examination from '" + source.getTitle() + "' as draft"
        );
        return mapper.toExaminationResponse(saved);
    }

    @Transactional
    public ExaminationResponse transitionExaminationStatus(
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        Examination exam = findExaminationOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(exam.getEditorialStatus());
        EditorialStatus to = workflowService.parseEditorialStatus(request.nextStatus());
        workflowService.assertTransitionAllowed(from, to, actor, false);
        if (to == EditorialStatus.PUBLISHED) {
            workflowService.assertExaminationParentsPublished(exam.getCategory(), exam.getRecruitingBody());
        }

        exam.setEditorialStatus(to.getValue());
        exam.setUpdatedByUserId(actor != null ? actor.getId() : null);
        Examination saved = examinationRepository.save(exam);
        workflowService.recordReview("examination", saved.getId(), saved.getTitle(), from, to, request.comment(), actor);
        auditLogService.recordForActor(
                actor, "examination.status_changed", "examination", saved.getId(), saved.getTitle(),
                "Transitioned examination from " + from.getValue() + " to " + to.getValue()
        );
        return mapper.toExaminationResponse(saved);
    }

    @Transactional
    public ExaminationResponse archiveExamination(String id, AuthenticatedUser actor) {
        Examination exam = findExaminationOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(exam.getEditorialStatus());
        if (from == EditorialStatus.ARCHIVED) {
            return mapper.toExaminationResponse(exam);
        }
        workflowService.assertTransitionAllowed(from, EditorialStatus.ARCHIVED, actor, false);
        exam.setEditorialStatus(EditorialStatus.ARCHIVED.getValue());
        exam.setFeatured(false);
        exam.setUpdatedByUserId(actor != null ? actor.getId() : null);
        Examination saved = examinationRepository.save(exam);
        workflowService.recordReview("examination", saved.getId(), saved.getTitle(), from, EditorialStatus.ARCHIVED, "Archived record.", actor);
        auditLogService.recordForActor(
                actor, "examination.archived", "examination", saved.getId(), saved.getTitle(),
                "Archived examination '" + saved.getTitle() + "'"
        );
        return mapper.toExaminationResponse(saved);
    }

    // ---------- Helpers ----------

    private void applyExaminationFields(
            Examination exam,
            ExaminationRequest request,
            String slug,
            Category category,
            RecruitingBody body,
            String level,
            RecruitmentStatus recruitmentStatus,
            EditorialStatus editorialStatus
    ) {
        exam.setSlug(slug);
        exam.setTitle(queryHelper.trimRequired(request.title(), "Examination title"));
        exam.setTamilTitle(queryHelper.trimRequired(request.tamilTitle(), "Tamil title"));
        exam.setShortCode(queryHelper.trimRequired(request.shortCode(), "Short code").toUpperCase(Locale.ROOT));
        exam.setCategory(category);
        exam.setRecruitingBody(body);
        exam.setLevel(level);
        exam.setSummary(queryHelper.trimRequired(request.summary(), "Summary"));
        exam.setEligibilitySummary(queryHelper.trimRequired(request.eligibilitySummary(), "Eligibility summary"));
        exam.setAgeLimitSummary(queryHelper.trimRequired(request.ageLimitSummary(), "Age limit summary"));
        exam.setRecruitmentStatus(recruitmentStatus.getValue());
        exam.setEditorialStatus(editorialStatus.getValue());
        exam.setApplicationDeadline(request.applicationDeadline());
        exam.setTentativeExamDate(request.tentativeExamDate());
        exam.setOfficialWebsiteUrl(queryHelper.trimRequired(request.officialWebsiteUrl(), "Official website URL"));
        exam.setFeatured(request.featured());
    }

    private void replaceSelectionStages(Examination exam, List<String> stageLabels, boolean flushFirst) {
        if (flushFirst) {
            exam.getSelectionStages().clear();
            examinationRepository.flush();
        } else {
            exam.getSelectionStages().clear();
        }
        int order = 1;
        for (String label : stageLabels) {
            ExaminationSelectionStage stage = new ExaminationSelectionStage();
            stage.setId(UUID.randomUUID().toString());
            stage.setExamination(exam);
            stage.setStageOrder(order++);
            stage.setStageLabel(queryHelper.trimRequired(label, "Selection stage"));
            exam.getSelectionStages().add(stage);
        }
    }

    private RecruitmentStatus parseRecruitmentStatus(String raw) {
        try {
            return RecruitmentStatus.fromValue(raw);
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid recruitment status: " + raw);
        }
    }

    Category findCategoryOrThrow(String id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found: " + id));
    }

    RecruitingBody findRecruitingBodyOrThrow(String id) {
        return recruitingBodyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Recruiting body not found: " + id));
    }

    Examination findExaminationOrThrow(String id) {
        return examinationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Examination not found: " + id));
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
