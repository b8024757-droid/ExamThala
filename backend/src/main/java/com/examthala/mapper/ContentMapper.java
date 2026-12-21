package com.examthala.mapper;

import com.examthala.dto.content.AuditEntryResponse;
import com.examthala.dto.content.CategoryResponse;
import com.examthala.dto.content.CurrentAffairsArticleResponse;
import com.examthala.dto.content.CutoffRecordResponse;
import com.examthala.dto.content.EditorialReviewResponse;
import com.examthala.dto.content.ExamPatternPaperDto;
import com.examthala.dto.content.ExamPatternResponse;
import com.examthala.dto.content.ExaminationResponse;
import com.examthala.dto.content.ImportantLinkDto;
import com.examthala.dto.content.NotificationResponse;
import com.examthala.dto.content.PreparationRoadmapResponse;
import com.examthala.dto.content.PreparationStrategyResponse;
import com.examthala.dto.content.RecruitingBodyResponse;
import com.examthala.dto.content.RoadmapPhaseDto;
import com.examthala.dto.content.StudyResourceResponse;
import com.examthala.dto.content.SyllabusResponse;
import com.examthala.dto.content.SyllabusUnitDto;
import com.examthala.entity.AuditLog;
import com.examthala.entity.Category;
import com.examthala.entity.CurrentAffairsArticle;
import com.examthala.entity.CurrentAffairsExamRelevance;
import com.examthala.entity.CurrentAffairsParagraph;
import com.examthala.entity.CurrentAffairsTakeaway;
import com.examthala.entity.CutoffRecord;
import com.examthala.entity.EditorialReview;
import com.examthala.entity.ExamPattern;
import com.examthala.entity.ExamPatternPaper;
import com.examthala.entity.Examination;
import com.examthala.entity.ExaminationSelectionStage;
import com.examthala.entity.Notification;
import com.examthala.entity.NotificationImportantLink;
import com.examthala.entity.PreparationRoadmap;
import com.examthala.entity.PreparationStrategy;
import com.examthala.entity.RecruitingBody;
import com.examthala.entity.RoadmapPhase;
import com.examthala.entity.RoadmapPhaseObjective;
import com.examthala.entity.RoadmapPhaseResource;
import com.examthala.entity.StrategyTactic;
import com.examthala.entity.StudyResource;
import com.examthala.entity.StudyResourceHighlight;
import com.examthala.entity.Syllabus;
import com.examthala.entity.SyllabusUnit;
import com.examthala.entity.SyllabusUnitTopic;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Pure mapper converting Phase 3 JPA entities into camelCase DTOs aligned with src/types/models.ts.
 * Never exposes internal JPA entities, creator/updater user IDs, or security metadata.
 */
@Component
public class ContentMapper {

    public CategoryResponse toCategoryResponse(Category entity) {
        return new CategoryResponse(
                entity.getId(),
                entity.getSlug(),
                entity.getName(),
                entity.getTamilName(),
                entity.getDescription(),
                entity.getIconName(),
                entity.getDisplayOrder(),
                entity.getEditorialStatus(),
                entity.getUpdatedAt()
        );
    }

    public RecruitingBodyResponse toRecruitingBodyResponse(RecruitingBody entity) {
        return new RecruitingBodyResponse(
                entity.getId(),
                entity.getSlug(),
                entity.getAcronym(),
                entity.getName(),
                entity.getTamilName(),
                entity.getJurisdiction(),
                entity.getStateName(),
                entity.getOfficialPortalUrl(),
                entity.getEditorialStatus(),
                entity.getUpdatedAt()
        );
    }

    public ExaminationResponse toExaminationResponse(Examination entity) {
        List<String> stages = entity.getSelectionStages() == null
                ? List.of()
                : entity.getSelectionStages().stream()
                        .map(ExaminationSelectionStage::getStageLabel)
                        .toList();

        return new ExaminationResponse(
                entity.getId(),
                entity.getSlug(),
                entity.getTitle(),
                entity.getTamilTitle(),
                entity.getShortCode(),
                entity.getCategory() != null ? entity.getCategory().getId() : null,
                entity.getRecruitingBody() != null ? entity.getRecruitingBody().getId() : null,
                entity.getLevel(),
                entity.getSummary(),
                entity.getEligibilitySummary(),
                entity.getAgeLimitSummary(),
                stages,
                entity.getRecruitmentStatus(),
                entity.getEditorialStatus(),
                entity.getApplicationDeadline(),
                entity.getTentativeExamDate(),
                entity.getOfficialWebsiteUrl(),
                entity.isFeatured(),
                entity.getUpdatedAt()
        );
    }

