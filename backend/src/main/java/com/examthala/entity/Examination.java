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
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "examinations")
public class Examination extends BaseAuditableEntity {

    @Column(name = "slug", length = 180, nullable = false, unique = true)
    private String slug;

    @Column(name = "title", length = 260, nullable = false)
    private String title;

    @Column(name = "tamil_title", length = 360)
    private String tamilTitle;

    @Column(name = "short_code", length = 64, nullable = false)
    private String shortCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", columnDefinition = "CHAR(36)", nullable = false)
    private Category category;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recruiting_body_id", columnDefinition = "CHAR(36)", nullable = false)
    private RecruitingBody recruitingBody;

    @Column(name = "exam_level", length = 32, nullable = false)
    private String level;

    @Column(name = "summary", columnDefinition = "TEXT", nullable = false)
    private String summary;

    @Column(name = "eligibility_summary", columnDefinition = "TEXT", nullable = false)
    private String eligibilitySummary;

    @Column(name = "age_limit_summary", length = 400, nullable = false)
    private String ageLimitSummary;

    @Column(name = "recruitment_status", length = 24, nullable = false)
    private String recruitmentStatus = RecruitmentStatus.UPCOMING.getValue();

    @Column(name = "editorial_status", length = 32, nullable = false)
    private String editorialStatus = EditorialStatus.DRAFT.getValue();

    @Column(name = "application_deadline")
    private LocalDate applicationDeadline;

    @Column(name = "tentative_exam_date")
    private LocalDate tentativeExamDate;

    @Column(name = "official_website_url", length = 500, nullable = false)
    private String officialWebsiteUrl;

    @Column(name = "is_featured", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean featured;

    @Column(name = "created_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String createdByUserId;

    @Column(name = "updated_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String updatedByUserId;

    @OneToMany(mappedBy = "examination", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("stageOrder ASC")
    private List<ExaminationSelectionStage> selectionStages = new ArrayList<>();

    public String getSlug() {
        return slug;
    }

    public void setSlug(String slug) {
        this.slug = slug;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getTamilTitle() {
        return tamilTitle;
    }

    public void setTamilTitle(String tamilTitle) {
        this.tamilTitle = tamilTitle;
    }

    public String getShortCode() {
        return shortCode;
    }

    public void setShortCode(String shortCode) {
        this.shortCode = shortCode;
    }

    public Category getCategory() {
        return category;
    }

    public void setCategory(Category category) {
        this.category = category;
    }

    public RecruitingBody getRecruitingBody() {
        return recruitingBody;
    }

    public void setRecruitingBody(RecruitingBody recruitingBody) {
        this.recruitingBody = recruitingBody;
    }

    public String getLevel() {
        return level;
    }

    public void setLevel(String level) {
        this.level = level;
    }

    public String getSummary() {
        return summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public String getEligibilitySummary() {
        return eligibilitySummary;
    }

    public void setEligibilitySummary(String eligibilitySummary) {
        this.eligibilitySummary = eligibilitySummary;
    }

    public String getAgeLimitSummary() {
        return ageLimitSummary;
    }

    public void setAgeLimitSummary(String ageLimitSummary) {
        this.ageLimitSummary = ageLimitSummary;
    }

    public String getRecruitmentStatus() {
        return recruitmentStatus;
    }

    public void setRecruitmentStatus(String recruitmentStatus) {
        this.recruitmentStatus = recruitmentStatus;
    }

    public String getEditorialStatus() {
        return editorialStatus;
    }

    public void setEditorialStatus(String editorialStatus) {
        this.editorialStatus = editorialStatus;
    }

    public LocalDate getApplicationDeadline() {
        return applicationDeadline;
    }

    public void setApplicationDeadline(LocalDate applicationDeadline) {
        this.applicationDeadline = applicationDeadline;
    }

    public LocalDate getTentativeExamDate() {
        return tentativeExamDate;
    }

    public void setTentativeExamDate(LocalDate tentativeExamDate) {
        this.tentativeExamDate = tentativeExamDate;
    }

    public String getOfficialWebsiteUrl() {
        return officialWebsiteUrl;
    }

    public void setOfficialWebsiteUrl(String officialWebsiteUrl) {
        this.officialWebsiteUrl = officialWebsiteUrl;
    }

    public boolean isFeatured() {
        return featured;
    }

    public void setFeatured(boolean featured) {
        this.featured = featured;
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

    public List<ExaminationSelectionStage> getSelectionStages() {
        return selectionStages;
    }

    public void setSelectionStages(List<ExaminationSelectionStage> selectionStages) {
        this.selectionStages = selectionStages;
    }
}
