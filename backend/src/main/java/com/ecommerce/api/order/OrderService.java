package com.ecommerce.api.order;

import com.ecommerce.api.auth.User;
import com.ecommerce.api.auth.UserRepository;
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
import com.ecommerce.api.order.dto.OrderResponse;
import com.ecommerce.api.order.dto.OrderSummaryResponse;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class OrderService {

    static final int MAX_PAGE_SIZE = 50;

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

    public OrderService(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            ProductRepository productRepository,
            UserRepository userRepository
    ) {
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public OrderResponse createOrder(String email, CreateOrderRequest request) {
        User user = userRepository.findByEmailIgnoreCase(email)
                .filter(User::isActive)
                .orElseThrow(() -> new UnauthorizedException("UNAUTHENTICATED", "Authentication is required"));

        List<OrderItemRequest> lines = request.items();
        Set<Long> seenProductIds = new HashSet<>();
        for (OrderItemRequest line : lines) {
            if (!seenProductIds.add(line.productId())) {
                throw new BadRequestException(
                        "DUPLICATE_PRODUCT",
                        "Product %d is duplicated in the order".formatted(line.productId())
                );
            }
        }

        List<Long> sortedProductIds = lines.stream()
                .map(OrderItemRequest::productId)
                .sorted()
                .toList();
        Map<Long, Product> productsById = productRepository.findAllByIdInForUpdate(sortedProductIds).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));

        for (OrderItemRequest line : lines) {
            Product product = productsById.get(line.productId());
            if (product == null) {
                throw new ResourceNotFoundException(
                        "PRODUCT_NOT_FOUND",
                        "Product %d was not found".formatted(line.productId())
                );
            }
            if (!product.isActive()) {
                throw new ConflictException(
                        "PRODUCT_UNAVAILABLE",
                        "Product '%s' is not available".formatted(product.getName())
                );
            }
            if (line.quantity() > product.getStock()) {
                throw new ConflictException(
                        "INSUFFICIENT_STOCK",
                        "Insufficient stock for '%s': requested %d, available %d"
                                .formatted(product.getName(), line.quantity(), product.getStock())
                );
            }
        }

        Order order = new Order(user);
        for (OrderItemRequest line : lines) {
            Product product = productsById.get(line.productId());
            product.decreaseStock(line.quantity());
            order.addItem(new OrderItem(product, line.quantity()));
        }

        Order saved = orderRepository.save(order);
        return OrderResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderSummaryResponse> listOrders(String email, int page, int size) {
        return listOrders(email, false, null, page, size);
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderSummaryResponse> listOrders(
            String email,
            boolean admin,
            OrderStatus status,
            int page,
            int size
    ) {
        validatePagination(page, size);
        Pageable pageable = PageRequest.of(
                page,
                size,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"))
        );
        Specification<Order> specification = orderSpecification(email, admin, status);
        Page<Order> orders = orderRepository.findAll(specification, pageable);

        List<Long> orderIds = orders.getContent().stream().map(Order::getId).toList();
        Map<Long, Long> itemCounts = orderIds.isEmpty()
                ? Map.of()
                : orderItemRepository.countItemsByOrderIds(orderIds).stream()
                        .collect(Collectors.toMap(OrderItemCount::orderId, OrderItemCount::itemCount));

        return PageResponse.from(orders, order ->
                OrderSummaryResponse.from(order, itemCounts.getOrDefault(order.getId(), 0L)));
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrder(String email, Long id) {
        return getOrder(email, false, id);
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrder(String email, boolean admin, Long id) {
        Optional<Order> order = admin
                ? orderRepository.findByIdWithItemsAndUser(id)
                : orderRepository.findByIdAndUserEmailWithItems(id, email);
        return order.map(OrderResponse::from)
                .orElseThrow(() -> orderNotFound(id));
    }

    @Transactional
    public OrderResponse confirmOrder(String email, Long id) {
        Order order = orderRepository.findByIdAndUserEmailForUpdate(id, email)
                .orElseThrow(() -> orderNotFound(id));
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new ConflictException(
                    "INVALID_ORDER_STATUS",
                    "Only PENDING orders can be confirmed"
            );
        }
        order.confirm();
        return OrderResponse.from(orderRepository.save(order));
    }

    @Transactional
    public OrderResponse cancelOrder(String email, Long id) {
        return cancelOrder(email, false, id);
    }

    @Transactional
    public OrderResponse cancelOrder(String email, boolean admin, Long id) {
        Optional<Order> lockedOrder = admin
                ? orderRepository.findByIdForUpdate(id)
                : orderRepository.findByIdAndUserEmailForUpdate(id, email);
        Order order = lockedOrder.orElseThrow(() -> orderNotFound(id));
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new ConflictException(
                    "INVALID_ORDER_STATUS",
                    "Only PENDING orders can be cancelled"
            );
        }

        List<Long> productIds = order.getItems().stream()
                .map(OrderItem::getProductId)
                .sorted()
                .toList();
        Map<Long, Product> productsById = productRepository.findAllByIdInForUpdate(productIds).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));
        for (OrderItem item : order.getItems()) {
            Product product = productsById.get(item.getProductId());
            if (product != null) {
                product.increaseStock(item.getQuantity());
            }
        }

        order.cancel();
        return OrderResponse.from(orderRepository.save(order));
    }

    private static Specification<Order> orderSpecification(String email, boolean admin, OrderStatus status) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (!admin) {
                predicates.add(cb.equal(
                        cb.lower(root.get("user").get("email")),
                        email.toLowerCase(Locale.ROOT)
                ));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static void validatePagination(int page, int size) {
        if (page < 0) {
            throw new BadRequestException("INVALID_PAGE", "page must be greater than or equal to 0");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new BadRequestException("INVALID_SIZE", "size must be between 1 and " + MAX_PAGE_SIZE);
        }
    }

    private static ResourceNotFoundException orderNotFound(Long id) {
        return new ResourceNotFoundException("ORDER_NOT_FOUND", "Order %d was not found".formatted(id));
    }
}
