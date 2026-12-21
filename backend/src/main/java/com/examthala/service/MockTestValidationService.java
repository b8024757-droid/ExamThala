package com.examthala.service;

import com.examthala.dto.cbt.MockTestValidationReportResponse;
import com.examthala.entity.EditorialStatus;
import com.examthala.entity.Examination;
import com.examthala.entity.MockTest;
import com.examthala.entity.Question;
import com.examthala.entity.QuestionOption;
import com.examthala.entity.TestVersion;
import com.examthala.entity.TestVersionSection;
import com.examthala.entity.TestVersionSectionQuestion;
import com.examthala.repository.QuestionRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Authoritative server-side publication validator matching
 * src/utils/mockTestEngine.ts#validateMockTestForPublication.
 */
@Service
public class MockTestValidationService {

    private static final BigDecimal DUPLICATE_BLOCKING_THRESHOLD = BigDecimal.valueOf(75);
    private static final BigDecimal DUPLICATE_WARNING_THRESHOLD = BigDecimal.valueOf(50);

    private final QuestionRepository questionRepository;

    public MockTestValidationService(QuestionRepository questionRepository) {
        this.questionRepository = questionRepository;
    }

    @Transactional(readOnly = true)
    public MockTestValidationReportResponse validateForPublication(
            MockTest mockTest,
            TestVersion version,
            boolean checkParentPublished
    ) {
        List<String> blockingReasons = new ArrayList<>();
        List<String> warnings = new ArrayList<>();

        if (mockTest.getTitle() == null || mockTest.getTitle().isBlank()) {
            blockingReasons.add("Mock test title is missing.");
        }
        if (mockTest.getSlug() == null || mockTest.getSlug().isBlank()) {
            blockingReasons.add("Mock test slug is missing.");
        }

        if (checkParentPublished) {
            Examination exam = mockTest.getExamination();
            if (exam == null || !EditorialStatus.PUBLISHED.getValue().equals(exam.getEditorialStatus())) {
                blockingReasons.add("Parent examination must be published before publishing this mock test.");
            } else {
                if (exam.getCategory() == null
                        || !EditorialStatus.PUBLISHED.getValue().equals(exam.getCategory().getEditorialStatus())) {
                    blockingReasons.add("Parent examination category must be published before publishing this mock test.");
                }
                if (exam.getRecruitingBody() == null
                        || !EditorialStatus.PUBLISHED.getValue().equals(exam.getRecruitingBody().getEditorialStatus())) {
                    blockingReasons.add("Parent recruiting body must be published before publishing this mock test.");
                }
            }
        }

        if (!version.isTimedModeSupported() && !version.isUntimedModeSupported()) {
            blockingReasons.add("At least one attempt mode (timed or untimed) must be enabled.");
        }
        if (version.isTimedModeSupported() && version.getDurationMinutes() <= 0) {
            blockingReasons.add("Duration must be greater than 0 minutes when timed mode is enabled.");
        }
        if (version.getMarksPerCorrect() == null || version.getMarksPerCorrect().compareTo(BigDecimal.ZERO) <= 0) {
            blockingReasons.add("Marks per correct answer must be greater than 0.");
        }
        if (version.getNegativeMarkPerWrong() == null || version.getNegativeMarkPerWrong().compareTo(BigDecimal.ZERO) < 0) {
            blockingReasons.add("Negative mark per wrong answer cannot be negative.");
        }
        if (version.getAvailabilityStart() != null && version.getAvailabilityEnd() != null
                && version.getAvailabilityEnd().isBefore(version.getAvailabilityStart())) {
            blockingReasons.add("Availability end date/time cannot be before the availability start date/time.");
        }

        List<TestVersionSection> sections = version.getSections().stream()
                .sorted(Comparator.comparingInt(TestVersionSection::getSectionOrder))
                .toList();

        List<String> orderedQuestionIds = new ArrayList<>();
        for (TestVersionSection section : sections) {
            section.getSectionQuestions().stream()
                    .sorted(Comparator.comparingInt(TestVersionSectionQuestion::getQuestionOrder))
                    .map(TestVersionSectionQuestion::getQuestionId)
                    .forEach(orderedQuestionIds::add);
        }

        if (orderedQuestionIds.isEmpty()) {
            blockingReasons.add("This test version has zero assigned questions.");
        }

        Map<String, Question> questionsById = new HashMap<>();
        if (!orderedQuestionIds.isEmpty()) {
            questionRepository.findAllById(new HashSet<>(orderedQuestionIds))
                    .forEach(q -> questionsById.put(q.getId(), q));
        }

        Set<String> seenQuestionIds = new HashSet<>();
        int verifiedQuestions = 0;
        int missingAnswersCount = 0;
        int incompleteQuestionsCount = 0;
        int extractionErrorsCount = 0;
        int duplicateWarningsCount = 0;

        for (int i = 0; i < orderedQuestionIds.size(); i++) {
            String qId = orderedQuestionIds.get(i);
            String label = "Q" + (i + 1);

            if (!seenQuestionIds.add(qId)) {
                blockingReasons.add(label + " duplicates another question ID already assigned to this test version.");
                duplicateWarningsCount++;
                continue;
            }

            Question q = questionsById.get(qId);
            if (q == null) {
                incompleteQuestionsCount++;
                blockingReasons.add(label + " references a missing question record (" + qId + ").");
                continue;
            }
            if (q.isArchived()) {
                incompleteQuestionsCount++;
                blockingReasons.add(label + " is archived and cannot be included in a published test.");
            }
            if (q.getTextEn() == null || q.getTextEn().isBlank()) {
                incompleteQuestionsCount++;
                blockingReasons.add(label + " is missing English question text.");
            }

            long validOptionCount = q.getOptions().stream()
                    .filter(opt -> opt.getTextEn() != null && !opt.getTextEn().isBlank())
                    .count();
            if (validOptionCount < 2) {
                incompleteQuestionsCount++;
                blockingReasons.add(label + " has fewer than 2 valid answer options.");
            }

            boolean hasValidCorrectOption = q.getCorrectOptionId() != null
                    && !q.getCorrectOptionId().isBlank()
                    && q.getOptions().stream()
                            .map(QuestionOption::getId)
                            .anyMatch(optId -> optId.equals(q.getCorrectOptionId()));
            if (!hasValidCorrectOption) {
                missingAnswersCount++;
                blockingReasons.add(label + " is missing a valid correct answer key.");
            }

            boolean hasExtractionWarning = q.getExtractionWarning() != null && !q.getExtractionWarning().isBlank();
            if ("extraction_error".equals(q.getVerificationStatus()) || hasExtractionWarning) {
                extractionErrorsCount++;
                blockingReasons.add(label + " has an unresolved extraction error or warning.");
            }

            if ("verified".equals(q.getVerificationStatus())) {
                verifiedQuestions++;
            } else if (!"extraction_error".equals(q.getVerificationStatus()) && hasValidCorrectOption) {
                blockingReasons.add(label + " is not verified (current status: '" + q.getVerificationStatus() + "').");
            }

            BigDecimal dupPct = q.getDuplicateSimilarityPercent();
            if (dupPct != null) {
                if (dupPct.compareTo(DUPLICATE_BLOCKING_THRESHOLD) >= 0) {
                    duplicateWarningsCount++;
                    warnings.add(label + " has high duplicate similarity (" + dupPct.stripTrailingZeros().toPlainString() + "%).");
                    blockingReasons.add(label + " exceeds duplicate similarity blocking threshold (75%+).");
                } else if (dupPct.compareTo(DUPLICATE_WARNING_THRESHOLD) >= 0) {
                    duplicateWarningsCount++;
                    warnings.add(label + " has moderate duplicate similarity (" + dupPct.stripTrailingZeros().toPlainString() + "%).");
                }
            }

            if (q.getExplanationEn() == null || q.getExplanationEn().isBlank()) {
                warnings.add(label + " has no English explanation yet.");
            }
            if ("bilingual".equals(mockTest.getLanguage()) && (q.getTextTa() == null || q.getTextTa().isBlank())) {
                warnings.add(label + " is missing Tamil translation text for a bilingual mock test.");
            }
        }

        int totalQuestions = orderedQuestionIds.size();
        boolean isValidToPublish = blockingReasons.isEmpty()
                && totalQuestions > 0
                && verifiedQuestions == totalQuestions;

        return new MockTestValidationReportResponse(
                isValidToPublish,
                totalQuestions,
                verifiedQuestions,
                missingAnswersCount,
                incompleteQuestionsCount,
                extractionErrorsCount,
                duplicateWarningsCount,
                blockingReasons,
                warnings
        );
    }
}
