package com.ecommerce.api.catalog;

import com.ecommerce.api.common.dto.PageResponse;
import com.ecommerce.api.catalog.dto.ProductRequest;
import com.ecommerce.api.catalog.dto.ProductResponse;
import com.ecommerce.api.catalog.dto.ProductSummaryResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.math.BigDecimal;
import java.net.URI;
import java.util.List;

@Tag(name = "Products", description = "Product catalog search and management")
@RestController
@RequestMapping("/products")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @Operation(summary = "Search products by name, category, price range and status")
    @GetMapping
    public PageResponse<ProductSummaryResponse> search(
            Authentication authentication,

            @Parameter(description = "Case-insensitive partial match on the product name")
            @RequestParam(required = false) String name,

            @Parameter(description = "Category slug; repeat the parameter to filter by multiple categories, e.g. category=electronics&category=sports")
            @RequestParam(required = false) List<String> category,

            @Parameter(description = "Minimum price (inclusive)")
            @RequestParam(required = false) BigDecimal minPrice,

            @Parameter(description = "Maximum price (inclusive)")
            @RequestParam(required = false) BigDecimal maxPrice,

            @Parameter(description = "Zero-based page index")
            @RequestParam(defaultValue = "0") int page,

            @Parameter(description = "Page size (1-48)")
            @RequestParam(defaultValue = "12") int size,

            @Parameter(description = "Sort as field,direction. Allowed fields: name, price, createdAt")
            @RequestParam(defaultValue = "name,asc") String sort,

            @Parameter(description = "Status filter: active (default), inactive or all (last two require ADMIN)")
            @RequestParam(required = false) String status
    ) {
        return productService.search(
                name, category, minPrice, maxPrice, page, size, sort, status, isAdmin(authentication));
    }

    @Operation(summary = "Get a product by id (inactive products require ADMIN)")
    @GetMapping("/{id}")
    public ProductResponse getById(Authentication authentication, @PathVariable Long id) {
        return productService.getById(id, isAdmin(authentication));
    }

    @Operation(summary = "Create a product")
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ProductResponse> create(@Valid @RequestBody ProductRequest request) {
        ProductResponse created = productService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(created.id())
                .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @Operation(summary = "Update a product")
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ProductResponse update(@PathVariable Long id, @Valid @RequestBody ProductRequest request) {
        return productService.update(id, request);
    }

    @Operation(summary = "Deactivate a product (soft delete)")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(@PathVariable Long id) {
        productService.delete(id);
    }

    @Operation(summary = "Reactivate a previously deactivated product")
    @PostMapping("/{id}/activate")
    @PreAuthorize("hasRole('ADMIN')")
    public ProductResponse activate(@PathVariable Long id) {
        return productService.activate(id);
    }

    private static boolean isAdmin(Authentication authentication) {
        return authentication != null
                && authentication.getAuthorities().stream()
                        .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }
}
