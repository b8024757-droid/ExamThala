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
@Table(name = "notification_important_links")
public class NotificationImportantLink {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "notification_id", columnDefinition = "CHAR(36)", nullable = false)
    private Notification notification;

    @Column(name = "link_order", nullable = false)
    private int linkOrder;

    @Column(name = "label", length = 160, nullable = false)
    private String label;

    @Column(name = "url", length = 500, nullable = false)
    private String url;

    @Column(name = "note", length = 300, nullable = false)
    private String note;

    public NotificationImportantLink() {
    }

    public NotificationImportantLink(Notification notification, int linkOrder, String label, String url, String note) {
        this.notification = notification;
        this.linkOrder = linkOrder;
        this.label = label;
        this.url = url;
        this.note = note;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public Notification getNotification() {
        return notification;
    }

    public void setNotification(Notification notification) {
        this.notification = notification;
    }

    public int getLinkOrder() {
        return linkOrder;
    }

    public void setLinkOrder(int linkOrder) {
        this.linkOrder = linkOrder;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public String getUrl() {
        return url;
    }

    public void setUrl(String url) {
        this.url = url;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }
}
