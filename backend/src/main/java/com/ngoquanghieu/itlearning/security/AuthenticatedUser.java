package com.ngoquanghieu.itlearning.security;

import java.security.Principal;

/**
 * Immutable authenticated principal stored in Spring SecurityContext.
 * Always resolved from authoritative database User state, never from client-provided parameters.
 */
public record AuthenticatedUser(
        Long id,
        String userName,
        String fullName,
        String email,
        Role role,
        boolean active
) implements Principal {

    @Override
    public String getName() {
        return userName != null ? userName : String.valueOf(id);
    }

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }

    public boolean isInstructor() {
        return role == Role.INSTRUCTOR;
    }

    public boolean isStudent() {
        return role == Role.STUDENT;
    }
}
