package com.examthala.service.pdf;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * Parses page-by-page extracted English and Tamil text into structured draft questions.
 * Never fabricates missing questions, options, or answer keys.
 * Every parsed question always starts without a correct answer (correctOptionId = null).
 */
@Component
public class PdfQuestionTextParser {

    private static final Pattern QUESTION_START_PATTERN = Pattern.compile(
            "^\\s*(?:(?:Q(?:uestion)?\\.?|கேள்வி)\\s*)?(\\d{1,4})\\s*[.):]\\s*(.+)$",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CHARACTER_CLASS
    );

    private static final Pattern OPTION_START_PATTERN = Pattern.compile(
            "^\\s*(?:\\(([A-Fa-fஅஆஇஈஉஊ])\\)|\\[([A-Fa-fஅஆஇஈஉஊ])\\]|([A-Fa-fஅஆஇஈஉஊ])[.)])\\s+(.+)$",
            Pattern.UNICODE_CHARACTER_CLASS
    );

    private static final Map<String, String> TAMIL_TO_LATIN_LABEL = Map.of(
            "அ", "A",
            "ஆ", "B",
            "இ", "C",
            "ஈ", "D",
            "உ", "E",
            "ஊ", "F"
    );

    private static final String[] STANDARD_LABELS = {"A", "B", "C", "D", "E", "F"};

    public List<ParsedQuestion> parse(List<PageText> pages, String languageSupport) {
        List<ParsedQuestion> results = new ArrayList<>();
        DraftBuilder current = null;
        int fallbackQuestionNumber = 1;

        for (PageText page : pages) {
            if (page.text() == null || page.text().isBlank()) {
                continue;
            }
            String[] lines = page.text().split("\\R");
            for (String rawLine : lines) {
                String line = rawLine.trim();
                if (line.isEmpty()) {
                    continue;
                }

                // Check option marker FIRST when already inside a question so lines like "A. ..." are not misread
                if (current != null) {
                    Matcher optMatcher = OPTION_START_PATTERN.matcher(line);
                    if (optMatcher.matches()) {
                        String rawLabel = firstNonNull(optMatcher.group(1), optMatcher.group(2), optMatcher.group(3));
                        String normalizedLabel = normalizeOptionLabel(rawLabel);
                        String optContent = optMatcher.group(4).trim();
                        current.startOption(normalizedLabel, optContent);
                        if (page.usedOcr()) {
                            current.usedOcr = true;
                        }
                        continue;
                    }
                }

                Matcher qMatcher = QUESTION_START_PATTERN.matcher(line);
                if (qMatcher.matches()) {
                    int parsedNum = safeParseInt(qMatcher.group(1), fallbackQuestionNumber);
                    String stemText = qMatcher.group(2).trim();
                    // Guard against short numeric bullets inside an option list that aren't real questions
                    if (stemText.length() >= 3) {
                        if (current != null) {
                            results.add(current.build(languageSupport));
                        }
                        current = new DraftBuilder(page.pageNumber(), parsedNum, stemText, page.usedOcr());
                        fallbackQuestionNumber = parsedNum + 1;
                        continue;
                    }
                }

                if (current != null) {
                    current.appendContinuation(line);
                    if (page.usedOcr()) {
                        current.usedOcr = true;
                    }
                }
            }
        }

        if (current != null) {
            results.add(current.build(languageSupport));
        }

        return results;
    }

