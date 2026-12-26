package com.ecommerce.api.catalog.dto;

import com.ecommerce.api.catalog.Product;

import java.math.BigDecimal;

public record ProductSummaryResponse(
        Long id,
        String name,
        BigDecimal price,
        String imageUrl,
        int stock,
        boolean active,
        CategoryResponse category
) {

    public static ProductSummaryResponse from(Product product) {
        return new ProductSummaryResponse(
                product.getId(),
                product.getName(),
                product.getPrice(),
                product.getImageUrl(),
                product.getStock(),
                product.isActive(),
                CategoryResponse.from(product.getCategory())
        );
    }
}
