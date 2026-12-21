package com.examthala.mapper;

import com.examthala.dto.cbt.AnswerOptionDto;
import com.examthala.dto.cbt.AttemptResponseDto;
import com.examthala.dto.cbt.MockTestResponse;
import com.examthala.dto.cbt.MockTestSectionDto;
import com.examthala.dto.cbt.PublicMockTestResponse;
import com.examthala.dto.cbt.PublicQuestionPayloadResponse;
import com.examthala.dto.cbt.QuestionIssueReportResponse;
import com.examthala.dto.cbt.QuestionMediaAttachmentDto;
import com.examthala.dto.cbt.QuestionResponse;
import com.examthala.dto.cbt.ReviewedQuestionItemDto;
import com.examthala.dto.cbt.SectionPerformanceDto;
import com.examthala.dto.cbt.SubjectPerformanceDto;
import com.examthala.dto.cbt.TestAttemptDto;
import com.examthala.dto.cbt.TestResultResponse;
import com.examthala.dto.cbt.TestVersionResponse;
import com.examthala.entity.AttemptResponseEntity;
import com.examthala.entity.MockTest;
import com.examthala.entity.Question;
import com.examthala.entity.QuestionIssueReport;
import com.examthala.entity.QuestionOption;
import com.examthala.entity.ResultReviewedQuestion;
import com.examthala.entity.ResultSectionPerformance;
import com.examthala.entity.ResultSubjectPerformance;
import com.examthala.entity.TestAttempt;
import com.examthala.entity.TestResult;
import com.examthala.entity.TestVersion;
import com.examthala.entity.TestVersionOptionSnapshot;
import com.examthala.entity.TestVersionQuestionSnapshot;
import com.examthala.entity.TestVersionSection;
import com.examthala.entity.TestVersionSectionQuestion;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Pure mapper converting Phase 4 CBT entities and immutable snapshots to DTOs.
 * Uses Jackson 3 JsonMapper for JSON column serialization/deserialization.
 */
@Component
public class CbtMapper {

    private static final String[] OPTION_LABELS = {"A", "B", "C", "D", "E", "F"};

    private final JsonMapper jsonMapper;

