package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "cutoff_records")
public class CutoffRecord extends BaseAuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "examination_id", columnDefinition = "CHAR(36)", nullable = false)
    private Examination examination;

    @Column(name = "cycle_year", length = 16, nullable = false)
    private String cycleYear;

    @Column(name = "stage", length = 80, nullable = false)
    private String stage;

    @Column(name = "category_label", length = 120, nullable = false)
    private String categoryLabel;

    @Column(name = "cutoff_marks", precision = 7, scale = 2, columnDefinition = "DECIMAL(7,2)", nullable = false)
    private BigDecimal cutoffMarks;

    @Column(name = "max_marks", precision = 7, scale = 2, columnDefinition = "DECIMAL(7,2)", nullable = false)
    private BigDecimal maxMarks;

    @Column(name = "is_illustrative", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean illustrative;

    @Column(name = "notes", columnDefinition = "TEXT", nullable = false)
    private String notes;

    @Column(name = "editorial_status", length = 32, nullable = false)
    private String editorialStatus = EditorialStatus.DRAFT.getValue();

    @Column(name = "created_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String createdByUserId;

    @Column(name = "updated_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String updatedByUserId;

    public Examination getExamination() {
        return examination;
    }

    public void setExamination(Examination examination) {
        this.examination = examination;
    }

    public String getCycleYear() {
        return cycleYear;
    }

    public void setCycleYear(String cycleYear) {
        this.cycleYear = cycleYear;
    }

    public String getStage() {
        return stage;
    }

    public void setStage(String stage) {
        this.stage = stage;
    }

    public String getCategoryLabel() {
        return categoryLabel;
    }

    public void setCategoryLabel(String categoryLabel) {
        this.categoryLabel = categoryLabel;
    }

    public BigDecimal getCutoffMarks() {
        return cutoffMarks;
    }

    public void setCutoffMarks(BigDecimal cutoffMarks) {
        this.cutoffMarks = cutoffMarks;
    }

    public BigDecimal getMaxMarks() {
        return maxMarks;
    }

    public void setMaxMarks(BigDecimal maxMarks) {
        this.maxMarks = maxMarks;
    }

    public boolean isIllustrative() {
        return illustrative;
    }

    public void setIllustrative(boolean illustrative) {
        this.illustrative = illustrative;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getEditorialStatus() {
        return editorialStatus;
    }

    public void setEditorialStatus(String editorialStatus) {
        this.editorialStatus = editorialStatus;
    }

    public String getCreatedByUserId() {
        return createdByUserId;
    }

    public void setCreatedByUserId(String createdByUserId) {
        this.createdByUserId = createdByUserId;
    }

    public String getUpdatedByUserId() {
        return updatedByUserId;
    }

    public void setUpdatedByUserId(String updatedByUserId) {
        this.updatedByUserId = updatedByUserId;
    }
}
