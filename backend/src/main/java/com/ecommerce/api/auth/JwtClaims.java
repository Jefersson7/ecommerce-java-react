package com.ecommerce.api.auth;

import java.time.Instant;

public record JwtClaims(String email, String tokenId, Instant expiresAt) {
}
