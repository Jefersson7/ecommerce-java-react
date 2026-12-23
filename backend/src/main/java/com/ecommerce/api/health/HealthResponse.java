package com.ecommerce.api.health;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;

@Schema(description = "Current health of the API and its database connection")
public record HealthResponse(
        @Schema(description = "Overall service status", example = "UP")
        String status,
        @Schema(description = "Database connection status", example = "UP")
        String database,
        @Schema(description = "Time of the check (UTC)", example = "2026-01-01T12:00:00Z")
        Instant timestamp
) {
}
