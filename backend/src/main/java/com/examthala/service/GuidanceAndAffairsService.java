package com.examthala.service;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.CurrentAffairsArticleRequest;
import com.examthala.dto.content.CurrentAffairsArticleResponse;
import com.examthala.dto.content.CutoffRecordRequest;
import com.examthala.dto.content.CutoffRecordResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.dto.content.PreparationRoadmapRequest;
import com.examthala.dto.content.PreparationRoadmapResponse;
import com.examthala.dto.content.PreparationStrategyRequest;
import com.examthala.dto.content.PreparationStrategyResponse;
import com.examthala.dto.content.RoadmapPhaseDto;
import com.examthala.entity.CurrentAffairsArticle;
import com.examthala.entity.CurrentAffairsExamRelevance;
import com.examthala.entity.CurrentAffairsParagraph;
import com.examthala.entity.CurrentAffairsTakeaway;
import com.examthala.entity.CutoffRecord;
import com.examthala.entity.EditorialStatus;
import com.examthala.entity.Examination;
import com.examthala.entity.PreparationRoadmap;
import com.examthala.entity.PreparationStrategy;
import com.examthala.entity.RoadmapPhase;
import com.examthala.entity.RoadmapPhaseObjective;
import com.examthala.entity.RoadmapPhaseResource;
import com.examthala.entity.StrategyTactic;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ConflictException;
import com.examthala.exception.ForbiddenException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.mapper.ContentMapper;
import com.examthala.repository.CurrentAffairsArticleRepository;
import com.examthala.repository.CutoffRecordRepository;
import com.examthala.repository.PreparationRoadmapRepository;
import com.examthala.repository.PreparationStrategyRepository;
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
 * Admin CRUD, safe archive / hard delete (cutoff records only, matching frontend deleteCutoff),
 * filtering, and editorial transitions for Roadmaps, Strategies, Cutoffs, and Current Affairs.
 */
@Service
public class GuidanceAndAffairsService {

    private static final Set<String> VALID_EDITORIAL = Set.of(
            "draft", "pending_review", "changes_requested", "approved", "published", "rejected", "archived"
    );

    private static final Map<String, String> ROADMAP_SORTS = Map.of(
            "title", "title",
            "totalDurationWeeks", "totalDurationWeeks",
            "updatedAt", "updatedAt",
            "editorialStatus", "editorialStatus"
    );
    private static final Map<String, String> STRATEGY_SORTS = Map.of(
            "title", "title",
            "focusArea", "focusArea",
            "updatedAt", "updatedAt",
            "editorialStatus", "editorialStatus"
    );
    private static final Map<String, String> CUTOFF_SORTS = Map.of(
            "cycleYear", "cycleYear",
            "stage", "stage",
            "categoryLabel", "categoryLabel",
            "cutoffMarks", "cutoffMarks",
            "updatedAt", "updatedAt",
            "editorialStatus", "editorialStatus"
    );
    private static final Map<String, String> AFFAIRS_SORTS = Map.of(
            "publishedDate", "publishedDate",
            "title", "title",
            "topic", "topic",
            "updatedAt", "updatedAt",
            "editorialStatus", "editorialStatus"
    );

    private final PreparationRoadmapRepository roadmapRepository;
    private final PreparationStrategyRepository strategyRepository;
    private final CutoffRecordRepository cutoffRepository;
    private final CurrentAffairsArticleRepository affairsRepository;
    private final TaxonomyAndExamService taxonomyAndExamService;
    private final EditorialWorkflowService workflowService;
    private final AuditLogService auditLogService;
    private final ContentMapper mapper;
    private final ContentQueryHelper queryHelper;

    public GuidanceAndAffairsService(
            PreparationRoadmapRepository roadmapRepository,
            PreparationStrategyRepository strategyRepository,
            CutoffRecordRepository cutoffRepository,
            CurrentAffairsArticleRepository affairsRepository,
            TaxonomyAndExamService taxonomyAndExamService,
            EditorialWorkflowService workflowService,
            AuditLogService auditLogService,
            ContentMapper mapper,
            ContentQueryHelper queryHelper
    ) {
        this.roadmapRepository = roadmapRepository;
        this.strategyRepository = strategyRepository;
        this.cutoffRepository = cutoffRepository;
        this.affairsRepository = affairsRepository;
        this.taxonomyAndExamService = taxonomyAndExamService;
        this.workflowService = workflowService;
        this.auditLogService = auditLogService;
        this.mapper = mapper;
        this.queryHelper = queryHelper;
    }

