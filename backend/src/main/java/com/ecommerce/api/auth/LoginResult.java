package com.ecommerce.api.auth;

import com.ecommerce.api.auth.dto.UserResponse;

public record LoginResult(UserResponse user, String token) {
}
