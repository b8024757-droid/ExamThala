package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "seo_metadata")
public class SeoMetadata {

    @Id
    @Column(name = "id", length = 64, nullable = false, updatable = false)
    private String id;

    @Column(name = "page_id", length = 80, nullable = false, unique = true)
    private String pageId;

    @Column(name = "slug", length = 180, nullable = false)
    private String slug;

    @Column(name = "page_label", length = 160, nullable = false)
    private String pageLabel;

    @Column(name = "meta_title", length = 160, nullable = false)
    private String metaTitle;

    @Column(name = "meta_description", length = 400, nullable = false)
    private String metaDescription;

    @Column(name = "canonical_path", length = 255, nullable = false)
    private String canonicalPath;

    @Column(name = "og_title", length = 160, nullable = false)
    private String ogTitle;

    @Column(name = "og_description", length = 400, nullable = false)
    private String ogDescription;

    @Column(name = "allow_indexing", nullable = false)
    private boolean allowIndexing = false;

    @Column(name = "mandatory_noindex", nullable = false)
    private boolean mandatoryNoindex = false;

    @Column(name = "updated_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String updatedByUserId;

    @Column(name = "created_at", columnDefinition = "DATETIME(3)", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", columnDefinition = "DATETIME(3)", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getPageId() { return pageId; }
    public void setPageId(String pageId) { this.pageId = pageId; }

    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }

    public String getPageLabel() { return pageLabel; }
    public void setPageLabel(String pageLabel) { this.pageLabel = pageLabel; }

    public String getMetaTitle() { return metaTitle; }
    public void setMetaTitle(String metaTitle) { this.metaTitle = metaTitle; }

    public String getMetaDescription() { return metaDescription; }
    public void setMetaDescription(String metaDescription) { this.metaDescription = metaDescription; }

    public String getCanonicalPath() { return canonicalPath; }
    public void setCanonicalPath(String canonicalPath) { this.canonicalPath = canonicalPath; }

    public String getOgTitle() { return ogTitle; }
    public void setOgTitle(String ogTitle) { this.ogTitle = ogTitle; }

    public String getOgDescription() { return ogDescription; }
    public void setOgDescription(String ogDescription) { this.ogDescription = ogDescription; }

    public boolean isAllowIndexing() { return allowIndexing; }
    public void setAllowIndexing(boolean allowIndexing) { this.allowIndexing = allowIndexing; }

    public boolean isMandatoryNoindex() { return mandatoryNoindex; }
    public void setMandatoryNoindex(boolean mandatoryNoindex) { this.mandatoryNoindex = mandatoryNoindex; }

    public String getUpdatedByUserId() { return updatedByUserId; }
    public void setUpdatedByUserId(String updatedByUserId) { this.updatedByUserId = updatedByUserId; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
