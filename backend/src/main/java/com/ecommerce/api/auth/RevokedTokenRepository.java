package com.ecommerce.api.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;

public interface RevokedTokenRepository extends JpaRepository<RevokedToken, String> {

    boolean existsByJti(String jti);

    long deleteByExpiresAtBefore(Instant cutoff);
}