    public CbtMapper(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    public String writeJson(Object value) {
        if (value == null) {
            return null;
        }
        return jsonMapper.writeValueAsString(value);
    }

    public List<String> readStringList(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        return jsonMapper.readValue(json, new TypeReference<List<String>>() {});
    }

    public List<List<String>> readStringMatrix(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        return jsonMapper.readValue(json, new TypeReference<List<List<String>>>() {});
    }

    public List<AnswerOptionDto> readOptionList(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        return jsonMapper.readValue(json, new TypeReference<List<AnswerOptionDto>>() {});
    }

    public QuestionMediaAttachmentDto toMediaDto(
            String type,
            String label,
            String content,
            String tableHeadersJson,
            String tableRowsJson
    ) {
        if (type == null || type.isBlank()) {
            return null;
        }
        List<String> headers = readStringList(tableHeadersJson);
        List<List<String>> rows = readStringMatrix(tableRowsJson);
        return new QuestionMediaAttachmentDto(
                type,
                label != null ? label : "",
                content != null ? content : "",
                headers.isEmpty() ? null : headers,
                rows.isEmpty() ? null : rows
        );
    }

    public AnswerOptionDto toOptionDto(QuestionOption option) {
        return new AnswerOptionDto(
                option.getId(),
                option.getLabel(),
                option.getTextEn(),
                option.getTextTa()
        );
    }

    public QuestionResponse toQuestionResponse(Question question) {
        List<AnswerOptionDto> options = question.getOptions().stream()
                .sorted(Comparator.comparingInt(QuestionOption::getOptionOrder))
                .map(this::toOptionDto)
                .toList();

        return new QuestionResponse(
                question.getId(),
                question.getExamination() != null ? question.getExamination().getId() : null,
                question.getSubject(),
                question.getTopic(),
                question.getDifficulty(),
                question.getLanguage(),
                question.getSource(),
                question.getPdfImportJobId(),
                question.getSourcePageNumber(),
                question.getTextEn(),
                question.getTextTa(),
                options,
                question.getCorrectOptionId(),
                question.getExplanationEn(),
                question.getExplanationTa(),
                question.getMarks(),
                question.getNegativeMarks(),
                toMediaDto(
                        question.getMediaType(),
                        question.getMediaLabel(),
                        question.getMediaContent(),
                        question.getMediaTableHeadersJson(),
                        question.getMediaTableRowsJson()
                ),
                question.getVerificationStatus(),
                question.getDuplicateSimilarityPercent(),
                question.getExtractionWarning(),
                question.isArchived(),
                question.getUpdatedAt()
        );
    }

    /**
     * Converts a standalone Question (e.g. Daily Practice) to a key-stripped public payload.
     */
    public PublicQuestionPayloadResponse toPublicQuestionPayload(Question question, String sectionId) {
        List<AnswerOptionDto> options = question.getOptions().stream()
                .sorted(Comparator.comparingInt(QuestionOption::getOptionOrder))
                .map(this::toOptionDto)
                .toList();

        return new PublicQuestionPayloadResponse(
                question.getId(),
                sectionId,
                question.getSubject(),
                question.getTopic(),
                question.getDifficulty(),
                question.getLanguage(),
                question.getTextEn(),
                question.getTextTa(),
                options,
                question.getMarks(),
                question.getNegativeMarks(),
                toMediaDto(
                        question.getMediaType(),
                        question.getMediaLabel(),
                        question.getMediaContent(),
                        question.getMediaTableHeadersJson(),
                        question.getMediaTableRowsJson()
                )
        );
    }

    /**
     * Converts an immutable published question snapshot to a key-stripped public payload,
     * applying the attempt's persisted option order and relabelling A..F in display order.
     */
    public PublicQuestionPayloadResponse toPublicQuestionPayload(
            TestVersionQuestionSnapshot snapshot,
            List<String> optionOrder,
            BigDecimal effectiveMarks,
            BigDecimal effectiveNegativeMarks
    ) {
        Map<String, TestVersionOptionSnapshot> byOriginalOptionId = snapshot.getOptions().stream()
                .collect(Collectors.toMap(
                        TestVersionOptionSnapshot::getOriginalOptionId,
                        Function.identity(),
                        (a, b) -> a,
                        LinkedHashMap::new
                ));

        List<TestVersionOptionSnapshot> orderedSnapshots = new ArrayList<>();
        if (optionOrder != null && !optionOrder.isEmpty()) {
            for (String optId : optionOrder) {
                TestVersionOptionSnapshot matched = byOriginalOptionId.remove(optId);
                if (matched != null) {
                    orderedSnapshots.add(matched);
                }
            }
        }
        byOriginalOptionId.values().stream()
                .sorted(Comparator.comparingInt(TestVersionOptionSnapshot::getOptionOrder))
                .forEach(orderedSnapshots::add);

        List<AnswerOptionDto> publicOptions = new ArrayList<>(orderedSnapshots.size());
        for (int i = 0; i < orderedSnapshots.size(); i++) {
            TestVersionOptionSnapshot opt = orderedSnapshots.get(i);
            String label = i < OPTION_LABELS.length ? OPTION_LABELS[i] : String.valueOf(i + 1);
            publicOptions.add(new AnswerOptionDto(
                    opt.getOriginalOptionId(),
                    label,
                    opt.getTextEn(),
                    opt.getTextTa()
            ));
        }

        return new PublicQuestionPayloadResponse(
                snapshot.getQuestionId(),
                snapshot.getSectionId(),
                snapshot.getSubject(),
                snapshot.getTopic(),
                snapshot.getDifficulty(),
                snapshot.getLanguage(),
                snapshot.getTextEn(),
                snapshot.getTextTa(),
                publicOptions,
                effectiveMarks != null ? effectiveMarks : snapshot.getMarks(),
                effectiveNegativeMarks != null ? effectiveNegativeMarks : snapshot.getNegativeMarks(),
                toMediaDto(
                        snapshot.getMediaType(),
                        snapshot.getMediaLabel(),
                        snapshot.getMediaContent(),
                        snapshot.getMediaTableHeadersJson(),
                        snapshot.getMediaTableRowsJson()
                )
        );
    }

    public TestVersionResponse toTestVersionResponse(TestVersion version) {
        List<MockTestSectionDto> sections = version.getSections().stream()
                .sorted(Comparator.comparingInt(TestVersionSection::getSectionOrder))
                .map(section -> new MockTestSectionDto(
                        section.getId(),
                        section.getTitle(),
                        section.getSubject(),
                        section.getSectionQuestions().stream()
                                .sorted(Comparator.comparingInt(TestVersionSectionQuestion::getQuestionOrder))
                                .map(TestVersionSectionQuestion::getQuestionId)
                                .toList()
                ))
                .toList();

        return new TestVersionResponse(
                version.getId(),
                version.getMockTest().getId(),
                version.getVersionNumber(),
                version.getEditorialStatus(),
                version.isLockedByAttempts(),
                version.getAttemptCount(),
                version.getDurationMinutes(),
                version.isTimedModeSupported(),
                version.isUntimedModeSupported(),
                version.getMarksPerCorrect(),
                version.getNegativeMarkPerWrong(),
                version.isShuffleQuestions(),
                version.isShuffleOptions(),
                version.isAllowReattempt(),
                version.isAllowAnswerReview(),
                version.getScheduledPublishAt(),
                version.getAvailabilityStart(),
                version.getAvailabilityEnd(),
                sections,
                version.getCreatedAt(),
                version.getPublishedAt()
        );
    }

    public MockTestResponse toMockTestResponse(MockTest mockTest) {
        List<TestVersionResponse> versions = mockTest.getVersions().stream()
                .sorted(Comparator.comparing(TestVersion::getCreatedAt).reversed())
                .map(this::toTestVersionResponse)
                .toList();

        return new MockTestResponse(
                mockTest.getId(),
                mockTest.getSlug(),
                mockTest.getTitle(),
                mockTest.getTamilTitle(),
                mockTest.getDescription(),
                mockTest.getExamination() != null ? mockTest.getExamination().getId() : null,
                mockTest.getSubject(),
                mockTest.getTopic(),
                mockTest.getDifficulty(),
                mockTest.getLanguage(),
                mockTest.getTestType(),
                mockTest.getActiveVersionId(),
                mockTest.getPublishedVersionId(),
                versions,
                mockTest.getEditorialStatus(),
                mockTest.isFeatured(),
                mockTest.getUpdatedAt()
        );
    }

    public PublicMockTestResponse toPublicMockTestResponse(MockTest mockTest, TestVersion version) {
        List<PublicMockTestResponse.PublicSectionSummaryDto> sectionSummaries = version.getSections().stream()
                .sorted(Comparator.comparingInt(TestVersionSection::getSectionOrder))
                .map(sec -> new PublicMockTestResponse.PublicSectionSummaryDto(
                        sec.getId(),
                        sec.getTitle(),
                        sec.getSubject(),
                        sec.getSectionQuestions().size()
                ))
                .toList();

        int questionCount = sectionSummaries.stream()
                .mapToInt(PublicMockTestResponse.PublicSectionSummaryDto::questionCount)
                .sum();

        BigDecimal totalMarks = version.getMarksPerCorrect()
                .multiply(BigDecimal.valueOf(questionCount))
                .setScale(2, RoundingMode.HALF_UP);

        return new PublicMockTestResponse(
                mockTest.getId(),
                mockTest.getSlug(),
                mockTest.getTitle(),
                mockTest.getTamilTitle(),
                mockTest.getDescription(),
                mockTest.getExamination() != null ? mockTest.getExamination().getId() : null,
                mockTest.getSubject(),
                mockTest.getTopic(),
                mockTest.getDifficulty(),
                mockTest.getLanguage(),
                mockTest.getTestType(),
                mockTest.isFeatured(),
                version.getId(),
                version.getVersionNumber(),
                questionCount,
                version.getDurationMinutes(),
                version.isTimedModeSupported(),
                version.isUntimedModeSupported(),
                version.getMarksPerCorrect(),
                version.getNegativeMarkPerWrong(),
                totalMarks,
                version.isAllowReattempt(),
                version.isAllowAnswerReview(),
                version.getAvailabilityStart(),
                version.getAvailabilityEnd(),
                version.getPublishedAt(),
                sectionSummaries
        );
    }

    public AttemptResponseDto toAttemptResponseDto(AttemptResponseEntity entity) {
        return new AttemptResponseDto(
                entity.getQuestionId(),
                entity.getSelectedOptionId(),
                entity.getStatus(),
                entity.getTimeSpentSeconds(),
                readStringList(entity.getOptionOrderJson())
        );
    }

    public TestAttemptDto toTestAttemptDto(
            TestAttempt attempt,
            List<String> questionOrder,
            List<AttemptResponseEntity> responseEntities
    ) {
        Map<String, AttemptResponseDto> responseMap = new LinkedHashMap<>();
        for (AttemptResponseEntity entity : responseEntities) {
            responseMap.put(entity.getQuestionId(), toAttemptResponseDto(entity));
        }

        return new TestAttemptDto(
                attempt.getId(),
                attempt.getMockTestId(),
                attempt.getTestVersionId(),
                attempt.getMode(),
                attempt.getLanguage(),
                attempt.getStartedAt(),
                attempt.getDeadlineAt(),
                attempt.getSubmittedAt(),
                attempt.getSubmissionReason(),
                questionOrder,
                responseMap
        );
    }

    public TestResultResponse toTestResultResponse(
            TestResult result,
            MockTest mockTest,
            TestAttempt attempt,
            boolean allowAnswerReview,
            List<ResultSectionPerformance> sectionRows,
            List<ResultSubjectPerformance> subjectRows,
            List<String> weakSubjects,
            List<ResultReviewedQuestion> reviewedRows,
            Map<String, QuestionMediaAttachmentDto> mediaByQuestionId
    ) {
        Map<String, String> sectionTitleById = sectionRows.stream()
                .collect(Collectors.toMap(
                        ResultSectionPerformance::getSectionId,
                        ResultSectionPerformance::getSectionTitle,
                        (a, b) -> a
                ));

        List<SectionPerformanceDto> sectionBreakdown = sectionRows.stream()
                .sorted(Comparator.comparingInt(ResultSectionPerformance::getSectionOrder))
                .map(row -> new SectionPerformanceDto(
                        row.getSectionId(),
                        row.getSectionTitle(),
                        row.getTotalQuestions(),
                        row.getCorrectCount(),
                        row.getIncorrectCount(),
                        row.getUnattemptedCount(),
                        row.getScore(),
                        row.getMaxMarks(),
                        row.getAccuracyPercent()
                ))
                .toList();

        List<SubjectPerformanceDto> subjectBreakdown = subjectRows.stream()
                .sorted(Comparator.comparing(ResultSubjectPerformance::getSubject))
                .map(row -> new SubjectPerformanceDto(
                        row.getSubject(),
                        row.getTotalQuestions(),
                        row.getCorrectCount(),
                        row.getIncorrectCount(),
                        row.getUnattemptedCount(),
                        row.getAccuracyPercent()
                ))
                .toList();

        List<ReviewedQuestionItemDto> reviewedQuestions = allowAnswerReview
                ? reviewedRows.stream()
                        .sorted(Comparator.comparingInt(ResultReviewedQuestion::getQuestionNumber))
                        .map(row -> new ReviewedQuestionItemDto(
                                row.getQuestionId(),
                                row.getQuestionNumber(),
                                row.getSectionId(),
                                sectionTitleById.getOrDefault(row.getSectionId(), ""),
                                row.getSubject(),
                                row.getTopic(),
                                "",
                                row.getTextEn(),
                                row.getTextTa(),
                                row.getSelectedOptionId(),
                                row.getCorrectOptionId(),
                                "correct".equals(row.getOutcome()),
                                !"unattempted".equals(row.getOutcome()),
                                row.getMarksEarned(),
                                row.getExplanationEn(),
                                row.getExplanationTa(),
                                readOptionList(row.getOptionsJson()),
                                mediaByQuestionId != null && mediaByQuestionId.containsKey(row.getQuestionId())
                                        ? List.of(mediaByQuestionId.get(row.getQuestionId()))
                                        : List.of()
                        ))
                        .toList()
                : List.of();

        int attemptedCount = result.getCorrectCount() + result.getIncorrectCount();
        BigDecimal marksEarned = result.getFinalScore()
                .add(result.getNegativeMarksDeducted())
                .setScale(2, RoundingMode.HALF_UP);

        return new TestResultResponse(
                result.getAttemptId(),
                result.getAttemptId(),
                result.getMockTestId(),
                result.getTestVersionId(),
                mockTest != null ? mockTest.getTitle() : "",
                result.getMode(),
                attempt != null ? attempt.getSubmissionReason() : null,
                result.getTotalQuestions(),
                attemptedCount,
                result.getCorrectCount(),
                result.getIncorrectCount(),
                result.getUnattemptedCount(),
                result.getNegativeMarksDeducted(),
                marksEarned,
                result.getFinalScore(),
                result.getMaxMarks(),
                result.getAccuracyPercent(),
                result.getTimeTakenSeconds(),
                sectionBreakdown,
                subjectBreakdown,
                weakSubjects != null ? weakSubjects : List.of(),
                allowAnswerReview,
                reviewedQuestions,
                result.getCompletedAt()
        );
    }

    public QuestionIssueReportResponse toIssueReportResponse(QuestionIssueReport report) {
        return new QuestionIssueReportResponse(
                report.getId(),
                report.getQuestionId(),
                report.getMockTestId(),
                report.getTestVersionId(),
                report.getAttemptId(),
                report.getIssueCategory(),
                report.getDetails(),
                report.getStatus(),
                report.getResolutionNote(),
                report.getResolvedByUserId(),
                report.getReportedAt(),
                report.getUpdatedAt()
        );
    }

    public String optionLabelForIndex(int index) {
        return index >= 0 && index < OPTION_LABELS.length
                ? OPTION_LABELS[index]
                : String.valueOf(index + 1);
    }
}
