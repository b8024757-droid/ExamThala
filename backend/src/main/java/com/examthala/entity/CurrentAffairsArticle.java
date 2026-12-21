package com.examthala.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "current_affairs_articles")
public class CurrentAffairsArticle extends BaseAuditableEntity {

    @Column(name = "slug", length = 180, nullable = false, unique = true)
    private String slug;

    @Column(name = "title", length = 280, nullable = false)
    private String title;

    @Column(name = "tamil_title", length = 380)
    private String tamilTitle;

    @Column(name = "topic", length = 40, nullable = false)
    private String topic;

    @Column(name = "published_date", nullable = false)
    private LocalDate publishedDate;

    @Column(name = "read_time_minutes", nullable = false)
    private int readTimeMinutes = 4;

    @Column(name = "summary", columnDefinition = "TEXT", nullable = false)
    private String summary;

    @Column(name = "tamil_summary", columnDefinition = "TEXT")
    private String tamilSummary;

    @Column(name = "editorial_status", length = 32, nullable = false)
    private String editorialStatus = EditorialStatus.DRAFT.getValue();

    @Column(name = "created_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String createdByUserId;

    @Column(name = "updated_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String updatedByUserId;

    @OneToMany(mappedBy = "article", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("itemOrder ASC")
    private List<CurrentAffairsExamRelevance> examRelevance = new ArrayList<>();

    @OneToMany(mappedBy = "article", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("paragraphOrder ASC")
    private List<CurrentAffairsParagraph> bodyParagraphs = new ArrayList<>();

    @OneToMany(mappedBy = "article", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("takeawayOrder ASC")
    private List<CurrentAffairsTakeaway> keyTakeaways = new ArrayList<>();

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

    public String getTopic() {
        return topic;
    }

    public void setTopic(String topic) {
        this.topic = topic;
    }

    public LocalDate getPublishedDate() {
        return publishedDate;
    }

    public void setPublishedDate(LocalDate publishedDate) {
        this.publishedDate = publishedDate;
    }

    public int getReadTimeMinutes() {
        return readTimeMinutes;
    }

    public void setReadTimeMinutes(int readTimeMinutes) {
        this.readTimeMinutes = readTimeMinutes;
    }

    public String getSummary() {
        return summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public String getTamilSummary() {
        return tamilSummary;
    }

    public void setTamilSummary(String tamilSummary) {
        this.tamilSummary = tamilSummary;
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

    public List<CurrentAffairsExamRelevance> getExamRelevance() {
        return examRelevance;
    }

    public void setExamRelevance(List<CurrentAffairsExamRelevance> examRelevance) {
        this.examRelevance = examRelevance;
    }

    public List<CurrentAffairsParagraph> getBodyParagraphs() {
        return bodyParagraphs;
    }

    public void setBodyParagraphs(List<CurrentAffairsParagraph> bodyParagraphs) {
        this.bodyParagraphs = bodyParagraphs;
    }

    public List<CurrentAffairsTakeaway> getKeyTakeaways() {
        return keyTakeaways;
    }

    public void setKeyTakeaways(List<CurrentAffairsTakeaway> keyTakeaways) {
        this.keyTakeaways = keyTakeaways;
    }
}
