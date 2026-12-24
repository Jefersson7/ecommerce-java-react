package com.ecommerce.api.auth;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TokenRevocationServiceTest {

    @Mock
    private RevokedTokenRepository revokedTokenRepository;

    private TokenRevocationService tokenRevocationService;

    @BeforeEach
    void setUp() {
        tokenRevocationService = new TokenRevocationService(revokedTokenRepository);
    }

    @Test
    void revokeStoresUnexpiredTokenAndPrunesExpiredEntries() {
        Instant future = Instant.now().plusSeconds(60);
        when(revokedTokenRepository.existsByJti("jti-1")).thenReturn(false);

        tokenRevocationService.revoke("jti-1", future);

        verify(revokedTokenRepository).deleteByExpiresAtBefore(any());
        ArgumentCaptor<RevokedToken> captor = ArgumentCaptor.forClass(RevokedToken.class);
        verify(revokedTokenRepository).save(captor.capture());
        assertEquals("jti-1", captor.getValue().getJti());
        assertEquals(future, captor.getValue().getExpiresAt());
    }

    @Test
    void revokeSkipsTokensThatAreAlreadyExpired() {
        tokenRevocationService.revoke("jti-old", Instant.now().minusSeconds(60));

        verify(revokedTokenRepository).deleteByExpiresAtBefore(any());
        verify(revokedTokenRepository, never()).save(any());
    }

    @Test
    void revokeIsIdempotentWhenTokenIsAlreadyRevoked() {
        Instant future = Instant.now().plusSeconds(60);
        when(revokedTokenRepository.existsByJti("jti-1")).thenReturn(true);

        tokenRevocationService.revoke("jti-1", future);

        verify(revokedTokenRepository, never()).save(any());
    }

    @Test
    void isRevokedDelegatesToRepository() {
        when(revokedTokenRepository.existsByJti("jti-1")).thenReturn(true);

        assertTrue(tokenRevocationService.isRevoked("jti-1"));
        assertFalse(tokenRevocationService.isRevoked("jti-2"));
        assertFalse(tokenRevocationService.isRevoked(null));
        assertFalse(tokenRevocationService.isRevoked(" "));
    }
}
