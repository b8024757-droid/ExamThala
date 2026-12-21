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
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "mock_tests")
public class MockTest extends BaseAuditableEntity {

    @Column(name = "slug", length = 180, nullable = false, unique = true)
    private String slug;

    @Column(name = "title", length = 320, nullable = false)
    private String title;

    @Column(name = "tamil_title", length = 400)
    private String tamilTitle;

    @Column(name = "description", columnDefinition = "TEXT", nullable = false)
    private String description;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "examination_id", nullable = false)
    private Examination examination;

    @Column(name = "subject", length = 160, nullable = false)
    private String subject;

    @Column(name = "topic", length = 200, nullable = false)
    private String topic;

    @Column(name = "difficulty", length = 16, nullable = false)
    private String difficulty;

    @Column(name = "language", length = 16, nullable = false)
    private String language;

    @Column(name = "test_type", length = 32, nullable = false)
    private String testType;

    @Column(name = "active_version_id", length = 36, columnDefinition = "CHAR(36)")
    private String activeVersionId;

    @Column(name = "published_version_id", length = 36, columnDefinition = "CHAR(36)")
    private String publishedVersionId;

    @Column(name = "editorial_status", length = 24, nullable = false)
    private String editorialStatus = "draft";

    @Column(name = "featured", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean featured = false;

    @Column(name = "created_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String createdByUserId;

    @Column(name = "updated_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String updatedByUserId;

    @OneToMany(mappedBy = "mockTest", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("createdAt DESC")
    private List<TestVersion> versions = new ArrayList<>();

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

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Examination getExamination() {
        return examination;
    }

    public void setExamination(Examination examination) {
        this.examination = examination;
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

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
    }

    public String getTestType() {
        return testType;
    }

    public void setTestType(String testType) {
        this.testType = testType;
    }

    public String getActiveVersionId() {
        return activeVersionId;
    }

    public void setActiveVersionId(String activeVersionId) {
        this.activeVersionId = activeVersionId;
    }

    public String getPublishedVersionId() {
        return publishedVersionId;
    }

    public void setPublishedVersionId(String publishedVersionId) {
        this.publishedVersionId = publishedVersionId;
    }

    public String getEditorialStatus() {
        return editorialStatus;
    }

    public void setEditorialStatus(String editorialStatus) {
        this.editorialStatus = editorialStatus;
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

    public List<TestVersion> getVersions() {
        return versions;
    }

    public void setVersions(List<TestVersion> versions) {
        this.versions = versions;
    }
}
