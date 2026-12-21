package com.examthala.service.pdf;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class QuestionDuplicateDetectorTest {

    private final QuestionDuplicateDetector detector = new QuestionDuplicateDetector();

    @Test
    void normalizesTamilUnicodeWithoutStrippingVowelSigns() {
        String normalized = detector.normalizeText("தமிழ்நாட்டின் தலைநகரம் எது?!");
        assertThat(normalized).isEqualTo("தமிழ்நாட்டின் தலைநகரம் எது");
    }

    @Test
    void flagsExactAndNearDuplicateQuestionsAboveThreshold() {
        var existing = List.of(
                new QuestionDuplicateDetector.CandidateRecord(
                        "q-1",
                        "Which Article guarantees equality before the law in India?",
                        List.of("Article 14", "Article 19", "Article 21", "Article 32")
                )
        );

        var match = detector.findBestMatch(
                "Which Article guarantees equality before law in India",
                List.of("Article 14", "Article 19", "Article 21", "Article 32"),
                existing
        );

        assertThat(match.matchedQuestionId()).isEqualTo("q-1");
        assertThat(match.similarityPercent()).isGreaterThanOrEqualTo(new BigDecimal("80.00"));
    }

    @Test
    void doesNotFlagUnrelatedQuestions() {
        var existing = List.of(
                new QuestionDuplicateDetector.CandidateRecord(
                        "q-1",
                        "Who founded the Maurya Empire?",
                        List.of("Ashoka", "Chandragupta Maurya", "Bindusara", "Harsha")
                )
        );

        var match = detector.findBestMatch(
                "What is the SI unit of electric current?",
                List.of("Volt", "Watt", "Ampere", "Ohm"),
                existing
        );

        assertThat(match.matchedQuestionId()).isNull();
        assertThat(match.similarityPercent()).isNull();
    }

    @Test
    void producesStableOrderIndependentFingerprintForOptions() {
        String f1 = detector.normalizeFingerprint("Capital of India?", List.of("Chennai", "New Delhi"));
        String f2 = detector.normalizeFingerprint("capital of india", List.of("New Delhi", "Chennai!"));
        assertThat(f1).isEqualTo(f2);
    }
}
