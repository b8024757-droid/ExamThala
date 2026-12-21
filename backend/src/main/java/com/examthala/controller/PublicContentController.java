package com.examthala.controller;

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
import com.examthala.service.PublicContentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Unauthenticated read-only public portal APIs.
 * Every endpoint strictly returns published records with published parent chains.
 */
@RestController
@RequestMapping("/api/v1/public")
@Tag(name = "Public Portal", description = "Read-only published-only content APIs for learners.")
public class PublicContentController {

    private final PublicContentService publicContentService;

    public PublicContentController(PublicContentService publicContentService) {
        this.publicContentService = publicContentService;
    }

    @GetMapping("/homepage")
    @Operation(summary = "Homepage aggregation of published categories, featured exams, notifications, resources, roadmaps, and current affairs")
    public PublicHomepageResponse getHomepage() {
        return publicContentService.getHomepage();
    }

    @GetMapping("/categories")
    @Operation(summary = "List published examination categories")
    public List<CategoryResponse> listCategories() {
        return publicContentService.listCategories();
    }

    @GetMapping("/recruiting-bodies")
    @Operation(summary = "List published recruiting bodies")
    public List<RecruitingBodyResponse> listRecruitingBodies(
            @RequestParam(required = false) String jurisdiction
    ) {
        return publicContentService.listRecruitingBodies(jurisdiction);
    }

    @GetMapping("/examinations")
    @Operation(summary = "List and filter published examinations")
    public PagedResponse<ExaminationResponse> listExaminations(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String categoryId,
            @RequestParam(required = false) String level,
            @RequestParam(required = false) String recruitmentStatus,
            @RequestParam(required = false) Boolean featured,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return publicContentService.listExaminations(
                q, categoryId, level, recruitmentStatus, featured, page, size, sortBy, sortDir
        );
    }

    @GetMapping("/examinations/{slug}")
    @Operation(summary = "Get a published examination by slug")
    public ExaminationResponse getExaminationBySlug(@PathVariable String slug) {
        return publicContentService.getExaminationBySlug(slug);
    }

    @GetMapping("/notifications")
    @Operation(summary = "List and filter published recruitment notifications")
    public PagedResponse<NotificationResponse> listNotifications(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String categoryId,
            @RequestParam(required = false) String recruitmentStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return publicContentService.listNotifications(
                q, examinationId, categoryId, recruitmentStatus, page, size, sortBy, sortDir
        );
    }

    @GetMapping("/notifications/{slug}")
    @Operation(summary = "Get a published notification by slug")
    public NotificationResponse getNotificationBySlug(@PathVariable String slug) {
        return publicContentService.getNotificationBySlug(slug);
    }

    @GetMapping("/exam-calendar")
    @Operation(summary = "List published notifications ordered for the public exam calendar")
    public List<NotificationResponse> getExamCalendar() {
        return publicContentService.getExamCalendar();
    }

    @GetMapping("/syllabi")
    @Operation(summary = "List published syllabi")
    public PagedResponse<SyllabusResponse> listSyllabi(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String examinationId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return publicContentService.listSyllabi(q, examinationId, page, size);
    }

    @GetMapping("/syllabi/{slug}")
    @Operation(summary = "Get a published syllabus by slug")
    public SyllabusResponse getSyllabusBySlug(@PathVariable String slug) {
        return publicContentService.getSyllabusBySlug(slug);
    }

    @GetMapping("/exam-patterns")
    @Operation(summary = "List published exam patterns")
    public List<ExamPatternResponse> listExamPatterns(
            @RequestParam(required = false) String examinationId
    ) {
        return publicContentService.listExamPatterns(examinationId);
    }

    @GetMapping("/study-resources")
    @Operation(summary = "List and filter published study resources")
    public PagedResponse<StudyResourceResponse> listStudyResources(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String categoryId,
            @RequestParam(required = false) String resourceType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return publicContentService.listStudyResources(
                q, examinationId, categoryId, resourceType, page, size, sortBy, sortDir
        );
    }

    @GetMapping("/study-resources/{slug}")
    @Operation(summary = "Get a published study resource by slug")
    public StudyResourceResponse getStudyResourceBySlug(@PathVariable String slug) {
        return publicContentService.getStudyResourceBySlug(slug);
    }

    @GetMapping("/roadmaps")
    @Operation(summary = "List published preparation roadmaps")
    public PagedResponse<PreparationRoadmapResponse> listRoadmaps(
            @RequestParam(required = false) String examinationId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return publicContentService.listRoadmaps(examinationId, page, size);
    }

    @GetMapping("/roadmaps/{slug}")
    @Operation(summary = "Get a published preparation roadmap by slug")
    public PreparationRoadmapResponse getRoadmapBySlug(@PathVariable String slug) {
        return publicContentService.getRoadmapBySlug(slug);
    }

    @GetMapping("/strategies")
    @Operation(summary = "List published preparation strategies")
    public PagedResponse<PreparationStrategyResponse> listStrategies(
            @RequestParam(required = false) String examinationId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return publicContentService.listStrategies(examinationId, page, size);
    }

    @GetMapping("/strategies/{slug}")
    @Operation(summary = "Get a published preparation strategy by slug")
    public PreparationStrategyResponse getStrategyBySlug(@PathVariable String slug) {
        return publicContentService.getStrategyBySlug(slug);
    }

    @GetMapping("/cutoffs")
    @Operation(summary = "List published cutoff records")
    public List<CutoffRecordResponse> listCutoffs(
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String cycleYear
    ) {
        return publicContentService.listCutoffs(examinationId, cycleYear);
    }

    @GetMapping("/current-affairs")
    @Operation(summary = "List published current affairs articles")
    public PagedResponse<CurrentAffairsArticleResponse> listCurrentAffairs(
            @RequestParam(required = false) String topic,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return publicContentService.listCurrentAffairs(topic, q, page, size);
    }

    @GetMapping("/current-affairs/{slug}")
    @Operation(summary = "Get a published current affairs article by slug")
    public CurrentAffairsArticleResponse getCurrentAffairsBySlug(@PathVariable String slug) {
        return publicContentService.getCurrentAffairsBySlug(slug);
    }

    @GetMapping("/search")
    @Operation(summary = "Global search across published examinations, notifications, study resources, current affairs, and syllabi")
    public PublicSearchResponse search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false, defaultValue = "all") String type,
            @RequestParam(defaultValue = "10") int limit
    ) {
        return publicContentService.searchAll(q, type, limit);
    }
}
