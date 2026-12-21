package com.examthala.entity;

/**
 * Shared editorial lifecycle statuses matching src/types/models.ts EditorialStatus.
 */
public enum EditorialStatus {
    DRAFT("draft"),
    PENDING_REVIEW("pending_review"),
    CHANGES_REQUESTED("changes_requested"),
    APPROVED("approved"),
    PUBLISHED("published"),
    REJECTED("rejected"),
    ARCHIVED("archived");

    private final String value;

    EditorialStatus(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static EditorialStatus fromValue(String raw) {
        if (raw == null) {
            throw new IllegalArgumentException("Editorial status must not be null.");
        }
        String normalized = raw.trim().toLowerCase();
        for (EditorialStatus status : values()) {
            if (status.value.equals(normalized)) {
                return status;
            }
        }
        throw new IllegalArgumentException("Unsupported editorial status: " + raw);
    }

    public static boolean isValid(String raw) {
        if (raw == null || raw.isBlank()) {
            return false;
        }
        String normalized = raw.trim().toLowerCase();
        for (EditorialStatus status : values()) {
            if (status.value.equals(normalized)) {
                return true;
            }
        }
        return false;
    }
}
