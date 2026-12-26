package com.ecommerce.api.order;

import com.ecommerce.api.auth.Customer;
import com.ecommerce.api.auth.UserRepository;
import com.ecommerce.api.catalog.Category;
import com.ecommerce.api.catalog.Product;
import com.ecommerce.api.catalog.ProductRepository;
import com.ecommerce.api.common.dto.PageResponse;
import com.ecommerce.api.common.error.BadRequestException;
import com.ecommerce.api.common.error.ConflictException;
import com.ecommerce.api.common.error.ResourceNotFoundException;
import com.ecommerce.api.common.error.UnauthorizedException;
import com.ecommerce.api.order.dto.CreateOrderRequest;
import com.ecommerce.api.order.dto.OrderItemCount;
import com.ecommerce.api.order.dto.OrderItemRequest;
import com.ecommerce.api.order.dto.OrderItemResponse;
import com.ecommerce.api.order.dto.OrderResponse;
import com.ecommerce.api.order.dto.OrderSummaryResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    private static final String EMAIL = "jane@example.com";

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private OrderItemRepository orderItemRepository;

    @Mock
    private ProductRepository productRepository;

    @Mock
    private UserRepository userRepository;

    private OrderService orderService;
    private Customer customer;

    @BeforeEach
    void setUp() {
        orderService = new OrderService(orderRepository, orderItemRepository, productRepository, userRepository);
        customer = new Customer("Jane Doe", EMAIL, "hash");
        ReflectionTestUtils.setField(customer, "id", 5L);
    }

    @Test
    void createOrderCalculatesSnapshotsTotalsAndDecrementsStock() {
        Product headphones = product(1L, "Wireless Headphones", "129.99", 24, true);
        Product toteBag = product(9L, "Canvas Tote Bag", "32.00", 5, true);
        when(userRepository.findByEmailIgnoreCase(EMAIL)).thenReturn(Optional.of(customer));
        when(productRepository.findAllByIdInForUpdate(List.of(1L, 9L))).thenReturn(List.of(headphones, toteBag));
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));

        OrderResponse response = orderService.createOrder(EMAIL, new CreateOrderRequest(List.of(
                new OrderItemRequest(9L, 3),
                new OrderItemRequest(1L, 2)
        )));

        assertEquals(OrderStatus.PENDING, response.status());
        assertEquals(new BigDecimal("355.98"), response.total());
        assertEquals(2, response.items().size());

        OrderItemResponse first = response.items().get(0);
        assertEquals(9L, first.productId());
        assertEquals("Canvas Tote Bag", first.productName());
        assertEquals(new BigDecimal("32.00"), first.unitPrice());
        assertEquals(3, first.quantity());
        assertEquals(new BigDecimal("96.00"), first.subtotal());

        OrderItemResponse second = response.items().get(1);
        assertEquals(1L, second.productId());
        assertEquals(new BigDecimal("129.99"), second.unitPrice());
        assertEquals(2, second.quantity());
        assertEquals(new BigDecimal("259.98"), second.subtotal());

        assertEquals(22, headphones.getStock());
        assertEquals(2, toteBag.getStock());
        verify(productRepository).findAllByIdInForUpdate(List.of(1L, 9L));
        verify(orderRepository).save(any(Order.class));
    }

    @Test
    void createOrderRejectsUnknownUser() {
        when(userRepository.findByEmailIgnoreCase(EMAIL)).thenReturn(Optional.empty());

        UnauthorizedException ex = assertThrows(UnauthorizedException.class, () -> orderService.createOrder(
                EMAIL, new CreateOrderRequest(List.of(new OrderItemRequest(1L, 1)))));

        assertEquals("UNAUTHENTICATED", ex.getCode());
        verifyNoInteractions(productRepository);
    }

    @Test
    void createOrderRejectsInactiveUser() {
        customer.deactivate();
        when(userRepository.findByEmailIgnoreCase(EMAIL)).thenReturn(Optional.of(customer));

        UnauthorizedException ex = assertThrows(UnauthorizedException.class, () -> orderService.createOrder(
                EMAIL, new CreateOrderRequest(List.of(new OrderItemRequest(1L, 1)))));

        assertEquals("UNAUTHENTICATED", ex.getCode());
    }

    @Test
    void createOrderRejectsDuplicatedProductsBeforeTouchingStock() {
        when(userRepository.findByEmailIgnoreCase(EMAIL)).thenReturn(Optional.of(customer));

        BadRequestException ex = assertThrows(BadRequestException.class, () -> orderService.createOrder(
                EMAIL, new CreateOrderRequest(List.of(
                        new OrderItemRequest(1L, 1),
                        new OrderItemRequest(1L, 2)
                ))));

        assertEquals("DUPLICATE_PRODUCT", ex.getCode());
        verifyNoInteractions(productRepository);
        verify(orderRepository, never()).save(any());
    }

    @Test
    void createOrderRejectsUnknownProductWithoutDecrementingOtherLines() {
        Product headphones = product(1L, "Wireless Headphones", "129.99", 24, true);
        when(userRepository.findByEmailIgnoreCase(EMAIL)).thenReturn(Optional.of(customer));
        when(productRepository.findAllByIdInForUpdate(List.of(1L, 99L))).thenReturn(List.of(headphones));

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class, () -> orderService.createOrder(
                EMAIL, new CreateOrderRequest(List.of(
                        new OrderItemRequest(1L, 2),
                        new OrderItemRequest(99L, 1)
                ))));

        assertEquals("PRODUCT_NOT_FOUND", ex.getCode());
        assertEquals(24, headphones.getStock());
        verify(orderRepository, never()).save(any());
    }

    @Test
    void createOrderRejectsInactiveProductWithoutDecrementingStock() {
        Product inactive = product(2L, "Old Product", "15.00", 10, false);
        when(userRepository.findByEmailIgnoreCase(EMAIL)).thenReturn(Optional.of(customer));
        when(productRepository.findAllByIdInForUpdate(List.of(2L))).thenReturn(List.of(inactive));

        ConflictException ex = assertThrows(ConflictException.class, () -> orderService.createOrder(
                EMAIL, new CreateOrderRequest(List.of(new OrderItemRequest(2L, 1)))));

        assertEquals("PRODUCT_UNAVAILABLE", ex.getCode());
        assertEquals(10, inactive.getStock());
    }

    @Test
    void createOrderRejectsInsufficientStockWithoutDecrementingAnything() {
        Product headphones = product(1L, "Wireless Headphones", "129.99", 24, true);
        Product dumbbells = product(14L, "Adjustable Dumbbells", "189.00", 7, true);
        when(userRepository.findByEmailIgnoreCase(EMAIL)).thenReturn(Optional.of(customer));
        when(productRepository.findAllByIdInForUpdate(List.of(1L, 14L))).thenReturn(List.of(headphones, dumbbells));

        ConflictException ex = assertThrows(ConflictException.class, () -> orderService.createOrder(
                EMAIL, new CreateOrderRequest(List.of(
                        new OrderItemRequest(1L, 2),
                        new OrderItemRequest(14L, 8)
                ))));

        assertEquals("INSUFFICIENT_STOCK", ex.getCode());
        assertTrue(ex.getMessage().contains("requested 8, available 7"), ex.getMessage());
        assertEquals(24, headphones.getStock());
        assertEquals(7, dumbbells.getStock());
        verify(orderRepository, never()).save(any());
    }

    @Test
    void listOrdersMapsSummariesWithAggregatedItemCounts() {
        Order first = order(10L, "259.98");
        Order second = order(11L, "32.00");
        Pageable pageable = ordersPageable(0, 10);
        when(orderRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(first, second), pageable, 2));
        when(orderItemRepository.countItemsByOrderIds(List.of(10L, 11L)))
                .thenReturn(List.of(new OrderItemCount(10L, 3L)));

        PageResponse<OrderSummaryResponse> result = orderService.listOrders(EMAIL, 0, 10);

        assertEquals(2, result.content().size());
        assertEquals(10L, result.content().get(0).id());
        assertEquals(3L, result.content().get(0).itemCount());
        assertEquals(new BigDecimal("259.98"), result.content().get(0).total());
        assertEquals(0L, result.content().get(1).itemCount());
        assertEquals(0, result.page());
        assertEquals(2, result.totalElements());
    }

    @Test
    void listOrdersSkipsItemCountQueryForEmptyPage() {
        Pageable pageable = ordersPageable(1, 10);
        when(orderRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(Page.empty(pageable));

        PageResponse<OrderSummaryResponse> result = orderService.listOrders(EMAIL, 1, 10);

        assertEquals(0, result.content().size());
        verifyNoInteractions(orderItemRepository);
    }

    @Test
    void listOrdersRejectsInvalidPagination() {
        BadRequestException invalidPage = assertThrows(BadRequestException.class,
                () -> orderService.listOrders(EMAIL, -1, 10));
        assertEquals("INVALID_PAGE", invalidPage.getCode());

        BadRequestException invalidSize = assertThrows(BadRequestException.class,
                () -> orderService.listOrders(EMAIL, 0, 51));
        assertEquals("INVALID_SIZE", invalidSize.getCode());

        BadRequestException zeroSize = assertThrows(BadRequestException.class,
                () -> orderService.listOrders(EMAIL, 0, 0));
        assertEquals("INVALID_SIZE", zeroSize.getCode());
        verifyNoInteractions(orderRepository);
    }

    @Test
    void getOrderReturnsOwnOrderWithItems() {
        Product headphones = product(1L, "Wireless Headphones", "129.99", 24, true);
        Order order = order(10L, "129.99");
        order.addItem(new OrderItem(headphones, 1));
        when(orderRepository.findByIdAndUserEmailWithItems(10L, EMAIL)).thenReturn(Optional.of(order));

        OrderResponse response = orderService.getOrder(EMAIL, 10L);

        assertEquals(10L, response.id());
        assertEquals(1, response.items().size());
        assertEquals("Wireless Headphones", response.items().get(0).productName());
    }

    @Test
    void getOrderThrowsNotFoundForMissingOrForeignOrders() {
        when(orderRepository.findByIdAndUserEmailWithItems(99L, EMAIL)).thenReturn(Optional.empty());

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class,
                () -> orderService.getOrder(EMAIL, 99L));

        assertEquals("ORDER_NOT_FOUND", ex.getCode());
    }

    @Test
    void confirmOrderTransitionsPendingOrderToConfirmed() {
        Order order = order(10L, "129.99");
        when(orderRepository.findByIdAndUserEmailForUpdate(10L, EMAIL)).thenReturn(Optional.of(order));
        when(orderRepository.save(order)).thenReturn(order);

        OrderResponse response = orderService.confirmOrder(EMAIL, 10L);

        assertEquals(OrderStatus.CONFIRMED, response.status());
        assertEquals(OrderStatus.CONFIRMED, order.getStatus());
        verify(orderRepository).save(order);
    }

    @Test
    void confirmOrderRejectsNonPendingOrders() {
        Order order = order(10L, "129.99");
        order.confirm();
        when(orderRepository.findByIdAndUserEmailForUpdate(10L, EMAIL)).thenReturn(Optional.of(order));

        ConflictException ex = assertThrows(ConflictException.class,
                () -> orderService.confirmOrder(EMAIL, 10L));

        assertEquals("INVALID_ORDER_STATUS", ex.getCode());
        verify(orderRepository, never()).save(any());
    }

    @Test
    void confirmOrderThrowsNotFoundForForeignOrders() {
        when(orderRepository.findByIdAndUserEmailForUpdate(10L, EMAIL)).thenReturn(Optional.empty());

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class,
                () -> orderService.confirmOrder(EMAIL, 10L));

        assertEquals("ORDER_NOT_FOUND", ex.getCode());
    }

    @Test
    void cancelOrderReleasesReservedStockAndMarksOrderCancelled() {
        Product dumbbells = product(14L, "Adjustable Dumbbells", "189.00", 2, true);
        Order order = order(10L, "567.00");
        order.addItem(new OrderItem(dumbbells, 3));
        when(orderRepository.findByIdAndUserEmailForUpdate(10L, EMAIL)).thenReturn(Optional.of(order));
        when(productRepository.findAllByIdInForUpdate(List.of(14L))).thenReturn(List.of(dumbbells));
        when(orderRepository.save(order)).thenReturn(order);

        OrderResponse response = orderService.cancelOrder(EMAIL, 10L);

        assertEquals(OrderStatus.CANCELLED, response.status());
        assertEquals(5, dumbbells.getStock());
        verify(productRepository).findAllByIdInForUpdate(List.of(14L));
        verify(orderRepository).save(order);
    }

    @Test
    void cancelOrderRejectsNonPendingOrdersWithoutTouchingStock() {
        Order order = order(10L, "129.99");
        order.confirm();
        when(orderRepository.findByIdAndUserEmailForUpdate(10L, EMAIL)).thenReturn(Optional.of(order));

        ConflictException ex = assertThrows(ConflictException.class,
                () -> orderService.cancelOrder(EMAIL, 10L));

        assertEquals("INVALID_ORDER_STATUS", ex.getCode());
        verify(productRepository, never()).findAllByIdInForUpdate(anyCollection());
        verify(orderRepository, never()).save(any());
    }

    @Test
    void cancelOrderThrowsNotFoundForForeignOrders() {
        when(orderRepository.findByIdAndUserEmailForUpdate(10L, EMAIL)).thenReturn(Optional.empty());

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class,
                () -> orderService.cancelOrder(EMAIL, 10L));

        assertEquals("ORDER_NOT_FOUND", ex.getCode());
    }

    @Test
    void cancelOrderIgnoresMissingProductsWhenRestoringStock() {
        Product headphones = product(1L, "Wireless Headphones", "129.99", 0, true);
        Order order = order(10L, "129.99");
        order.addItem(new OrderItem(headphones, 1));
        when(orderRepository.findByIdAndUserEmailForUpdate(10L, EMAIL)).thenReturn(Optional.of(order));
        when(productRepository.findAllByIdInForUpdate(List.of(1L))).thenReturn(List.of());
        when(orderRepository.save(order)).thenReturn(order);

        OrderResponse response = orderService.cancelOrder(EMAIL, 10L);

        assertEquals(OrderStatus.CANCELLED, response.status());
        assertEquals(0, headphones.getStock());
    }

    private static Pageable ordersPageable(int page, int size) {
        return PageRequest.of(
                page,
                size,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"))
        );
    }

    private static Product product(long id, String name, String price, int stock, boolean active) {
        Category category = new Category("Electronics", "electronics");
        Product product = new Product(name, "Description", new BigDecimal(price), stock, "https://img", category);
        ReflectionTestUtils.setField(product, "id", id);
        if (!active) {
            product.deactivate();
        }
        return product;
    }

    private static Order order(long id, String total) {
        Customer user = new Customer("Jane Doe", EMAIL, "hash");
        ReflectionTestUtils.setField(user, "id", 5L);
        Order order = new Order(user);
        ReflectionTestUtils.setField(order, "id", id);
        ReflectionTestUtils.setField(order, "total", new BigDecimal(total));
        return order;
    }
}
