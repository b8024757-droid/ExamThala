package com.examthala.service;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.CategoryResponse;
import com.examthala.dto.content.CurrentAffairsArticleResponse;
import com.examthala.dto.content.CutoffRecordResponse;
import com.examthala.dto.content.ExamPatternResponse;
import com.examthala.dto.content.ExaminationResponse;
import com.examthala.dto.content.NotificationResponse;
import com.examthala.dto.content.PreparationRoadmapResponse;
import com.examthala.dto.content.PreparationStrategyResponse;
import com.examthala.dto.content.PublicHomepageResponse;
import com.examthala.dto.content.PublicSearchResponse;
import com.examthala.dto.content.RecruitingBodyResponse;
import com.examthala.dto.content.StudyResourceResponse;
import com.examthala.dto.content.SyllabusResponse;
import com.examthala.entity.CurrentAffairsArticle;
import com.examthala.entity.CutoffRecord;
import com.examthala.entity.EditorialStatus;
import com.examthala.entity.ExamPattern;
import com.examthala.entity.Examination;
import com.examthala.entity.Notification;
import com.examthala.entity.PreparationRoadmap;
import com.examthala.entity.PreparationStrategy;
import com.examthala.entity.StudyResource;
import com.examthala.entity.Syllabus;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.mapper.ContentMapper;
import com.examthala.repository.CategoryRepository;
import com.examthala.repository.CurrentAffairsArticleRepository;
import com.examthala.repository.CutoffRecordRepository;
import com.examthala.repository.ExamPatternRepository;
import com.examthala.repository.ExaminationRepository;
import com.examthala.repository.NotificationRepository;
import com.examthala.repository.PreparationRoadmapRepository;
import com.examthala.repository.PreparationStrategyRepository;
import com.examthala.repository.RecruitingBodyRepository;
import com.examthala.repository.StudyResourceRepository;
import com.examthala.repository.SyllabusRepository;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Read-only public portal service.
 * Enforces editorial_status = 'published' AND published parent-chain invariants on EVERY query
 * (listings, direct slug lookups, calendar, homepage aggregations, and global search).
 */
@Service
@Transactional(readOnly = true)
public class PublicContentService {

    private static final String PUBLISHED = EditorialStatus.PUBLISHED.getValue();
    private static final Set<String> VALID_JURISDICTIONS = Set.of("central", "state");
    private static final Set<String> VALID_LEVELS = Set.of("graduate", "higher_secondary", "diploma", "all_india");
    private static final Set<String> VALID_RECRUITMENT = Set.of("upcoming", "active", "closed", "completed", "cancelled");
    private static final Set<String> VALID_RESOURCE_TYPES = Set.of(
            "syllabus_guide", "textbook_notes", "pyq_archive", "formula_sheet", "bilingual_glossary"
    );

    private static final Map<String, String> EXAM_SORTS = Map.of(
            "title", "title",
            "applicationDeadline", "applicationDeadline",
            "tentativeExamDate", "tentativeExamDate",
            "updatedAt", "updatedAt"
    );
    private static final Map<String, String> NOTIFICATION_SORTS = Map.of(
            "publishedDate", "publishedDate",
            "applicationEndDate", "applicationEndDate",
            "examDate", "examDate"
    );
    private static final Map<String, String> RESOURCE_SORTS = Map.of(
            "publishedDate", "publishedDate",
            "title", "title"
    );

    private final CategoryRepository categoryRepository;
    private final RecruitingBodyRepository recruitingBodyRepository;
    private final ExaminationRepository examinationRepository;
    private final NotificationRepository notificationRepository;
    private final SyllabusRepository syllabusRepository;
    private final ExamPatternRepository examPatternRepository;
    private final StudyResourceRepository studyResourceRepository;
    private final PreparationRoadmapRepository roadmapRepository;
    private final PreparationStrategyRepository strategyRepository;
    private final CutoffRecordRepository cutoffRepository;
    private final CurrentAffairsArticleRepository affairsRepository;
    private final ContentMapper mapper;
    private final ContentQueryHelper queryHelper;

