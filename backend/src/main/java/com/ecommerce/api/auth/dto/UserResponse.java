package com.ecommerce.api.auth.dto;

import com.ecommerce.api.auth.Role;
import com.ecommerce.api.auth.User;

public record UserResponse(Long id, String name, String email, Role role) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getRole());
    }
}
