package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "exam_pattern_papers")
public class ExamPatternPaper {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exam_pattern_id", columnDefinition = "CHAR(36)", nullable = false)
    private ExamPattern examPattern;

    @Column(name = "paper_order", nullable = false)
    private int paperOrder;

    @Column(name = "paper_name", length = 180, nullable = false)
    private String paperName;

    @Column(name = "subjects", length = 500, nullable = false)
    private String subjects;

    @Column(name = "question_count", nullable = false)
    private int questionCount;

    @Column(name = "max_marks", nullable = false)
    private int maxMarks;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes;

    @Column(name = "negative_marking", length = 160, nullable = false)
    private String negativeMarking;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public ExamPattern getExamPattern() {
        return examPattern;
    }

    public void setExamPattern(ExamPattern examPattern) {
        this.examPattern = examPattern;
    }

    public int getPaperOrder() {
        return paperOrder;
    }

    public void setPaperOrder(int paperOrder) {
        this.paperOrder = paperOrder;
    }

    public String getPaperName() {
        return paperName;
    }

    public void setPaperName(String paperName) {
        this.paperName = paperName;
    }

    public String getSubjects() {
        return subjects;
    }

    public void setSubjects(String subjects) {
        this.subjects = subjects;
    }

    public int getQuestionCount() {
        return questionCount;
    }

    public void setQuestionCount(int questionCount) {
        this.questionCount = questionCount;
    }

    public int getMaxMarks() {
        return maxMarks;
    }

    public void setMaxMarks(int maxMarks) {
        this.maxMarks = maxMarks;
    }

    public int getDurationMinutes() {
        return durationMinutes;
    }

    public void setDurationMinutes(int durationMinutes) {
        this.durationMinutes = durationMinutes;
    }

    public String getNegativeMarking() {
        return negativeMarking;
    }

    public void setNegativeMarking(String negativeMarking) {
        this.negativeMarking = negativeMarking;
    }
}
