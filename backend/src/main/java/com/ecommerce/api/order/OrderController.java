package com.ecommerce.api.order;

import com.ecommerce.api.common.dto.PageResponse;
import com.ecommerce.api.order.dto.CreateOrderRequest;
import com.ecommerce.api.order.dto.OrderResponse;
import com.ecommerce.api.order.dto.OrderSummaryResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;

@Tag(name = "Orders", description = "Order creation, history and status transitions")
@RestController
@RequestMapping("/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @Operation(summary = "Create a PENDING order, reserving stock and snapshotting prices")
    @PostMapping
    public ResponseEntity<OrderResponse> create(
            Authentication authentication,
            @Valid @RequestBody CreateOrderRequest request
    ) {
        OrderResponse created = orderService.createOrder(authentication.getName(), request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(created.id())
                .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @Operation(summary = "List orders, newest first (customers see their own, admins see all)")
    @GetMapping
    public PageResponse<OrderSummaryResponse> list(
            Authentication authentication,
            @Parameter(description = "Zero-based page index")
            @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Page size (1-50)")
            @RequestParam(defaultValue = "10") int size,
            @Parameter(description = "Optional status filter: PENDING, CONFIRMED or CANCELLED")
            @RequestParam(required = false) OrderStatus status
    ) {
        return orderService.listOrders(authentication.getName(), isAdmin(authentication), status, page, size);
    }

    @Operation(summary = "Get an order (owner or admin)")
    @GetMapping("/{id}")
    public OrderResponse getById(Authentication authentication, @PathVariable Long id) {
        return orderService.getOrder(authentication.getName(), isAdmin(authentication), id);
    }

    @Operation(summary = "Confirm a PENDING order")
    @PostMapping("/{id}/confirm")
    public OrderResponse confirm(Authentication authentication, @PathVariable Long id) {
        return orderService.confirmOrder(authentication.getName(), id);
    }

    @Operation(summary = "Cancel a PENDING order and release its reserved stock (owner or admin)")
    @PostMapping("/{id}/cancel")
    public OrderResponse cancel(Authentication authentication, @PathVariable Long id) {
        return orderService.cancelOrder(authentication.getName(), isAdmin(authentication), id);
    }

    private static boolean isAdmin(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }
}
