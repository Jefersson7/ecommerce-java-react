package com.ecommerce.api.auth;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JwtServiceTest {

    private static final String SECRET = "test-secret-0123456789abcdef-0123456789abcdef";

    private final JwtService jwtService = new JwtService(
            new AuthProperties(SECRET, Duration.ofHours(2), false, List.of("http://localhost:5173")));

    @Test
    void generatesTokenWithEmailClaimAndParsesIt() {
        Customer customer = new Customer("Jane", "jane@example.com", "hash");

        String token = jwtService.generateToken(customer);

        assertNotNull(token);
        assertEquals(Optional.of("jane@example.com"), jwtService.extractEmail(token));
    }

    @Test
    void generatesTokenWithUniqueIdAndExpiration() {
        Customer customer = new Customer("Jane", "jane@example.com", "hash");

        String token = jwtService.generateToken(customer);
        JwtClaims claims = jwtService.parseToken(token).orElseThrow();
        String anotherToken = jwtService.generateToken(customer);
        JwtClaims anotherClaims = jwtService.parseToken(anotherToken).orElseThrow();

        assertEquals("jane@example.com", claims.email());
        assertNotNull(claims.tokenId());
        assertTrue(claims.expiresAt().isAfter(Instant.now()));
        assertNotEquals(claims.tokenId(), anotherClaims.tokenId());
    }

    @Test
    void rejectsTokenSignedWithAnotherSecret() {
        JwtService otherService = new JwtService(new AuthProperties(
                "another-secret-0123456789abcdef-0123456789abcdef", Duration.ofHours(2), false, List.of()));
        String foreignToken = otherService.generateToken(new Customer("Jane", "jane@example.com", "hash"));

        assertTrue(jwtService.extractEmail(foreignToken).isEmpty());
    }

    @Test
    void rejectsExpiredToken() {
        JwtService expiredTokenService = new JwtService(
                new AuthProperties(SECRET, Duration.ofSeconds(-60), false, List.of()));
        String expiredToken = expiredTokenService.generateToken(new Customer("Jane", "jane@example.com", "hash"));

        assertTrue(jwtService.extractEmail(expiredToken).isEmpty());
    }

    @Test
    void rejectsMalformedToken() {
        assertTrue(jwtService.extractEmail("not-a-valid-token").isEmpty());
    }

    @Test
    void rejectsShortSecret() {
        AuthProperties properties = new AuthProperties("too-short", Duration.ofHours(1), false, List.of());

        assertThrows(IllegalStateException.class, () -> new JwtService(properties));
    }
}
