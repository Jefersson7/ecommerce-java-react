package com.ecommerce.api.order.dto;

import com.ecommerce.api.order.Order;
import com.ecommerce.api.order.OrderStatus;

import java.math.BigDecimal;
import java.time.Instant;

public record OrderSummaryResponse(
        Long id,
        OrderStatus status,
        OrderCustomerResponse customer,
        BigDecimal total,
        long itemCount,
        Instant createdAt
) {

    public static OrderSummaryResponse from(Order order, long itemCount) {
        return new OrderSummaryResponse(
                order.getId(),
                order.getStatus(),
                OrderCustomerResponse.from(order.getUser()),
                order.getTotal(),
                itemCount,
                order.getCreatedAt()
        );
    }
}
