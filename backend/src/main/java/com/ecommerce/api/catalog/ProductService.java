package com.ecommerce.api.catalog;

import com.ecommerce.api.common.dto.PageResponse;
import com.ecommerce.api.catalog.dto.ProductRequest;
import com.ecommerce.api.catalog.dto.ProductResponse;
import com.ecommerce.api.catalog.dto.ProductSummaryResponse;
import com.ecommerce.api.common.error.BadRequestException;
import com.ecommerce.api.common.error.ResourceNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

@Service
@Transactional(readOnly = true)
public class ProductService {

    static final int MAX_PAGE_SIZE = 48;

    private static final Map<String, String> SORT_FIELDS = Map.of(
            "name", "name",
            "price", "price",
            "createdAt", "createdAt"
    );

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;

    public ProductService(ProductRepository productRepository, CategoryRepository categoryRepository) {
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
    }

    public PageResponse<ProductSummaryResponse> search(
            String name,
            List<String> categories,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            int page,
            int size,
            String sort
    ) {
        return search(name, categories, minPrice, maxPrice, page, size, sort, null, false);
    }

    public PageResponse<ProductSummaryResponse> search(
            String name,
            List<String> categories,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            int page,
            int size,
            String sort,
            String status,
            boolean admin
    ) {
        validatePagination(page, size);
        validatePriceRange(minPrice, maxPrice);
        Boolean activeFilter = parseActiveFilter(status, admin);
        Pageable pageable = PageRequest.of(page, size, parseSort(sort));

        Page<Product> products = productRepository.findAll(
                ProductSpecifications.matches(
                        normalize(name), normalizeCategories(categories), minPrice, maxPrice, activeFilter),
                pageable
        );
        return PageResponse.from(products, ProductSummaryResponse::from);
    }

    public ProductResponse getById(Long id) {
        return getById(id, false);
    }

    public ProductResponse getById(Long id, boolean admin) {
        Product product = findProduct(id);
        if (!product.isActive() && !admin) {
            throw productNotFound(id);
        }
        return ProductResponse.from(product);
    }

    @Transactional
    public ProductResponse create(ProductRequest request) {
        Category category = findCategory(request.categoryId());
        Product product = new Product(
                request.name().trim(),
                request.description().trim(),
                request.price(),
                request.stock(),
                normalize(request.imageUrl()),
                category
        );
        return ProductResponse.from(productRepository.save(product));
    }

    @Transactional
    public ProductResponse update(Long id, ProductRequest request) {
        Product product = findProduct(id);
        Category category = findCategory(request.categoryId());
        product.update(
                request.name().trim(),
                request.description().trim(),
                request.price(),
                request.stock(),
                normalize(request.imageUrl()),
                category
        );
        return ProductResponse.from(productRepository.save(product));
    }

    @Transactional
    public void delete(Long id) {
        Product product = findProduct(id);
        product.deactivate();
        productRepository.save(product);
    }

    @Transactional
    public ProductResponse activate(Long id) {
        Product product = findProduct(id);
        product.activate();
        return ProductResponse.from(productRepository.save(product));
    }

    private Product findProduct(Long id) {
        return productRepository.findById(id).orElseThrow(() -> productNotFound(id));
    }

    private Category findCategory(Long categoryId) {
        return categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "CATEGORY_NOT_FOUND", "Category %d was not found".formatted(categoryId)));
    }

    private static ResourceNotFoundException productNotFound(Long id) {
        return new ResourceNotFoundException("PRODUCT_NOT_FOUND", "Product %d was not found".formatted(id));
    }

    private static Boolean parseActiveFilter(String status, boolean admin) {
        if (status == null || status.isBlank()) {
            return Boolean.TRUE;
        }
        return switch (status.trim().toLowerCase(Locale.ROOT)) {
            case "active" -> Boolean.TRUE;
            case "inactive" -> {
                requireAdmin(admin);
                yield Boolean.FALSE;
            }
            case "all" -> {
                requireAdmin(admin);
                yield null;
            }
            default -> throw new BadRequestException(
                    "INVALID_STATUS",
                    "status must be one of: active, inactive, all"
            );
        };
    }

    private static void requireAdmin(boolean admin) {
        if (!admin) {
            throw new AccessDeniedException("Admin role is required to list inactive products");
        }
    }

    private static void validatePagination(int page, int size) {
        if (page < 0) {
            throw new BadRequestException("INVALID_PAGE", "page must be greater than or equal to 0");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new BadRequestException("INVALID_SIZE", "size must be between 1 and " + MAX_PAGE_SIZE);
        }
    }

    private static void validatePriceRange(BigDecimal minPrice, BigDecimal maxPrice) {
        if (minPrice != null && minPrice.signum() < 0) {
            throw new BadRequestException("INVALID_PRICE_RANGE", "minPrice must not be negative");
        }
        if (maxPrice != null && maxPrice.signum() < 0) {
            throw new BadRequestException("INVALID_PRICE_RANGE", "maxPrice must not be negative");
        }
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw new BadRequestException("INVALID_PRICE_RANGE", "minPrice must be less than or equal to maxPrice");
        }
    }

    private static Sort parseSort(String sort) {
        if (sort == null || sort.isBlank()) {
            return Sort.by(Sort.Direction.ASC, "name");
        }

        String[] parts = sort.split(",", -1);
        if (parts.length > 2) {
            throw invalidSort(sort);
        }

        String property = SORT_FIELDS.get(parts[0].trim());
        if (property == null) {
            throw invalidSort(sort);
        }

        Sort.Direction direction = Sort.Direction.ASC;
        if (parts.length == 2) {
            String rawDirection = parts[1].trim();
            if (rawDirection.equalsIgnoreCase("asc")) {
                direction = Sort.Direction.ASC;
            } else if (rawDirection.equalsIgnoreCase("desc")) {
                direction = Sort.Direction.DESC;
            } else {
                throw invalidSort(sort);
            }
        }
        return Sort.by(direction, property);
    }

    private static BadRequestException invalidSort(String sort) {
        return new BadRequestException(
                "INVALID_SORT",
                "Unsupported sort '%s'. Allowed fields: name, price, createdAt (e.g. price,asc)".formatted(sort)
        );
    }

    private static String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static List<String> normalizeCategories(List<String> categories) {
        if (categories == null || categories.isEmpty()) {
            return null;
        }
        List<String> normalized = categories.stream()
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(value -> !value.isEmpty())
                .distinct()
                .toList();
        return normalized.isEmpty() ? null : normalized;
    }
}