    public PublicContentService(
            CategoryRepository categoryRepository,
            RecruitingBodyRepository recruitingBodyRepository,
            ExaminationRepository examinationRepository,
            NotificationRepository notificationRepository,
            SyllabusRepository syllabusRepository,
            ExamPatternRepository examPatternRepository,
            StudyResourceRepository studyResourceRepository,
            PreparationRoadmapRepository roadmapRepository,
            PreparationStrategyRepository strategyRepository,
            CutoffRecordRepository cutoffRepository,
            CurrentAffairsArticleRepository affairsRepository,
            ContentMapper mapper,
            ContentQueryHelper queryHelper
    ) {
        this.categoryRepository = categoryRepository;
        this.recruitingBodyRepository = recruitingBodyRepository;
        this.examinationRepository = examinationRepository;
        this.notificationRepository = notificationRepository;
        this.syllabusRepository = syllabusRepository;
        this.examPatternRepository = examPatternRepository;
        this.studyResourceRepository = studyResourceRepository;
        this.roadmapRepository = roadmapRepository;
        this.strategyRepository = strategyRepository;
        this.cutoffRepository = cutoffRepository;
        this.affairsRepository = affairsRepository;
        this.mapper = mapper;
        this.queryHelper = queryHelper;
    }

    public PublicHomepageResponse getHomepage() {
        List<CategoryResponse> categories = listCategories();
        List<ExaminationResponse> featuredExams = listExaminations(null, null, null, null, true, 0, 6, "updatedAt", "desc").content();
        List<NotificationResponse> latestNotifications = listNotifications(null, null, null, null, 0, 6, "publishedDate", "desc").content();
        List<StudyResourceResponse> resources = listStudyResources(null, null, null, null, 0, 6, "publishedDate", "desc").content();
        List<PreparationRoadmapResponse> roadmaps = listRoadmaps(null, 0, 4).content();
        List<CurrentAffairsArticleResponse> affairs = listCurrentAffairs(null, null, 0, 4).content();

        return new PublicHomepageResponse(
                categories,
                featuredExams,
                latestNotifications,
                resources,
                roadmaps,
                affairs
        );
    }

    public List<CategoryResponse> listCategories() {
        return categoryRepository.findByEditorialStatusOrderByDisplayOrderAscNameAsc(PUBLISHED)
                .stream()
                .map(mapper::toCategoryResponse)
                .toList();
    }

    public List<RecruitingBodyResponse> listRecruitingBodies(String jurisdiction) {
        String jurFilter = queryHelper.normalizeFilter(jurisdiction, VALID_JURISDICTIONS, "jurisdiction");
        var rows = jurFilter != null
                ? recruitingBodyRepository.findByEditorialStatusAndJurisdictionOrderByAcronymAsc(PUBLISHED, jurFilter)
                : recruitingBodyRepository.findByEditorialStatusOrderByAcronymAsc(PUBLISHED);
        return rows.stream().map(mapper::toRecruitingBodyResponse).toList();
    }

    public PagedResponse<ExaminationResponse> listExaminations(
            String q,
            String categoryId,
            String level,
            String recruitmentStatus,
            Boolean featured,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String queryText = queryHelper.normalizeSearchQuery(q);
        String catFilter = queryHelper.trimToNull(categoryId);
        String levelFilter = queryHelper.normalizeFilter(level, VALID_LEVELS, "level");
        String recruitFilter = queryHelper.normalizeFilter(recruitmentStatus, VALID_RECRUITMENT, "recruitmentStatus");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, EXAM_SORTS, "updatedAt", Sort.Direction.DESC
        );

