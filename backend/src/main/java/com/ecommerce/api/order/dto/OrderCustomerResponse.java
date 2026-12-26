package com.ecommerce.api.order.dto;

import com.ecommerce.api.auth.User;

public record OrderCustomerResponse(Long id, String name, String email) {

    public static OrderCustomerResponse from(User user) {
        return new OrderCustomerResponse(user.getId(), user.getName(), user.getEmail());
    }
}
