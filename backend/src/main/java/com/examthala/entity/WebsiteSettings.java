package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "website_settings")
public class WebsiteSettings {

    public static final short SINGLETON_ID = 1;

    @Id
    @Column(name = "id", columnDefinition = "TINYINT UNSIGNED", nullable = false, updatable = false)
    private Short id = SINGLETON_ID;

    @Column(name = "site_name", length = 120, nullable = false)
    private String siteName = "ExamThala";

    @Column(name = "tagline", length = 280, nullable = false)
    private String tagline;

    @Column(name = "tamil_tagline", length = 360, nullable = false)
    private String tamilTagline;

    @Column(name = "support_email", length = 190, nullable = false)
    private String supportEmail;

    @Column(name = "editorial_desk_email", length = 190, nullable = false)
    private String editorialDeskEmail;

    @Column(name = "city_location", length = 160, nullable = false)
    private String cityLocation;

    @Column(name = "default_theme", length = 16, nullable = false)
    private String defaultTheme = "light";

    @Column(name = "show_latest_notification_strip", nullable = false)
    private boolean showLatestNotificationStrip = true;

    @Column(name = "show_daily_practice_widget", nullable = false)
    private boolean showDailyPracticeWidget = true;

    @Column(name = "show_roadmap_section", nullable = false)
    private boolean showRoadmapSection = true;

    @Column(name = "maintenance_notice_enabled", nullable = false)
    private boolean maintenanceNoticeEnabled = false;

    @Column(name = "maintenance_notice_text", length = 400, nullable = false)
    private String maintenanceNoticeText = "";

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

    public Short getId() { return id; }
    public void setId(Short id) { this.id = id; }

    public String getSiteName() { return siteName; }
    public void setSiteName(String siteName) { this.siteName = siteName; }

    public String getTagline() { return tagline; }
    public void setTagline(String tagline) { this.tagline = tagline; }

    public String getTamilTagline() { return tamilTagline; }
    public void setTamilTagline(String tamilTagline) { this.tamilTagline = tamilTagline; }

    public String getSupportEmail() { return supportEmail; }
    public void setSupportEmail(String supportEmail) { this.supportEmail = supportEmail; }

    public String getEditorialDeskEmail() { return editorialDeskEmail; }
    public void setEditorialDeskEmail(String editorialDeskEmail) { this.editorialDeskEmail = editorialDeskEmail; }

    public String getCityLocation() { return cityLocation; }
    public void setCityLocation(String cityLocation) { this.cityLocation = cityLocation; }

    public String getDefaultTheme() { return defaultTheme; }
    public void setDefaultTheme(String defaultTheme) { this.defaultTheme = defaultTheme; }

    public boolean isShowLatestNotificationStrip() { return showLatestNotificationStrip; }
    public void setShowLatestNotificationStrip(boolean showLatestNotificationStrip) { this.showLatestNotificationStrip = showLatestNotificationStrip; }

    public boolean isShowDailyPracticeWidget() { return showDailyPracticeWidget; }
    public void setShowDailyPracticeWidget(boolean showDailyPracticeWidget) { this.showDailyPracticeWidget = showDailyPracticeWidget; }

    public boolean isShowRoadmapSection() { return showRoadmapSection; }
    public void setShowRoadmapSection(boolean showRoadmapSection) { this.showRoadmapSection = showRoadmapSection; }

    public boolean isMaintenanceNoticeEnabled() { return maintenanceNoticeEnabled; }
    public void setMaintenanceNoticeEnabled(boolean maintenanceNoticeEnabled) { this.maintenanceNoticeEnabled = maintenanceNoticeEnabled; }

    public String getMaintenanceNoticeText() { return maintenanceNoticeText; }
    public void setMaintenanceNoticeText(String maintenanceNoticeText) { this.maintenanceNoticeText = maintenanceNoticeText; }

    public String getUpdatedByUserId() { return updatedByUserId; }
    public void setUpdatedByUserId(String updatedByUserId) { this.updatedByUserId = updatedByUserId; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
