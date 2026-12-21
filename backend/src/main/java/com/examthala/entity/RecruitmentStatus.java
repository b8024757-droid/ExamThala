package com.examthala.entity;

/**
 * Independent recruitment lifecycle statuses matching src/types/models.ts RecruitmentStatus.
 */
public enum RecruitmentStatus {
    UPCOMING("upcoming"),
    ACTIVE("active"),
    CLOSED("closed"),
    COMPLETED("completed"),
    CANCELLED("cancelled");

    private final String value;

    RecruitmentStatus(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static RecruitmentStatus fromValue(String raw) {
        if (raw == null) {
            throw new IllegalArgumentException("Recruitment status must not be null.");
        }
        String normalized = raw.trim().toLowerCase();
        for (RecruitmentStatus status : values()) {
            if (status.value.equals(normalized)) {
                return status;
            }
        }
        throw new IllegalArgumentException("Unsupported recruitment status: " + raw);
    }
}
