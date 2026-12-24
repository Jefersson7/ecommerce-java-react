package com.ecommerce.api.catalog.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ProductRequest(
        @NotBlank
        @Size(max = 150)
        @Schema(example = "Wireless Headphones")
        String name,

        @NotBlank
        @Size(max = 5000)
        @Schema(example = "Over-ear wireless headphones with active noise cancellation.")
        String description,

        @NotNull
        @DecimalMin(value = "0.01")
        @Digits(integer = 8, fraction = 2)
        @Schema(example = "129.99")
        BigDecimal price,

        @NotNull
        @Min(0)
        @Schema(example = "24")
        Integer stock,

        @Size(max = 500)
        @Schema(example = "https://images.pexels.com/photos/16303233/pexels-photo-16303233.jpeg")
        String imageUrl,

        @NotNull
        @Positive
        @Schema(example = "1")
        Long categoryId
) {
}
