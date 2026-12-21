package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "bootstrap_locks")
public class BootstrapLock {

    public static final String SUPER_ADMIN_LOCK = "super_admin_bootstrap";

    @Id
    @Column(name = "lock_name", length = 64, nullable = false, updatable = false)
    private String lockName;

    @Column(name = "completed_at", columnDefinition = "DATETIME(3)")
    private Instant completedAt;

    @Column(name = "completed_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String completedByUserId;

    public String getLockName() {
        return lockName;
    }

    public void setLockName(String lockName) {
        this.lockName = lockName;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public void setCompletedAt(Instant completedAt) {
        this.completedAt = completedAt;
    }

    public String getCompletedByUserId() {
        return completedByUserId;
    }

    public void setCompletedByUserId(String completedByUserId) {
        this.completedByUserId = completedByUserId;
    }
}
