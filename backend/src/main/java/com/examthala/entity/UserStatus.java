package com.examthala.entity;

public enum UserStatus {
    ACTIVE("active"),
    INVITED("invited"),
    SUSPENDED("suspended");

    private final String value;

    UserStatus(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static UserStatus fromValue(String raw) {
        for (UserStatus s : values()) {
            if (s.value.equalsIgnoreCase(raw)) {
                return s;
            }
        }
        throw new IllegalArgumentException("Unknown user status: " + raw);
    }
}