    public NotificationResponse toNotificationResponse(Notification entity) {
        List<ImportantLinkDto> links = entity.getImportantLinks() == null
                ? List.of()
                : entity.getImportantLinks().stream()
                        .map(this::toImportantLinkDto)
                        .toList();

        return new NotificationResponse(
                entity.getId(),
                entity.getSlug(),
                entity.getExamination() != null ? entity.getExamination().getId() : null,
                entity.getCategory() != null ? entity.getCategory().getId() : null,
                entity.getRecruitingBody() != null ? entity.getRecruitingBody().getId() : null,
                entity.getTitle(),
                entity.getTamilTitle(),
                entity.getSummary(),
                entity.getCycleYear(),
                entity.getPublishedDate(),
                entity.getApplicationStartDate(),
                entity.getApplicationEndDate(),
                entity.getExamDate(),
                entity.getVacancySummary(),
                entity.getApplicationFeeSummary(),
                links,
                entity.getRecruitmentStatus(),
                entity.getEditorialStatus(),
                entity.isClosingSoon(),
                entity.getUpdatedAt()
        );
    }

    public ImportantLinkDto toImportantLinkDto(NotificationImportantLink link) {
        return new ImportantLinkDto(link.getLabel(), link.getUrl(), link.getNote());
    }

    public SyllabusResponse toSyllabusResponse(Syllabus entity) {
        List<SyllabusUnitDto> units = entity.getUnits() == null
                ? List.of()
                : entity.getUnits().stream()
                        .map(this::toSyllabusUnitDto)
                        .toList();

        return new SyllabusResponse(
                entity.getId(),
                entity.getSlug(),
                entity.getExamination() != null ? entity.getExamination().getId() : null,
                entity.getTitle(),
                entity.getStage(),
                entity.getLanguage(),
                entity.getOverview(),
                units,
                entity.getEditorialStatus(),
                entity.getUpdatedAt()
        );
    }

    public SyllabusUnitDto toSyllabusUnitDto(SyllabusUnit unit) {
        List<String> topics = unit.getTopics() == null
                ? List.of()
                : unit.getTopics().stream()
                        .map(SyllabusUnitTopic::getTopicText)
                        .toList();

        return new SyllabusUnitDto(
                unit.getId(),
                unit.getUnitNumber(),
                unit.getTitle(),
                unit.getTamilTitle(),
                topics,
                unit.getWeightageHint()
        );
    }

    public ExamPatternResponse toExamPatternResponse(ExamPattern entity) {
        List<ExamPatternPaperDto> papers = entity.getPapers() == null
                ? List.of()
                : entity.getPapers().stream()
                        .map(this::toExamPatternPaperDto)
                        .toList();

        return new ExamPatternResponse(
                entity.getId(),
                entity.getExamination() != null ? entity.getExamination().getId() : null,
                entity.getTitle(),
                entity.getStage(),
                papers,
                entity.getQualifyingNotes(),
                entity.getEditorialStatus(),
                entity.getUpdatedAt()
        );
    }

    public ExamPatternPaperDto toExamPatternPaperDto(ExamPatternPaper paper) {
        return new ExamPatternPaperDto(
                paper.getPaperName(),
                paper.getSubjects(),
                paper.getQuestionCount(),
                paper.getMaxMarks(),
                paper.getDurationMinutes(),
                paper.getNegativeMarking()
        );
    }

    public StudyResourceResponse toStudyResourceResponse(StudyResource entity) {
        List<String> highlights = entity.getHighlights() == null
                ? List.of()
                : entity.getHighlights().stream()
                        .map(StudyResourceHighlight::getHighlightText)
                        .toList();

        return new StudyResourceResponse(
                entity.getId(),
                entity.getSlug(),
                entity.getExamination() != null ? entity.getExamination().getId() : null,
                entity.getCategory() != null ? entity.getCategory().getId() : null,
                entity.getTitle(),
                entity.getTamilTitle(),
                entity.getResourceType(),
                entity.getSubject(),
                entity.getLanguage(),
                entity.getSummary(),
                highlights,
                entity.getPageCount(),
                entity.getPublishedDate(),
                entity.getEditorialStatus(),
                entity.getUpdatedAt()
        );
    }

