package com.ecommerce.api.user.dto;

import com.ecommerce.api.auth.Role;
import com.ecommerce.api.auth.User;

import java.time.Instant;

public record UserSummaryResponse(
        Long id,
        String name,
        String email,
        Role role,
        boolean active,
        Instant createdAt
) {

    public static UserSummaryResponse from(User user) {
        return new UserSummaryResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getRole(),
                user.isActive(),
                user.getCreatedAt()
        );
    }
}
