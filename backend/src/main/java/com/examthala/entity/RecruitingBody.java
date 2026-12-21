package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "recruiting_bodies")
public class RecruitingBody extends BaseAuditableEntity {

    @Column(name = "slug", length = 180, nullable = false, unique = true)
    private String slug;

    @Column(name = "acronym", length = 40, nullable = false)
    private String acronym;

    @Column(name = "name", length = 220, nullable = false)
    private String name;

    @Column(name = "tamil_name", length = 280)
    private String tamilName;

    @Column(name = "jurisdiction", length = 16, nullable = false)
    private String jurisdiction;

    @Column(name = "state_name", length = 100)
    private String stateName;

    @Column(name = "official_portal_url", length = 500, nullable = false)
    private String officialPortalUrl;

    @Column(name = "editorial_status", length = 32, nullable = false)
    private String editorialStatus = EditorialStatus.DRAFT.getValue();

    public String getSlug() {
        return slug;
    }

    public void setSlug(String slug) {
        this.slug = slug;
    }

    public String getAcronym() {
        return acronym;
    }

    public void setAcronym(String acronym) {
        this.acronym = acronym;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getTamilName() {
        return tamilName;
    }

    public void setTamilName(String tamilName) {
        this.tamilName = tamilName;
    }

    public String getJurisdiction() {
        return jurisdiction;
    }

    public void setJurisdiction(String jurisdiction) {
        this.jurisdiction = jurisdiction;
    }

    public String getStateName() {
        return stateName;
    }

    public void setStateName(String stateName) {
        this.stateName = stateName;
    }

    public String getOfficialPortalUrl() {
        return officialPortalUrl;
    }

    public void setOfficialPortalUrl(String officialPortalUrl) {
        this.officialPortalUrl = officialPortalUrl;
    }

    public String getEditorialStatus() {
        return editorialStatus;
    }

    public void setEditorialStatus(String editorialStatus) {
        this.editorialStatus = editorialStatus;
    }
}
