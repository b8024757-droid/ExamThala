package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "advertisement_placements")
public class AdvertisementPlacement {

    @Id
    @Column(name = "id", length = 64, nullable = false, updatable = false)
    private String id;

    @Column(name = "label", length = 160, nullable = false)
    private String label;

    @Column(name = "page_group", length = 80, nullable = false)
    private String pageGroup;

    @Column(name = "format_label", length = 120, nullable = false)
    private String formatLabel;

    @Column(name = "enabled", nullable = false)
    private boolean enabled = true;

    @Column(name = "desktop_enabled", nullable = false)
    private boolean desktopEnabled = true;

    @Column(name = "mobile_enabled", nullable = false)
    private boolean mobileEnabled = true;

    @Column(name = "sponsor_label", length = 120, nullable = false)
    private String sponsorLabel = "Advertisement";

    @Column(name = "adsense_slot_code", length = 64)
    private String adsenseSlotCode;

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

    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }

    public String getPageGroup() { return pageGroup; }
    public void setPageGroup(String pageGroup) { this.pageGroup = pageGroup; }

    public String getFormatLabel() { return formatLabel; }
    public void setFormatLabel(String formatLabel) { this.formatLabel = formatLabel; }

    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }

    public boolean isDesktopEnabled() { return desktopEnabled; }
    public void setDesktopEnabled(boolean desktopEnabled) { this.desktopEnabled = desktopEnabled; }

    public boolean isMobileEnabled() { return mobileEnabled; }
    public void setMobileEnabled(boolean mobileEnabled) { this.mobileEnabled = mobileEnabled; }

    public String getSponsorLabel() { return sponsorLabel; }
    public void setSponsorLabel(String sponsorLabel) { this.sponsorLabel = sponsorLabel; }

    public String getAdsenseSlotCode() { return adsenseSlotCode; }
    public void setAdsenseSlotCode(String adsenseSlotCode) { this.adsenseSlotCode = adsenseSlotCode; }

    public String getUpdatedByUserId() { return updatedByUserId; }
    public void setUpdatedByUserId(String updatedByUserId) { this.updatedByUserId = updatedByUserId; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
