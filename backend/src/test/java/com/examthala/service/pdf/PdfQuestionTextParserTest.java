package com.examthala.service.pdf;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class PdfQuestionTextParserTest {

    private final PdfQuestionTextParser parser = new PdfQuestionTextParser();

    @Test
    void parsesEnglishMultiLineQuestionAndOptionsAcrossPages() {
        List<PdfQuestionTextParser.PageText> pages = List.of(
                new PdfQuestionTextParser.PageText(1, """
                        1. Which article of the Indian Constitution guarantees
                        equality before the law?
                        (A) Article 14
                        (B) Article 19
                        """, false),
                new PdfQuestionTextParser.PageText(2, """
                        (C) Article 21
                        (D) Article 32
                        Q2. Who is known as the Father of the Indian Constitution?
                        A. Mahatma Gandhi
                        B. Dr. B. R. Ambedkar
                        C. Jawaharlal Nehru
                        D. Sardar Patel
                        """, false)
        );

        List<PdfQuestionTextParser.ParsedQuestion> result = parser.parse(pages, "en");

        assertThat(result).hasSize(2);
        assertThat(result.get(0).sourcePageNumber()).isEqualTo(1);
        assertThat(result.get(0).questionNumberInPaper()).isEqualTo(1);
        assertThat(result.get(0).textEn()).contains("Which article").contains("equality before the law?");
        assertThat(result.get(0).options()).hasSize(4);
        assertThat(result.get(0).verificationStatus()).isEqualTo("missing_answer");
        assertThat(result.get(0).usedOcr()).isFalse();

        assertThat(result.get(1).sourcePageNumber()).isEqualTo(2);
        assertThat(result.get(1).questionNumberInPaper()).isEqualTo(2);
        assertThat(result.get(1).options()).extracting(PdfQuestionTextParser.ParsedOption::label)
                .containsExactly("A", "B", "C", "D");
    }

    @Test
    void parsesTamilUnicodeQuestionAndOptionMarkersAndPreservesTamilText() {
        List<PdfQuestionTextParser.PageText> pages = List.of(
                new PdfQuestionTextParser.PageText(1, """
                        கேள்வி 1: தமிழ்நாட்டின் தலைநகரம் எது?
                        (அ) மதுரை
                        (ஆ) சென்னை
                        (இ) கோயம்புத்தூர்
                        (ஈ) திருச்சி
                        """, false)
        );

        List<PdfQuestionTextParser.ParsedQuestion> result = parser.parse(pages, "ta");

        assertThat(result).hasSize(1);
        PdfQuestionTextParser.ParsedQuestion q = result.get(0);
        assertThat(q.textTa()).isEqualTo("தமிழ்நாட்டின் தலைநகரம் எது?");
        assertThat(q.textEn()).isNotBlank();
        assertThat(q.options()).hasSize(4);
        assertThat(q.options()).extracting(PdfQuestionTextParser.ParsedOption::label)
                .containsExactly("A", "B", "C", "D");
        assertThat(q.options().get(1).textTa()).isEqualTo("சென்னை");
        assertThat(q.verificationStatus()).isEqualTo("missing_answer");
    }

    @Test
    void flagsIncompleteQuestionsAndOcrPagesHonestly() {
        List<PdfQuestionTextParser.PageText> pages = List.of(
                new PdfQuestionTextParser.PageText(3, """
                        5. Incomplete scanned question with only one option?
                        (A) Only Option
                        6. Complete OCR question in English only?
                        (A) Option One
                        (B) Option Two
                        """, true)
        );

        List<PdfQuestionTextParser.ParsedQuestion> result = parser.parse(pages, "bilingual");

        assertThat(result).hasSize(2);
        assertThat(result.get(0).verificationStatus()).isEqualTo("extraction_error");
        assertThat(result.get(0).extractionWarning()).contains("fewer than 2").contains("OCR");
        assertThat(result.get(1).verificationStatus()).isEqualTo("needs_review");
        assertThat(result.get(1).extractionWarning()).contains("OCR").contains("Tamil text was not detected");
    }
}
