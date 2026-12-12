package com.ngoquanghieu.itlearning.security;

/**
 * Standardized system roles for ITLearning_System RBAC.
 */
public enum Role {
    ADMIN,
    INSTRUCTOR,
    STUDENT;

    public static Role normalize(String raw) {
        if (raw == null || raw.isBlank()) {
            return STUDENT;
        }
        String upper = raw.trim().toUpperCase();
        if (upper.startsWith("ROLE_")) {
            upper = upper.substring(5);
        }
        return switch (upper) {
            case "ADMIN", "ADMINISTRATOR" -> ADMIN;
            case "INSTRUCTOR", "TEACHER", "LECTURER" -> INSTRUCTOR;
            default -> STUDENT;
        };
    }

    public String asAuthority() {
        return "ROLE_" + this.name();
    }
}
