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
@Table(name = "notifications")
public class Notification extends BaseAuditableEntity {

    @Column(name = "slug", length = 180, nullable = false, unique = true)
    private String slug;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "examination_id", columnDefinition = "CHAR(36)", nullable = false)
    private Examination examination;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", columnDefinition = "CHAR(36)", nullable = false)
    private Category category;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recruiting_body_id", columnDefinition = "CHAR(36)", nullable = false)
    private RecruitingBody recruitingBody;

    @Column(name = "title", length = 300, nullable = false)
    private String title;

    @Column(name = "tamil_title", length = 400)
    private String tamilTitle;

    @Column(name = "summary", columnDefinition = "TEXT", nullable = false)
    private String summary;

    @Column(name = "cycle_year", length = 16, nullable = false)
    private String cycleYear;

    @Column(name = "published_date", nullable = false)
    private LocalDate publishedDate;

    @Column(name = "application_start_date")
    private LocalDate applicationStartDate;

    @Column(name = "application_end_date")
    private LocalDate applicationEndDate;

    @Column(name = "exam_date")
    private LocalDate examDate;

    @Column(name = "vacancy_summary", length = 400, nullable = false)
    private String vacancySummary;

    @Column(name = "application_fee_summary", length = 400, nullable = false)
    private String applicationFeeSummary;

    @Column(name = "recruitment_status", length = 24, nullable = false)
    private String recruitmentStatus = RecruitmentStatus.UPCOMING.getValue();

    @Column(name = "editorial_status", length = 32, nullable = false)
    private String editorialStatus = EditorialStatus.DRAFT.getValue();

    @Column(name = "closing_soon", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean closingSoon;

    @Column(name = "created_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String createdByUserId;

    @Column(name = "updated_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String updatedByUserId;

    @OneToMany(mappedBy = "notification", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("linkOrder ASC")
    private List<NotificationImportantLink> importantLinks = new ArrayList<>();

    public String getSlug() {
        return slug;
    }

    public void setSlug(String slug) {
        this.slug = slug;
    }

    public Examination getExamination() {
        return examination;
    }

    public void setExamination(Examination examination) {
        this.examination = examination;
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

    public String getSummary() {
        return summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public String getCycleYear() {
        return cycleYear;
    }

    public void setCycleYear(String cycleYear) {
        this.cycleYear = cycleYear;
    }

    public LocalDate getPublishedDate() {
        return publishedDate;
    }

    public void setPublishedDate(LocalDate publishedDate) {
        this.publishedDate = publishedDate;
    }

    public LocalDate getApplicationStartDate() {
        return applicationStartDate;
    }

    public void setApplicationStartDate(LocalDate applicationStartDate) {
        this.applicationStartDate = applicationStartDate;
    }

    public LocalDate getApplicationEndDate() {
        return applicationEndDate;
    }

    public void setApplicationEndDate(LocalDate applicationEndDate) {
        this.applicationEndDate = applicationEndDate;
    }

    public LocalDate getExamDate() {
        return examDate;
    }

    public void setExamDate(LocalDate examDate) {
        this.examDate = examDate;
    }

    public String getVacancySummary() {
        return vacancySummary;
    }

    public void setVacancySummary(String vacancySummary) {
        this.vacancySummary = vacancySummary;
    }

    public String getApplicationFeeSummary() {
        return applicationFeeSummary;
    }

    public void setApplicationFeeSummary(String applicationFeeSummary) {
        this.applicationFeeSummary = applicationFeeSummary;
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

    public boolean isClosingSoon() {
        return closingSoon;
    }

    public void setClosingSoon(boolean closingSoon) {
        this.closingSoon = closingSoon;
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

    public List<NotificationImportantLink> getImportantLinks() {
        return importantLinks;
    }

    public void setImportantLinks(List<NotificationImportantLink> importantLinks) {
        this.importantLinks = importantLinks;
    }
}
