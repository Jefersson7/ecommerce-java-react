package com.ecommerce.api.order.dto;

import com.ecommerce.api.order.OrderItem;

import java.math.BigDecimal;

public record OrderItemResponse(
        Long productId,
        String productName,
        BigDecimal unitPrice,
        String imageUrl,
        int quantity,
        BigDecimal subtotal
) {

    public static OrderItemResponse from(OrderItem item) {
        return new OrderItemResponse(
                item.getProductId(),
                item.getProductName(),
                item.getUnitPrice(),
                item.getImageUrl(),
                item.getQuantity(),
                item.getSubtotal()
        );
    }
}
