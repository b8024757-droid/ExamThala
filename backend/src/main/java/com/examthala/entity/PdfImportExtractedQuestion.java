package com.examthala.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "pdf_import_extracted_questions")
public class PdfImportExtractedQuestion extends BaseAuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private PdfImportJob job;

    @Column(name = "source_page_number", nullable = false)
    private int sourcePageNumber;

    @Column(name = "question_number_in_paper", nullable = false)
    private int questionNumberInPaper;

    @Column(name = "text_en", columnDefinition = "TEXT", nullable = false)
    private String textEn;

    @Column(name = "text_ta", columnDefinition = "TEXT")
    private String textTa;

    /** Always null initially on extraction — administrator must assign manually. */
    @Column(name = "correct_option_id", length = 36, columnDefinition = "CHAR(36)")
    private String correctOptionId;

    @Column(name = "subject", length = 160, nullable = false)
    private String subject;

    @Column(name = "topic", length = 200, nullable = false)
    private String topic;

    @Column(name = "difficulty", length = 16, nullable = false)
    private String difficulty = "moderate";

    @Column(name = "explanation_en", columnDefinition = "TEXT")
    private String explanationEn;

    @Column(name = "explanation_ta", columnDefinition = "TEXT")
    private String explanationTa;

    @Column(name = "verification_status", length = 24, nullable = false)
    private String verificationStatus = "missing_answer";

    @Column(name = "duplicate_similarity_percent", precision = 5, scale = 2)
    private BigDecimal duplicateSimilarityPercent;

    @Column(name = "duplicate_matched_question_id", length = 36, columnDefinition = "CHAR(36)")
    private String duplicateMatchedQuestionId;

    @Column(name = "extraction_warning", length = 500)
    private String extractionWarning;

    @Column(name = "promoted_question_id", length = 36, columnDefinition = "CHAR(36)", unique = true)
    private String promotedQuestionId;

    @OneToMany(mappedBy = "extractedQuestion", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("optionOrder ASC")
    private List<PdfImportExtractedOption> options = new ArrayList<>();

    public PdfImportJob getJob() {
        return job;
    }

    public void setJob(PdfImportJob job) {
        this.job = job;
    }

    public int getSourcePageNumber() {
        return sourcePageNumber;
    }

    public void setSourcePageNumber(int sourcePageNumber) {
        this.sourcePageNumber = sourcePageNumber;
    }

    public int getQuestionNumberInPaper() {
        return questionNumberInPaper;
    }

    public void setQuestionNumberInPaper(int questionNumberInPaper) {
        this.questionNumberInPaper = questionNumberInPaper;
    }

    public String getTextEn() {
        return textEn;
    }

    public void setTextEn(String textEn) {
        this.textEn = textEn;
    }

    public String getTextTa() {
        return textTa;
    }

    public void setTextTa(String textTa) {
        this.textTa = textTa;
    }

    public String getCorrectOptionId() {
        return correctOptionId;
    }

    public void setCorrectOptionId(String correctOptionId) {
        this.correctOptionId = correctOptionId;
    }

    public String getSubject() {
        return subject;
    }

    public void setSubject(String subject) {
        this.subject = subject;
    }

    public String getTopic() {
        return topic;
    }

    public void setTopic(String topic) {
        this.topic = topic;
    }

    public String getDifficulty() {
        return difficulty;
    }

    public void setDifficulty(String difficulty) {
        this.difficulty = difficulty;
    }

    public String getExplanationEn() {
        return explanationEn;
    }

    public void setExplanationEn(String explanationEn) {
        this.explanationEn = explanationEn;
    }

    public String getExplanationTa() {
        return explanationTa;
    }

    public void setExplanationTa(String explanationTa) {
        this.explanationTa = explanationTa;
    }

    public String getVerificationStatus() {
        return verificationStatus;
    }

    public void setVerificationStatus(String verificationStatus) {
        this.verificationStatus = verificationStatus;
    }

    public BigDecimal getDuplicateSimilarityPercent() {
        return duplicateSimilarityPercent;
    }

    public void setDuplicateSimilarityPercent(BigDecimal duplicateSimilarityPercent) {
        this.duplicateSimilarityPercent = duplicateSimilarityPercent;
    }

    public String getDuplicateMatchedQuestionId() {
        return duplicateMatchedQuestionId;
    }

    public void setDuplicateMatchedQuestionId(String duplicateMatchedQuestionId) {
        this.duplicateMatchedQuestionId = duplicateMatchedQuestionId;
    }

    public String getExtractionWarning() {
        return extractionWarning;
    }

    public void setExtractionWarning(String extractionWarning) {
        this.extractionWarning = extractionWarning;
    }

    public String getPromotedQuestionId() {
        return promotedQuestionId;
    }

    public void setPromotedQuestionId(String promotedQuestionId) {
        this.promotedQuestionId = promotedQuestionId;
    }

    public List<PdfImportExtractedOption> getOptions() {
        return options;
    }

    public void setOptions(List<PdfImportExtractedOption> options) {
        this.options = options;
    }
}