    public static boolean containsTamil(String text) {
        if (text == null || text.isEmpty()) {
            return false;
        }
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c >= '\u0B80' && c <= '\u0BFF') {
                return true;
            }
        }
        return false;
    }

    public static boolean containsLatin(String text) {
        if (text == null || text.isEmpty()) {
            return false;
        }
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')) {
                return true;
            }
        }
        return false;
    }

    private String normalizeOptionLabel(String raw) {
        if (raw == null || raw.isBlank()) {
            return "A";
        }
        if (TAMIL_TO_LATIN_LABEL.containsKey(raw)) {
            return TAMIL_TO_LATIN_LABEL.get(raw);
        }
        return raw.toUpperCase(Locale.ROOT);
    }

    private String firstNonNull(String a, String b, String c) {
        if (a != null) return a;
        if (b != null) return b;
        return c;
    }

    private int safeParseInt(String raw, int fallback) {
        try {
            int val = Integer.parseInt(raw);
            return val >= 1 ? val : fallback;
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }

    public record PageText(int pageNumber, String text, boolean usedOcr) {}

    public record ParsedOption(String label, String textEn, String textTa) {}

    public record ParsedQuestion(
            int sourcePageNumber,
            int questionNumberInPaper,
            String textEn,
            String textTa,
            List<ParsedOption> options,
            String verificationStatus,
            String extractionWarning,
            boolean usedOcr
    ) {}

    private static final class DraftBuilder {
        final int sourcePageNumber;
        final int questionNumber;
        boolean usedOcr;
        final List<String> stemLines = new ArrayList<>();
        final Map<String, List<String>> optionLines = new LinkedHashMap<>();
        String activeOptionLabel = null;

        DraftBuilder(int sourcePageNumber, int questionNumber, String firstLine, boolean usedOcr) {
            this.sourcePageNumber = sourcePageNumber;
            this.questionNumber = questionNumber;
            this.usedOcr = usedOcr;
            this.stemLines.add(firstLine);
        }

        void startOption(String label, String text) {
            activeOptionLabel = label;
            optionLines.computeIfAbsent(label, k -> new ArrayList<>()).add(text);
        }

        void appendContinuation(String line) {
            if (activeOptionLabel != null) {
                optionLines.get(activeOptionLabel).add(line);
            } else {
                stemLines.add(line);
            }
        }

        ParsedQuestion build(String languageSupport) {
            StringBuilder enStem = new StringBuilder();
            StringBuilder taStem = new StringBuilder();
            StringBuilder combinedStem = new StringBuilder();

            for (String line : stemLines) {
                appendWithSpace(combinedStem, line);
                boolean hasTa = containsTamil(line);
                boolean hasEn = containsLatin(line);
                if (hasTa && !hasEn) {
                    appendWithSpace(taStem, line);
                } else if (hasTa) {
                    appendWithSpace(enStem, line);
                    appendWithSpace(taStem, line);
                } else {
                    appendWithSpace(enStem, line);
                }
            }

            // Ensure non-null textEn (column NOT NULL) even for Tamil-only questions
            String finalTextEn = enStem.length() > 0 ? enStem.toString() : combinedStem.toString();
            String finalTextTa = taStem.length() > 0 ? taStem.toString() : null;

            List<ParsedOption> parsedOptions = new ArrayList<>();
            int idx = 0;
            for (Map.Entry<String, List<String>> entry : optionLines.entrySet()) {
                if (parsedOptions.size() >= 6) {
                    break;
                }
                StringBuilder enOpt = new StringBuilder();
                StringBuilder taOpt = new StringBuilder();
                StringBuilder allOpt = new StringBuilder();
                for (String ol : entry.getValue()) {
                    appendWithSpace(allOpt, ol);
                    boolean hasTa = containsTamil(ol);
                    boolean hasEn = containsLatin(ol);
                    if (hasTa && !hasEn) {
                        appendWithSpace(taOpt, ol);
                    } else if (hasTa) {
                        appendWithSpace(enOpt, ol);
                        appendWithSpace(taOpt, ol);
                    } else {
                        appendWithSpace(enOpt, ol);
                    }
                }
                String label = idx < STANDARD_LABELS.length ? STANDARD_LABELS[idx] : entry.getKey();
                String optTextEn = enOpt.length() > 0 ? enOpt.toString() : allOpt.toString();
                String optTextTa = taOpt.length() > 0 ? taOpt.toString() : null;
                if (!optTextEn.isBlank()) {
                    parsedOptions.add(new ParsedOption(label, optTextEn, optTextTa));
                    idx++;
                }
            }

            List<String> warnings = new ArrayList<>();
            String status = "missing_answer";

            if (parsedOptions.size() < 2) {
                status = "extraction_error";
                warnings.add("Incomplete question: fewer than 2 answer options were detected.");
            }
            if (usedOcr) {
                if (!"extraction_error".equals(status)) {
                    status = "needs_review";
                }
                warnings.add("Extracted via local Tesseract OCR on page " + sourcePageNumber + " — verify text and Tamil glyph accuracy.");
            }
            if (("bilingual".equalsIgnoreCase(languageSupport) || "ta".equalsIgnoreCase(languageSupport))
                    && finalTextTa == null) {
                warnings.add("Tamil text was not detected for this question; verify or add Tamil translation manually.");
            }

            String warningText = warnings.isEmpty() ? null : String.join(" ", warnings);
            if (warningText != null && warningText.length() > 500) {
                warningText = warningText.substring(0, 497) + "...";
            }

            return new ParsedQuestion(
                    sourcePageNumber,
                    questionNumber,
                    finalTextEn,
                    finalTextTa,
                    parsedOptions,
                    status,
                    warningText,
                    usedOcr
            );
        }

        private void appendWithSpace(StringBuilder sb, String line) {
            if (sb.length() > 0) {
                sb.append(' ');
            }
            sb.append(line.trim());
        }
    }
}
