package com.examthala.service.pdf;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * Computes normalized token-overlap (Jaccard) similarity across English and Tamil Unicode text
 * and answer options to flag potential duplicates without silently merging unrelated questions.
 */
@Component
public class QuestionDuplicateDetector {

    private static final Pattern NON_WORD_PRESERVING_INDIC =
            Pattern.compile("[^\\p{L}\\p{M}\\p{N}\\s]+");
    private static final Pattern MULTI_SPACE = Pattern.compile("\\s+");
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final BigDecimal FLAG_THRESHOLD = BigDecimal.valueOf(50);

    public String normalizeFingerprint(String stem, List<String> optionTexts) {
        StringBuilder sb = new StringBuilder();
        sb.append(normalizeText(stem));
        if (optionTexts != null && !optionTexts.isEmpty()) {
            optionTexts.stream()
                    .map(this::normalizeText)
                    .filter(s -> !s.isEmpty())
                    .sorted()
                    .forEach(s -> sb.append('|').append(s));
        }
        return sb.toString();
    }

    public String normalizeText(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        String cleaned = NON_WORD_PRESERVING_INDIC.matcher(raw.toLowerCase(Locale.ROOT)).replaceAll(" ");
        return MULTI_SPACE.matcher(cleaned).replaceAll(" ").trim();
    }

    public DuplicateMatch findBestMatch(
            String candidateStem,
            List<String> candidateOptions,
            Collection<CandidateRecord> existingRecords
    ) {
        Set<String> candidateTokens = tokenize(candidateStem, candidateOptions);
        if (candidateTokens.isEmpty() || existingRecords == null || existingRecords.isEmpty()) {
            return DuplicateMatch.none();
        }

        BigDecimal bestScore = BigDecimal.ZERO;
        String bestId = null;

        for (CandidateRecord record : existingRecords) {
            Set<String> otherTokens = tokenize(record.stem(), record.optionTexts());
            if (otherTokens.isEmpty()) {
                continue;
            }
            BigDecimal similarity = jaccardPercent(candidateTokens, otherTokens);
            if (similarity.compareTo(bestScore) > 0) {
                bestScore = similarity;
                bestId = record.id();
            }
        }

        if (bestScore.compareTo(FLAG_THRESHOLD) < 0) {
            return DuplicateMatch.none();
        }
        return new DuplicateMatch(bestScore, bestId);
    }

    public BigDecimal jaccardPercent(Set<String> a, Set<String> b) {
        if (a.isEmpty() || b.isEmpty()) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        int intersection = 0;
        Set<String> smaller = a.size() <= b.size() ? a : b;
        Set<String> larger = a.size() <= b.size() ? b : a;
        for (String token : smaller) {
            if (larger.contains(token)) {
                intersection++;
            }
        }
        int union = a.size() + b.size() - intersection;
        if (union <= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return BigDecimal.valueOf(intersection)
                .multiply(HUNDRED)
                .divide(BigDecimal.valueOf(union), 2, RoundingMode.HALF_UP);
    }

    private Set<String> tokenize(String stem, List<String> optionTexts) {
        Set<String> tokens = new HashSet<>();
        addTokens(tokens, stem);
        if (optionTexts != null) {
            for (String opt : optionTexts) {
                addTokens(tokens, opt);
            }
        }
        return tokens;
    }

    private void addTokens(Set<String> tokens, String raw) {
        String normalized = normalizeText(raw);
        if (normalized.isEmpty()) {
            return;
        }
        for (String part : normalized.split(" ")) {
            if (part.length() >= 2) {
                tokens.add(part);
            }
        }
    }

    public record CandidateRecord(String id, String stem, List<String> optionTexts) {}

    public record DuplicateMatch(BigDecimal similarityPercent, String matchedQuestionId) {
        public static DuplicateMatch none() {
            return new DuplicateMatch(null, null);
        }
    }
}