    // ---------- Preparation Roadmaps ----------

    @Transactional(readOnly = true)
    public PagedResponse<PreparationRoadmapResponse> listRoadmaps(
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
                page, size, sortBy, sortDir, ROADMAP_SORTS, "updatedAt", Sort.Direction.DESC
        );

        Specification<PreparationRoadmap> spec = (root, query, cb) -> {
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
                        cb.like(cb.lower(root.get("targetAudience")), pattern, '\\'),
                        cb.like(cb.lower(root.get("slug")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(roadmapRepository.findAll(spec, pageable).map(mapper::toPreparationRoadmapResponse));
    }

    @Transactional(readOnly = true)
    public PreparationRoadmapResponse getRoadmap(String id) {
        return mapper.toPreparationRoadmapResponse(findRoadmapOrThrow(id));
    }

    @Transactional
    public PreparationRoadmapResponse createRoadmap(PreparationRoadmapRequest request, AuthenticatedUser actor) {
        String slug = queryHelper.normalizeSlug(request.slug());
        if (roadmapRepository.existsBySlugIgnoreCase(slug)) {
            throw new ConflictException("A preparation roadmap with slug '" + slug + "' already exists.");
        }
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        EditorialStatus initialStatus = workflowService.resolveInitialStatus(request.editorialStatus(), actor, false);

        PreparationRoadmap roadmap = new PreparationRoadmap();
        roadmap.setSlug(slug);
        roadmap.setExamination(exam);
        roadmap.setTitle(queryHelper.trimRequired(request.title(), "Roadmap title"));
        roadmap.setTotalDurationWeeks(request.totalDurationWeeks());
        roadmap.setTargetAudience(queryHelper.trimRequired(request.targetAudience(), "Target audience"));
        roadmap.setSummary(queryHelper.trimRequired(request.summary(), "Summary"));
        roadmap.setEditorialStatus(initialStatus.getValue());
        roadmap.setCreatedByUserId(actor != null ? actor.getId() : null);
        roadmap.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceRoadmapPhases(roadmap, request.phases(), false);

        PreparationRoadmap saved = roadmapRepository.save(roadmap);
        auditLogService.recordForActor(
                actor, "roadmap.created", "roadmap", saved.getId(), saved.getTitle(),
                "Created roadmap '" + saved.getTitle() + "'"
        );
        return mapper.toPreparationRoadmapResponse(saved);
    }

    @Transactional
    public PreparationRoadmapResponse updateRoadmap(String id, PreparationRoadmapRequest request, AuthenticatedUser actor) {
        PreparationRoadmap roadmap = findRoadmapOrThrow(id);
        String slug = queryHelper.normalizeSlug(request.slug());
        if (roadmapRepository.existsBySlugIgnoreCaseAndIdNot(slug, id)) {
            throw new ConflictException("A preparation roadmap with slug '" + slug + "' already exists.");
        }
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        EditorialStatus current = workflowService.parseEditorialStatus(roadmap.getEditorialStatus());
        EditorialStatus next = workflowService.resolveUpdatedStatus(current, request.editorialStatus(), actor, false);
        if (next == EditorialStatus.PUBLISHED) {
            workflowService.assertPublishedParent(exam, "preparation roadmap");
        }

        roadmap.setSlug(slug);
        roadmap.setExamination(exam);
        roadmap.setTitle(queryHelper.trimRequired(request.title(), "Roadmap title"));
        roadmap.setTotalDurationWeeks(request.totalDurationWeeks());
        roadmap.setTargetAudience(queryHelper.trimRequired(request.targetAudience(), "Target audience"));
        roadmap.setSummary(queryHelper.trimRequired(request.summary(), "Summary"));
        roadmap.setEditorialStatus(next.getValue());
        roadmap.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceRoadmapPhases(roadmap, request.phases(), true);

        PreparationRoadmap saved = roadmapRepository.save(roadmap);
        if (next != current) {
            workflowService.recordReview("roadmap", saved.getId(), saved.getTitle(), current, next, "Updated via editor.", actor);
        }
        auditLogService.recordForActor(
                actor, "roadmap.updated", "roadmap", saved.getId(), saved.getTitle(),
                "Updated roadmap '" + saved.getTitle() + "'"
        );
        return mapper.toPreparationRoadmapResponse(saved);
    }

    @Transactional
    public PreparationRoadmapResponse transitionRoadmapStatus(
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        PreparationRoadmap roadmap = findRoadmapOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(roadmap.getEditorialStatus());
        EditorialStatus to = workflowService.parseEditorialStatus(request.nextStatus());
        workflowService.assertTransitionAllowed(from, to, actor, false);
        if (to == EditorialStatus.PUBLISHED) {
            workflowService.assertPublishedParent(roadmap.getExamination(), "preparation roadmap");
        }

        roadmap.setEditorialStatus(to.getValue());
        roadmap.setUpdatedByUserId(actor != null ? actor.getId() : null);
        PreparationRoadmap saved = roadmapRepository.save(roadmap);
        workflowService.recordReview("roadmap", saved.getId(), saved.getTitle(), from, to, request.comment(), actor);
        auditLogService.recordForActor(
                actor, "roadmap.status_changed", "roadmap", saved.getId(), saved.getTitle(),
                "Transitioned roadmap from " + from.getValue() + " to " + to.getValue()
        );
        return mapper.toPreparationRoadmapResponse(saved);
    }

    @Transactional
    public PreparationRoadmapResponse archiveRoadmap(String id, AuthenticatedUser actor) {
        PreparationRoadmap roadmap = findRoadmapOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(roadmap.getEditorialStatus());
        if (from == EditorialStatus.ARCHIVED) {
            return mapper.toPreparationRoadmapResponse(roadmap);
        }
        workflowService.assertTransitionAllowed(from, EditorialStatus.ARCHIVED, actor, false);
        roadmap.setEditorialStatus(EditorialStatus.ARCHIVED.getValue());
        roadmap.setUpdatedByUserId(actor != null ? actor.getId() : null);
        PreparationRoadmap saved = roadmapRepository.save(roadmap);
        workflowService.recordReview("roadmap", saved.getId(), saved.getTitle(), from, EditorialStatus.ARCHIVED, "Archived record.", actor);
        auditLogService.recordForActor(
                actor, "roadmap.archived", "roadmap", saved.getId(), saved.getTitle(),
                "Archived roadmap '" + saved.getTitle() + "'"
        );
        return mapper.toPreparationRoadmapResponse(saved);
    }

    // ---------- Preparation Strategies ----------

    @Transactional(readOnly = true)
    public PagedResponse<PreparationStrategyResponse> listStrategies(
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
                page, size, sortBy, sortDir, STRATEGY_SORTS, "updatedAt", Sort.Direction.DESC
        );

        Specification<PreparationStrategy> spec = (root, query, cb) -> {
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
                        cb.like(cb.lower(root.get("focusArea")), pattern, '\\'),
                        cb.like(cb.lower(root.get("slug")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(strategyRepository.findAll(spec, pageable).map(mapper::toPreparationStrategyResponse));
    }

    @Transactional(readOnly = true)
    public PreparationStrategyResponse getStrategy(String id) {
        return mapper.toPreparationStrategyResponse(findStrategyOrThrow(id));
    }

    @Transactional
    public PreparationStrategyResponse createStrategy(PreparationStrategyRequest request, AuthenticatedUser actor) {
        String slug = queryHelper.normalizeSlug(request.slug());
        if (strategyRepository.existsBySlugIgnoreCase(slug)) {
            throw new ConflictException("A preparation strategy with slug '" + slug + "' already exists.");
        }
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        EditorialStatus initialStatus = workflowService.resolveInitialStatus(request.editorialStatus(), actor, false);

        PreparationStrategy strategy = new PreparationStrategy();
        strategy.setSlug(slug);
        strategy.setExamination(exam);
        strategy.setTitle(queryHelper.trimRequired(request.title(), "Strategy title"));
        strategy.setFocusArea(queryHelper.trimRequired(request.focusArea(), "Focus area"));
        strategy.setSummary(queryHelper.trimRequired(request.summary(), "Summary"));
        strategy.setEditorialStatus(initialStatus.getValue());
        strategy.setCreatedByUserId(actor != null ? actor.getId() : null);
        strategy.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceStrategyTactics(strategy, request.tactics(), false);

        PreparationStrategy saved = strategyRepository.save(strategy);
        auditLogService.recordForActor(
                actor, "strategy.created", "strategy", saved.getId(), saved.getTitle(),
                "Created strategy '" + saved.getTitle() + "'"
        );
        return mapper.toPreparationStrategyResponse(saved);
    }

    @Transactional
    public PreparationStrategyResponse updateStrategy(String id, PreparationStrategyRequest request, AuthenticatedUser actor) {
        PreparationStrategy strategy = findStrategyOrThrow(id);
        String slug = queryHelper.normalizeSlug(request.slug());
        if (strategyRepository.existsBySlugIgnoreCaseAndIdNot(slug, id)) {
            throw new ConflictException("A preparation strategy with slug '" + slug + "' already exists.");
        }
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        EditorialStatus current = workflowService.parseEditorialStatus(strategy.getEditorialStatus());
        EditorialStatus next = workflowService.resolveUpdatedStatus(current, request.editorialStatus(), actor, false);
        if (next == EditorialStatus.PUBLISHED) {
            workflowService.assertPublishedParent(exam, "preparation strategy");
        }

        strategy.setSlug(slug);
        strategy.setExamination(exam);
        strategy.setTitle(queryHelper.trimRequired(request.title(), "Strategy title"));
        strategy.setFocusArea(queryHelper.trimRequired(request.focusArea(), "Focus area"));
        strategy.setSummary(queryHelper.trimRequired(request.summary(), "Summary"));
        strategy.setEditorialStatus(next.getValue());
        strategy.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceStrategyTactics(strategy, request.tactics(), true);

        PreparationStrategy saved = strategyRepository.save(strategy);
        if (next != current) {
            workflowService.recordReview("strategy", saved.getId(), saved.getTitle(), current, next, "Updated via editor.", actor);
        }
        auditLogService.recordForActor(
                actor, "strategy.updated", "strategy", saved.getId(), saved.getTitle(),
                "Updated strategy '" + saved.getTitle() + "'"
        );
        return mapper.toPreparationStrategyResponse(saved);
    }

    @Transactional
    public PreparationStrategyResponse transitionStrategyStatus(
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        PreparationStrategy strategy = findStrategyOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(strategy.getEditorialStatus());
        EditorialStatus to = workflowService.parseEditorialStatus(request.nextStatus());
        workflowService.assertTransitionAllowed(from, to, actor, false);
        if (to == EditorialStatus.PUBLISHED) {
            workflowService.assertPublishedParent(strategy.getExamination(), "preparation strategy");
        }

        strategy.setEditorialStatus(to.getValue());
        strategy.setUpdatedByUserId(actor != null ? actor.getId() : null);
        PreparationStrategy saved = strategyRepository.save(strategy);
        workflowService.recordReview("strategy", saved.getId(), saved.getTitle(), from, to, request.comment(), actor);
        auditLogService.recordForActor(
                actor, "strategy.status_changed", "strategy", saved.getId(), saved.getTitle(),
                "Transitioned strategy from " + from.getValue() + " to " + to.getValue()
        );
        return mapper.toPreparationStrategyResponse(saved);
    }

    @Transactional
    public PreparationStrategyResponse archiveStrategy(String id, AuthenticatedUser actor) {
        PreparationStrategy strategy = findStrategyOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(strategy.getEditorialStatus());
        if (from == EditorialStatus.ARCHIVED) {
            return mapper.toPreparationStrategyResponse(strategy);
        }
        workflowService.assertTransitionAllowed(from, EditorialStatus.ARCHIVED, actor, false);
        strategy.setEditorialStatus(EditorialStatus.ARCHIVED.getValue());
        strategy.setUpdatedByUserId(actor != null ? actor.getId() : null);
        PreparationStrategy saved = strategyRepository.save(strategy);
        workflowService.recordReview("strategy", saved.getId(), saved.getTitle(), from, EditorialStatus.ARCHIVED, "Archived record.", actor);
        auditLogService.recordForActor(
                actor, "strategy.archived", "strategy", saved.getId(), saved.getTitle(),
                "Archived strategy '" + saved.getTitle() + "'"
        );
        return mapper.toPreparationStrategyResponse(saved);
    }

    // ---------- Cutoff Records ----------

    @Transactional(readOnly = true)
    public PagedResponse<CutoffRecordResponse> listCutoffs(
            String examinationId,
            String cycleYear,
            String editorialStatus,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String examFilter = queryHelper.trimToNull(examinationId);
        String cycleFilter = queryHelper.trimToNull(cycleYear);
        String editorialFilter = queryHelper.normalizeFilter(editorialStatus, VALID_EDITORIAL, "editorialStatus");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, CUTOFF_SORTS, "cycleYear", Sort.Direction.DESC
        );

        Specification<CutoffRecord> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (examFilter != null) {
                predicates.add(cb.equal(root.get("examination").get("id"), examFilter));
            }
            if (cycleFilter != null) {
                predicates.add(cb.equal(root.get("cycleYear"), cycleFilter));
            }
            if (editorialFilter != null) {
                predicates.add(cb.equal(root.get("editorialStatus"), editorialFilter));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(cutoffRepository.findAll(spec, pageable).map(mapper::toCutoffRecordResponse));
    }

    @Transactional(readOnly = true)
    public CutoffRecordResponse getCutoff(String id) {
        return mapper.toCutoffRecordResponse(findCutoffOrThrow(id));
    }

    @Transactional
    public CutoffRecordResponse createCutoff(CutoffRecordRequest request, AuthenticatedUser actor) {
        validateCutoffMarks(request);
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        EditorialStatus initialStatus = workflowService.resolveInitialStatus(request.editorialStatus(), actor, false);

        CutoffRecord record = new CutoffRecord();
        applyCutoffFields(record, request, exam, initialStatus);
        record.setCreatedByUserId(actor != null ? actor.getId() : null);
        record.setUpdatedByUserId(actor != null ? actor.getId() : null);

        CutoffRecord saved = cutoffRepository.save(record);
        auditLogService.recordForActor(
                actor, "cutoff.created", "cutoff", saved.getId(), cutoffLabel(saved),
                "Created cutoff record '" + cutoffLabel(saved) + "'"
        );
        return mapper.toCutoffRecordResponse(saved);
    }

    @Transactional
    public CutoffRecordResponse updateCutoff(String id, CutoffRecordRequest request, AuthenticatedUser actor) {
        validateCutoffMarks(request);
        CutoffRecord record = findCutoffOrThrow(id);
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        EditorialStatus current = workflowService.parseEditorialStatus(record.getEditorialStatus());
        EditorialStatus next = workflowService.resolveUpdatedStatus(current, request.editorialStatus(), actor, false);
        if (next == EditorialStatus.PUBLISHED) {
            workflowService.assertPublishedParent(exam, "cutoff record");
        }

        applyCutoffFields(record, request, exam, next);
        record.setUpdatedByUserId(actor != null ? actor.getId() : null);

        CutoffRecord saved = cutoffRepository.save(record);
        if (next != current) {
            workflowService.recordReview("cutoff", saved.getId(), cutoffLabel(saved), current, next, "Updated via editor.", actor);
        }
        auditLogService.recordForActor(
                actor, "cutoff.updated", "cutoff", saved.getId(), cutoffLabel(saved),
                "Updated cutoff record '" + cutoffLabel(saved) + "'"
        );
        return mapper.toCutoffRecordResponse(saved);
    }

    @Transactional
    public CutoffRecordResponse transitionCutoffStatus(
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        CutoffRecord record = findCutoffOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(record.getEditorialStatus());
        EditorialStatus to = workflowService.parseEditorialStatus(request.nextStatus());
        workflowService.assertTransitionAllowed(from, to, actor, false);
        if (to == EditorialStatus.PUBLISHED) {
            workflowService.assertPublishedParent(record.getExamination(), "cutoff record");
        }

        record.setEditorialStatus(to.getValue());
        record.setUpdatedByUserId(actor != null ? actor.getId() : null);
        CutoffRecord saved = cutoffRepository.save(record);
        workflowService.recordReview("cutoff", saved.getId(), cutoffLabel(saved), from, to, request.comment(), actor);
        auditLogService.recordForActor(
                actor, "cutoff.status_changed", "cutoff", saved.getId(), cutoffLabel(saved),
                "Transitioned cutoff record from " + from.getValue() + " to " + to.getValue()
        );
        return mapper.toCutoffRecordResponse(saved);
    }

    /**
     * Hard delete for cutoff records matching existing frontend adminAdapter.deleteCutoff.
     */
    @Transactional
    public void deleteCutoff(String id, AuthenticatedUser actor) {
        CutoffRecord record = findCutoffOrThrow(id);
        if (EditorialStatus.PUBLISHED.getValue().equals(record.getEditorialStatus())
                && !workflowService.canApproveOrPublish(actor, false)) {
            throw new ForbiddenException(
                    "Deleting a published cutoff record requires approval permission."
            );
        }
        String label = cutoffLabel(record);
        cutoffRepository.delete(record);
        auditLogService.recordForActor(
                actor, "cutoff.deleted", "cutoff", id, label,
                "Deleted cutoff record '" + label + "'"
        );
    }

    // ---------- Current Affairs Articles ----------

    @Transactional(readOnly = true)
    public PagedResponse<CurrentAffairsArticleResponse> listCurrentAffairs(
            String q,
            String topic,
            String editorialStatus,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normalizedQuery = queryHelper.normalizeSearchQuery(q);
        String topicFilter = queryHelper.trimToNull(topic);
        String editorialFilter = queryHelper.normalizeFilter(editorialStatus, VALID_EDITORIAL, "editorialStatus");
        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, AFFAIRS_SORTS, "publishedDate", Sort.Direction.DESC
        );

        Specification<CurrentAffairsArticle> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (topicFilter != null) {
                predicates.add(cb.equal(cb.lower(root.get("topic")), topicFilter.toLowerCase()));
            }
            if (editorialFilter != null) {
                predicates.add(cb.equal(root.get("editorialStatus"), editorialFilter));
            }
            if (normalizedQuery != null) {
                String pattern = queryHelper.escapeLikePattern(normalizedQuery);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilTitle")), pattern, '\\'),
                        cb.like(cb.lower(root.get("topic")), pattern, '\\'),
                        cb.like(cb.lower(root.get("slug")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return toPaged(affairsRepository.findAll(spec, pageable).map(mapper::toCurrentAffairsArticleResponse));
    }

    @Transactional(readOnly = true)
    public CurrentAffairsArticleResponse getCurrentAffairs(String id) {
        return mapper.toCurrentAffairsArticleResponse(findCurrentAffairsOrThrow(id));
    }

    @Transactional
    public CurrentAffairsArticleResponse createCurrentAffairs(
            CurrentAffairsArticleRequest request,
            AuthenticatedUser actor
    ) {
        String slug = queryHelper.normalizeSlug(request.slug());
        if (affairsRepository.existsBySlugIgnoreCase(slug)) {
            throw new ConflictException("A current affairs article with slug '" + slug + "' already exists.");
        }
        EditorialStatus initialStatus = workflowService.resolveInitialStatus(request.editorialStatus(), actor, false);

        CurrentAffairsArticle article = new CurrentAffairsArticle();
        applyCurrentAffairsFields(article, request, slug, initialStatus);
        article.setCreatedByUserId(actor != null ? actor.getId() : null);
        article.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceCurrentAffairsChildren(article, request, false);

        CurrentAffairsArticle saved = affairsRepository.save(article);
        auditLogService.recordForActor(
                actor, "current_affairs.created", "current_affairs", saved.getId(), saved.getTitle(),
                "Created current affairs article '" + saved.getTitle() + "'"
        );
        return mapper.toCurrentAffairsArticleResponse(saved);
    }

    @Transactional
    public CurrentAffairsArticleResponse updateCurrentAffairs(
            String id,
            CurrentAffairsArticleRequest request,
            AuthenticatedUser actor
    ) {
        CurrentAffairsArticle article = findCurrentAffairsOrThrow(id);
        String slug = queryHelper.normalizeSlug(request.slug());
        if (affairsRepository.existsBySlugIgnoreCaseAndIdNot(slug, id)) {
            throw new ConflictException("A current affairs article with slug '" + slug + "' already exists.");
        }
        EditorialStatus current = workflowService.parseEditorialStatus(article.getEditorialStatus());
        EditorialStatus next = workflowService.resolveUpdatedStatus(current, request.editorialStatus(), actor, false);

        applyCurrentAffairsFields(article, request, slug, next);
        article.setUpdatedByUserId(actor != null ? actor.getId() : null);
        replaceCurrentAffairsChildren(article, request, true);

        CurrentAffairsArticle saved = affairsRepository.save(article);
        if (next != current) {
            workflowService.recordReview("current_affairs", saved.getId(), saved.getTitle(), current, next, "Updated via editor.", actor);
        }
        auditLogService.recordForActor(
                actor, "current_affairs.updated", "current_affairs", saved.getId(), saved.getTitle(),
                "Updated current affairs article '" + saved.getTitle() + "'"
        );
        return mapper.toCurrentAffairsArticleResponse(saved);
    }

    @Transactional
    public CurrentAffairsArticleResponse transitionCurrentAffairsStatus(
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        CurrentAffairsArticle article = findCurrentAffairsOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(article.getEditorialStatus());
        EditorialStatus to = workflowService.parseEditorialStatus(request.nextStatus());
        workflowService.assertTransitionAllowed(from, to, actor, false);

        article.setEditorialStatus(to.getValue());
        article.setUpdatedByUserId(actor != null ? actor.getId() : null);
        CurrentAffairsArticle saved = affairsRepository.save(article);
        workflowService.recordReview("current_affairs", saved.getId(), saved.getTitle(), from, to, request.comment(), actor);
        auditLogService.recordForActor(
                actor, "current_affairs.status_changed", "current_affairs", saved.getId(), saved.getTitle(),
                "Transitioned current affairs article from " + from.getValue() + " to " + to.getValue()
        );
        return mapper.toCurrentAffairsArticleResponse(saved);
    }

    @Transactional
    public CurrentAffairsArticleResponse archiveCurrentAffairs(String id, AuthenticatedUser actor) {
        CurrentAffairsArticle article = findCurrentAffairsOrThrow(id);
        EditorialStatus from = workflowService.parseEditorialStatus(article.getEditorialStatus());
        if (from == EditorialStatus.ARCHIVED) {
            return mapper.toCurrentAffairsArticleResponse(article);
        }
        workflowService.assertTransitionAllowed(from, EditorialStatus.ARCHIVED, actor, false);
        article.setEditorialStatus(EditorialStatus.ARCHIVED.getValue());
        article.setUpdatedByUserId(actor != null ? actor.getId() : null);
        CurrentAffairsArticle saved = affairsRepository.save(article);
        workflowService.recordReview("current_affairs", saved.getId(), saved.getTitle(), from, EditorialStatus.ARCHIVED, "Archived record.", actor);
        auditLogService.recordForActor(
                actor, "current_affairs.archived", "current_affairs", saved.getId(), saved.getTitle(),
                "Archived current affairs article '" + saved.getTitle() + "'"
        );
        return mapper.toCurrentAffairsArticleResponse(saved);
    }

    // ---------- Helpers ----------

    private void replaceRoadmapPhases(PreparationRoadmap roadmap, List<RoadmapPhaseDto> phases, boolean flushFirst) {
        roadmap.getPhases().clear();
        if (flushFirst) {
            roadmapRepository.flush();
        }
        int phaseOrder = 1;
        for (RoadmapPhaseDto dto : phases) {
            RoadmapPhase phase = new RoadmapPhase();
            phase.setId(UUID.randomUUID().toString());
            phase.setRoadmap(roadmap);
            phase.setPhaseOrder(phaseOrder++);
            phase.setPhaseNumber(dto.phaseNumber());
            phase.setTitle(queryHelper.trimRequired(dto.title(), "Phase title"));
            phase.setDurationLabel(queryHelper.trimRequired(dto.durationLabel(), "Duration label"));

            int objOrder = 1;
            for (String objText : dto.objectives()) {
                RoadmapPhaseObjective obj = new RoadmapPhaseObjective();
                obj.setId(UUID.randomUUID().toString());
                obj.setPhase(phase);
                obj.setItemOrder(objOrder++);
                obj.setObjectiveText(queryHelper.trimRequired(objText, "Objective"));
                phase.getObjectives().add(obj);
            }

            int resOrder = 1;
            for (String resLabel : dto.recommendedResources()) {
                RoadmapPhaseResource res = new RoadmapPhaseResource();
                res.setId(UUID.randomUUID().toString());
                res.setPhase(phase);
                res.setItemOrder(resOrder++);
                res.setResourceLabel(queryHelper.trimRequired(resLabel, "Recommended resource"));
                phase.getRecommendedResources().add(res);
            }
            roadmap.getPhases().add(phase);
        }
    }

    private void replaceStrategyTactics(PreparationStrategy strategy, List<String> tactics, boolean flushFirst) {
        strategy.getTactics().clear();
        if (flushFirst) {
            strategyRepository.flush();
        }
        int order = 1;
        for (String tacticText : tactics) {
            StrategyTactic tactic = new StrategyTactic();
            tactic.setId(UUID.randomUUID().toString());
            tactic.setStrategy(strategy);
            tactic.setTacticOrder(order++);
            tactic.setTacticText(queryHelper.trimRequired(tacticText, "Tactic"));
            strategy.getTactics().add(tactic);
        }
    }

    private void validateCutoffMarks(CutoffRecordRequest request) {
        if (request.cutoffMarks() == null || request.maxMarks() == null) {
            throw new BadRequestException("Cutoff marks and max marks are required.");
        }
        if (request.cutoffMarks().compareTo(request.maxMarks()) > 0) {
            throw new BadRequestException("Cutoff marks cannot exceed maximum marks.");
        }
    }

    private void applyCutoffFields(
            CutoffRecord record,
            CutoffRecordRequest request,
            Examination exam,
            EditorialStatus editorialStatus
    ) {
        record.setExamination(exam);
        record.setCycleYear(queryHelper.trimRequired(request.cycleYear(), "Cycle year"));
        record.setStage(queryHelper.trimRequired(request.stage(), "Stage"));
        record.setCategoryLabel(queryHelper.trimRequired(request.categoryLabel(), "Category label"));
        record.setCutoffMarks(request.cutoffMarks());
        record.setMaxMarks(request.maxMarks());
        record.setIllustrative(request.isIllustrative());
        record.setNotes(queryHelper.trimRequired(request.notes(), "Notes"));
        record.setEditorialStatus(editorialStatus.getValue());
    }

    private String cutoffLabel(CutoffRecord record) {
        String examCode = record.getExamination() != null ? record.getExamination().getShortCode() : "Exam";
        return examCode + " " + record.getCycleYear() + " " + record.getStage() + " (" + record.getCategoryLabel() + ")";
    }

    private void applyCurrentAffairsFields(
            CurrentAffairsArticle article,
            CurrentAffairsArticleRequest request,
            String slug,
            EditorialStatus editorialStatus
    ) {
        article.setSlug(slug);
        article.setTitle(queryHelper.trimRequired(request.title(), "Article title"));
        article.setTamilTitle(queryHelper.trimRequired(request.tamilTitle(), "Tamil title"));
        article.setTopic(queryHelper.trimRequired(request.topic(), "Topic"));
        article.setPublishedDate(request.publishedDate());
        article.setReadTimeMinutes(request.readTimeMinutes());
        article.setSummary(queryHelper.trimRequired(request.summary(), "Summary"));
        article.setTamilSummary(queryHelper.trimToNull(request.tamilSummary()));
        article.setEditorialStatus(editorialStatus.getValue());
    }

    private void replaceCurrentAffairsChildren(
            CurrentAffairsArticle article,
            CurrentAffairsArticleRequest request,
            boolean flushFirst
    ) {
        article.getExamRelevance().clear();
        article.getBodyParagraphs().clear();
        article.getKeyTakeaways().clear();
        if (flushFirst) {
            affairsRepository.flush();
        }
        int relOrder = 1;
        for (String examLabel : request.examRelevance()) {
            CurrentAffairsExamRelevance rel = new CurrentAffairsExamRelevance();
            rel.setId(UUID.randomUUID().toString());
            rel.setArticle(article);
            rel.setItemOrder(relOrder++);
            rel.setExamLabel(queryHelper.trimRequired(examLabel, "Exam relevance label"));
            article.getExamRelevance().add(rel);
        }
        int paraOrder = 1;
        for (String paraText : request.bodyParagraphs()) {
            CurrentAffairsParagraph paragraph = new CurrentAffairsParagraph();
            paragraph.setId(UUID.randomUUID().toString());
            paragraph.setArticle(article);
            paragraph.setParagraphOrder(paraOrder++);
            paragraph.setBodyText(queryHelper.trimRequired(paraText, "Body paragraph"));
            article.getBodyParagraphs().add(paragraph);
        }
        int takeOrder = 1;
        for (String takeawayText : request.keyTakeaways()) {
            CurrentAffairsTakeaway takeaway = new CurrentAffairsTakeaway();
            takeaway.setId(UUID.randomUUID().toString());
            takeaway.setArticle(article);
            takeaway.setTakeawayOrder(takeOrder++);
            takeaway.setTakeawayText(queryHelper.trimRequired(takeawayText, "Key takeaway"));
            article.getKeyTakeaways().add(takeaway);
        }
    }

    PreparationRoadmap findRoadmapOrThrow(String id) {
        return roadmapRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Preparation roadmap not found: " + id));
    }

    PreparationStrategy findStrategyOrThrow(String id) {
        return strategyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Preparation strategy not found: " + id));
    }

    CutoffRecord findCutoffOrThrow(String id) {
        return cutoffRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Cutoff record not found: " + id));
    }

    CurrentAffairsArticle findCurrentAffairsOrThrow(String id) {
        return affairsRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Current affairs article not found: " + id));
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