    public PreparationRoadmapResponse toPreparationRoadmapResponse(PreparationRoadmap entity) {
        List<RoadmapPhaseDto> phases = entity.getPhases() == null
                ? List.of()
                : entity.getPhases().stream()
                        .map(this::toRoadmapPhaseDto)
                        .toList();

        return new PreparationRoadmapResponse(
                entity.getId(),
                entity.getSlug(),
                entity.getExamination() != null ? entity.getExamination().getId() : null,
                entity.getTitle(),
                entity.getTotalDurationWeeks(),
                entity.getTargetAudience(),
                entity.getSummary(),
                phases,
                entity.getEditorialStatus(),
                entity.getUpdatedAt()
        );
    }

    public RoadmapPhaseDto toRoadmapPhaseDto(RoadmapPhase phase) {
        List<String> objectives = phase.getObjectives() == null
                ? List.of()
                : phase.getObjectives().stream()
                        .map(RoadmapPhaseObjective::getObjectiveText)
                        .toList();
        List<String> resources = phase.getRecommendedResources() == null
                ? List.of()
                : phase.getRecommendedResources().stream()
                        .map(RoadmapPhaseResource::getResourceLabel)
                        .toList();

        return new RoadmapPhaseDto(
                phase.getId(),
                phase.getPhaseNumber(),
                phase.getTitle(),
                phase.getDurationLabel(),
                objectives,
                resources
        );
    }

    public PreparationStrategyResponse toPreparationStrategyResponse(PreparationStrategy entity) {
        List<String> tactics = entity.getTactics() == null
                ? List.of()
                : entity.getTactics().stream()
                        .map(StrategyTactic::getTacticText)
                        .toList();

        return new PreparationStrategyResponse(
                entity.getId(),
                entity.getSlug(),
                entity.getExamination() != null ? entity.getExamination().getId() : null,
                entity.getTitle(),
                entity.getFocusArea(),
                entity.getSummary(),
                tactics,
                entity.getEditorialStatus(),
                entity.getUpdatedAt()
        );
    }

    public CutoffRecordResponse toCutoffRecordResponse(CutoffRecord entity) {
        return new CutoffRecordResponse(
                entity.getId(),
                entity.getExamination() != null ? entity.getExamination().getId() : null,
                entity.getCycleYear(),
                entity.getStage(),
                entity.getCategoryLabel(),
                entity.getCutoffMarks(),
                entity.getMaxMarks(),
                entity.isIllustrative(),
                entity.getNotes(),
                entity.getEditorialStatus(),
                entity.getUpdatedAt()
        );
    }

    public CurrentAffairsArticleResponse toCurrentAffairsArticleResponse(CurrentAffairsArticle entity) {
        List<String> examRelevance = entity.getExamRelevance() == null
                ? List.of()
                : entity.getExamRelevance().stream()
                        .map(CurrentAffairsExamRelevance::getExamLabel)
                        .toList();
        List<String> bodyParagraphs = entity.getBodyParagraphs() == null
                ? List.of()
                : entity.getBodyParagraphs().stream()
                        .map(CurrentAffairsParagraph::getBodyText)
                        .toList();
        List<String> keyTakeaways = entity.getKeyTakeaways() == null
                ? List.of()
                : entity.getKeyTakeaways().stream()
                        .map(CurrentAffairsTakeaway::getTakeawayText)
                        .toList();

        return new CurrentAffairsArticleResponse(
                entity.getId(),
                entity.getSlug(),
                entity.getTitle(),
                entity.getTamilTitle(),
                entity.getTopic(),
                examRelevance,
                entity.getPublishedDate(),
                entity.getReadTimeMinutes(),
                entity.getSummary(),
                bodyParagraphs,
                entity.getTamilSummary(),
                keyTakeaways,
                entity.getEditorialStatus(),
                entity.getUpdatedAt()
        );
    }

    public EditorialReviewResponse toEditorialReviewResponse(EditorialReview entity) {
        return new EditorialReviewResponse(
                entity.getId(),
                entity.getEntityType(),
                entity.getEntityId(),
                entity.getEntityTitle(),
                entity.getFromStatus(),
                entity.getToStatus(),
                entity.getReviewComment(),
                entity.getReviewerUserId(),
                entity.getReviewerName(),
                entity.getReviewerRole(),
                entity.getCreatedAt()
        );
    }

    public AuditEntryResponse toAuditEntryResponse(AuditLog entity) {
        return new AuditEntryResponse(
                entity.getId(),
                entity.getActorName(),
                entity.getActorRole(),
                entity.getAction(),
                entity.getEntityType(),
                entity.getEntityTitle(),
                entity.getSummary(),
                entity.getCreatedAt()
        );
    }
}