        Specification<Examination> spec = (root, query, cb) -> {
            Join<?, ?> category = root.join("category");
            Join<?, ?> body = root.join("recruitingBody");
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(category.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(body.get("editorialStatus"), PUBLISHED));

            if (catFilter != null) {
                predicates.add(cb.equal(category.get("id"), catFilter));
            }
            if (levelFilter != null) {
                predicates.add(cb.equal(root.get("level"), levelFilter));
            }
            if (recruitFilter != null) {
                predicates.add(cb.equal(root.get("recruitmentStatus"), recruitFilter));
            }
            if (featured != null) {
                predicates.add(cb.equal(root.get("featured"), featured));
            }
            if (queryText != null) {
                String pattern = queryHelper.escapeLikePattern(queryText);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilTitle")), pattern, '\\'),
                        cb.like(cb.lower(root.get("shortCode")), pattern, '\\'),
                        cb.like(cb.lower(root.get("summary")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(examinationRepository.findAll(spec, pageable).map(mapper::toExaminationResponse));
    }

    public ExaminationResponse getExaminationBySlug(String slug) {
        String normalized = queryHelper.normalizeSlug(slug);
        Examination exam = examinationRepository.findPublicBySlug(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("Examination not found."));
        return mapper.toExaminationResponse(exam);
    }

    public PagedResponse<NotificationResponse> listNotifications(
            String q,
            String examinationId,
            String categoryId,
            String recruitmentStatus,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String queryText = queryHelper.normalizeSearchQuery(q);
        String examFilter = queryHelper.trimToNull(examinationId);
        String catFilter = queryHelper.trimToNull(categoryId);
        String recruitFilter = queryHelper.normalizeFilter(recruitmentStatus, VALID_RECRUITMENT, "recruitmentStatus");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, NOTIFICATION_SORTS, "publishedDate", Sort.Direction.DESC
        );

        Specification<Notification> spec = (root, query, cb) -> {
            Join<?, ?> exam = root.join("examination");
            Join<?, ?> category = root.join("category");
            Join<?, ?> body = root.join("recruitingBody");
            Join<?, ?> examCat = exam.join("category");
            Join<?, ?> examBody = exam.join("recruitingBody");

            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(exam.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(category.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(body.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examCat.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examBody.get("editorialStatus"), PUBLISHED));

            if (examFilter != null) {
                predicates.add(cb.equal(exam.get("id"), examFilter));
            }
            if (catFilter != null) {
                predicates.add(cb.equal(category.get("id"), catFilter));
            }
            if (recruitFilter != null) {
                predicates.add(cb.equal(root.get("recruitmentStatus"), recruitFilter));
            }
            if (queryText != null) {
                String pattern = queryHelper.escapeLikePattern(queryText);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilTitle")), pattern, '\\'),
                        cb.like(cb.lower(root.get("summary")), pattern, '\\'),
                        cb.like(cb.lower(root.get("cycleYear")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(notificationRepository.findAll(spec, pageable).map(mapper::toNotificationResponse));
    }

    public NotificationResponse getNotificationBySlug(String slug) {
        String normalized = queryHelper.normalizeSlug(slug);
        Notification notification = notificationRepository.findPublicBySlug(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found."));
        return mapper.toNotificationResponse(notification);
    }

    public List<NotificationResponse> getExamCalendar() {
        return notificationRepository.findPublicCalendarEntries()
                .stream()
                .map(mapper::toNotificationResponse)
                .toList();
    }

    public PagedResponse<SyllabusResponse> listSyllabi(String q, String examinationId, int page, int size) {
        String queryText = queryHelper.normalizeSearchQuery(q);
        String examFilter = queryHelper.trimToNull(examinationId);
        Pageable pageable = PageRequest.of(
                Math.max(0, page),
                clampSize(size),
                Sort.by(Sort.Direction.ASC, "title")
        );

        Specification<Syllabus> spec = (root, query, cb) -> {
            Join<?, ?> exam = root.join("examination");
            Join<?, ?> examCat = exam.join("category");
            Join<?, ?> examBody = exam.join("recruitingBody");

            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(exam.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examCat.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examBody.get("editorialStatus"), PUBLISHED));

            if (examFilter != null) {
                predicates.add(cb.equal(exam.get("id"), examFilter));
            }
            if (queryText != null) {
                String pattern = queryHelper.escapeLikePattern(queryText);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("stage")), pattern, '\\'),
                        cb.like(cb.lower(root.get("overview")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(syllabusRepository.findAll(spec, pageable).map(mapper::toSyllabusResponse));
    }

    public SyllabusResponse getSyllabusBySlug(String slug) {
        String normalized = queryHelper.normalizeSlug(slug);
        Syllabus syllabus = syllabusRepository.findPublicBySlug(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("Syllabus not found."));
        return mapper.toSyllabusResponse(syllabus);
    }

    public List<ExamPatternResponse> listExamPatterns(String examinationId) {
        String examFilter = queryHelper.trimToNull(examinationId);
        Specification<ExamPattern> spec = (root, query, cb) -> {
            Join<?, ?> exam = root.join("examination");
            Join<?, ?> examCat = exam.join("category");
            Join<?, ?> examBody = exam.join("recruitingBody");

            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(exam.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examCat.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examBody.get("editorialStatus"), PUBLISHED));
            if (examFilter != null) {
                predicates.add(cb.equal(exam.get("id"), examFilter));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return examPatternRepository.findAll(spec, Sort.by(Sort.Direction.ASC, "title"))
                .stream()
                .map(mapper::toExamPatternResponse)
                .toList();
    }

    public PagedResponse<StudyResourceResponse> listStudyResources(
            String q,
            String examinationId,
            String categoryId,
            String resourceType,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String queryText = queryHelper.normalizeSearchQuery(q);
        String examFilter = queryHelper.trimToNull(examinationId);
        String catFilter = queryHelper.trimToNull(categoryId);
        String typeFilter = queryHelper.normalizeFilter(resourceType, VALID_RESOURCE_TYPES, "resourceType");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, RESOURCE_SORTS, "publishedDate", Sort.Direction.DESC
        );

        Specification<StudyResource> spec = (root, query, cb) -> {
            Join<?, ?> exam = root.join("examination");
            Join<?, ?> category = root.join("category");
            Join<?, ?> examCat = exam.join("category");
            Join<?, ?> examBody = exam.join("recruitingBody");

            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(exam.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(category.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examCat.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examBody.get("editorialStatus"), PUBLISHED));

            if (examFilter != null) {
                predicates.add(cb.equal(exam.get("id"), examFilter));
            }
            if (catFilter != null) {
                predicates.add(cb.equal(category.get("id"), catFilter));
            }
            if (typeFilter != null) {
                predicates.add(cb.equal(root.get("resourceType"), typeFilter));
            }
            if (queryText != null) {
                String pattern = queryHelper.escapeLikePattern(queryText);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilTitle")), pattern, '\\'),
                        cb.like(cb.lower(root.get("subject")), pattern, '\\'),
                        cb.like(cb.lower(root.get("summary")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(studyResourceRepository.findAll(spec, pageable).map(mapper::toStudyResourceResponse));
    }

    public StudyResourceResponse getStudyResourceBySlug(String slug) {
        String normalized = queryHelper.normalizeSlug(slug);
        StudyResource resource = studyResourceRepository.findPublicBySlug(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("Study resource not found."));
        return mapper.toStudyResourceResponse(resource);
    }

    public PagedResponse<PreparationRoadmapResponse> listRoadmaps(String examinationId, int page, int size) {
        String examFilter = queryHelper.trimToNull(examinationId);
        Pageable pageable = PageRequest.of(
                Math.max(0, page),
                clampSize(size),
                Sort.by(Sort.Direction.ASC, "title")
        );

        Specification<PreparationRoadmap> spec = (root, query, cb) -> {
            Join<?, ?> exam = root.join("examination");
            Join<?, ?> examCat = exam.join("category");
            Join<?, ?> examBody = exam.join("recruitingBody");

            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(exam.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examCat.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examBody.get("editorialStatus"), PUBLISHED));
            if (examFilter != null) {
                predicates.add(cb.equal(exam.get("id"), examFilter));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(roadmapRepository.findAll(spec, pageable).map(mapper::toPreparationRoadmapResponse));
    }

    public PreparationRoadmapResponse getRoadmapBySlug(String slug) {
        String normalized = queryHelper.normalizeSlug(slug);
        PreparationRoadmap roadmap = roadmapRepository.findPublicBySlug(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("Preparation roadmap not found."));
        return mapper.toPreparationRoadmapResponse(roadmap);
    }

    public PagedResponse<PreparationStrategyResponse> listStrategies(String examinationId, int page, int size) {
        String examFilter = queryHelper.trimToNull(examinationId);
        Pageable pageable = PageRequest.of(
                Math.max(0, page),
                clampSize(size),
                Sort.by(Sort.Direction.ASC, "title")
        );

        Specification<PreparationStrategy> spec = (root, query, cb) -> {
            Join<?, ?> exam = root.join("examination");
            Join<?, ?> examCat = exam.join("category");
            Join<?, ?> examBody = exam.join("recruitingBody");

            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(exam.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examCat.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examBody.get("editorialStatus"), PUBLISHED));
            if (examFilter != null) {
                predicates.add(cb.equal(exam.get("id"), examFilter));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(strategyRepository.findAll(spec, pageable).map(mapper::toPreparationStrategyResponse));
    }

    public PreparationStrategyResponse getStrategyBySlug(String slug) {
        String normalized = queryHelper.normalizeSlug(slug);
        PreparationStrategy strategy = strategyRepository.findPublicBySlug(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("Preparation strategy not found."));
        return mapper.toPreparationStrategyResponse(strategy);
    }

    public List<CutoffRecordResponse> listCutoffs(String examinationId, String cycleYear) {
        String examFilter = queryHelper.trimToNull(examinationId);
        String cycleFilter = queryHelper.trimToNull(cycleYear);

        Specification<CutoffRecord> spec = (root, query, cb) -> {
            Join<?, ?> exam = root.join("examination");
            Join<?, ?> examCat = exam.join("category");
            Join<?, ?> examBody = exam.join("recruitingBody");

            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(exam.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examCat.get("editorialStatus"), PUBLISHED));
            predicates.add(cb.equal(examBody.get("editorialStatus"), PUBLISHED));
            if (examFilter != null) {
                predicates.add(cb.equal(exam.get("id"), examFilter));
            }
            if (cycleFilter != null) {
                predicates.add(cb.equal(root.get("cycleYear"), cycleFilter));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return cutoffRepository.findAll(spec, Sort.by(Sort.Direction.DESC, "cycleYear"))
                .stream()
                .map(mapper::toCutoffRecordResponse)
                .toList();
    }

    public PagedResponse<CurrentAffairsArticleResponse> listCurrentAffairs(
            String topic,
            String q,
            int page,
            int size
    ) {
        String topicFilter = queryHelper.trimToNull(topic);
        String queryText = queryHelper.normalizeSearchQuery(q);
        Pageable pageable = PageRequest.of(
                Math.max(0, page),
                clampSize(size),
                Sort.by(Sort.Direction.DESC, "publishedDate")
        );

        Specification<CurrentAffairsArticle> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("editorialStatus"), PUBLISHED));
            if (topicFilter != null) {
                predicates.add(cb.equal(cb.lower(root.get("topic")), topicFilter.toLowerCase(Locale.ROOT)));
            }
            if (queryText != null) {
                String pattern = queryHelper.escapeLikePattern(queryText);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilTitle")), pattern, '\\'),
                        cb.like(cb.lower(root.get("topic")), pattern, '\\'),
                        cb.like(cb.lower(root.get("summary")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilSummary")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(affairsRepository.findAll(spec, pageable).map(mapper::toCurrentAffairsArticleResponse));
    }

    public CurrentAffairsArticleResponse getCurrentAffairsBySlug(String slug) {
        String normalized = queryHelper.normalizeSlug(slug);
        CurrentAffairsArticle article = affairsRepository.findBySlugAndEditorialStatus(normalized, PUBLISHED)
                .orElseThrow(() -> new ResourceNotFoundException("Current affairs article not found."));
        return mapper.toCurrentAffairsArticleResponse(article);
    }

    public PublicSearchResponse searchAll(String q, String type, int limit) {
        String queryText = queryHelper.normalizeSearchQuery(q);
        int safeLimit = limit <= 0 ? 10 : Math.min(limit, 30);
        if (queryText == null) {
            return new PublicSearchResponse("", List.of(), List.of(), List.of(), List.of(), List.of());
        }
        String typeFilter = type != null && !type.isBlank() ? type.trim().toLowerCase(Locale.ROOT) : "all";

        List<ExaminationResponse> exams = ("all".equals(typeFilter) || "examinations".equals(typeFilter))
                ? listExaminations(queryText, null, null, null, null, 0, safeLimit, "updatedAt", "desc").content()
                : List.of();
        List<NotificationResponse> notifications = ("all".equals(typeFilter) || "notifications".equals(typeFilter))
                ? listNotifications(queryText, null, null, null, 0, safeLimit, "publishedDate", "desc").content()
                : List.of();
        List<StudyResourceResponse> resources = ("all".equals(typeFilter) || "study_resources".equals(typeFilter))
                ? listStudyResources(queryText, null, null, null, 0, safeLimit, "publishedDate", "desc").content()
                : List.of();
        List<CurrentAffairsArticleResponse> affairs = ("all".equals(typeFilter) || "current_affairs".equals(typeFilter))
                ? listCurrentAffairs(null, queryText, 0, safeLimit).content()
                : List.of();
        List<SyllabusResponse> syllabi = ("all".equals(typeFilter) || "syllabi".equals(typeFilter))
                ? listSyllabi(queryText, null, 0, safeLimit).content()
                : List.of();

        return new PublicSearchResponse(queryText, exams, notifications, resources, affairs, syllabi);
    }

    private int clampSize(int size) {
        return size <= 0 ? ContentQueryHelper.DEFAULT_PAGE_SIZE : Math.min(size, ContentQueryHelper.MAX_PAGE_SIZE);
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
