package com.ecommerce.api.auth;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class TokenRevocationService {

    private final RevokedTokenRepository revokedTokenRepository;

    public TokenRevocationService(RevokedTokenRepository revokedTokenRepository) {
        this.revokedTokenRepository = revokedTokenRepository;
    }

    @Transactional
    public void revoke(String jti, Instant expiresAt) {
        Instant now = Instant.now();
        revokedTokenRepository.deleteByExpiresAtBefore(now);
        if (jti == null || jti.isBlank() || !expiresAt.isAfter(now)) {
            return;
        }
        if (!revokedTokenRepository.existsByJti(jti)) {
            revokedTokenRepository.save(new RevokedToken(jti, expiresAt));
        }
    }

    @Transactional(readOnly = true)
    public boolean isRevoked(String jti) {
        return jti != null && !jti.isBlank() && revokedTokenRepository.existsByJti(jti);
    }
}
