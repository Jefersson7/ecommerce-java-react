package com.ecommerce.api.catalog;

import com.ecommerce.api.common.dto.PageResponse;
import com.ecommerce.api.catalog.dto.ProductRequest;
import com.ecommerce.api.catalog.dto.ProductResponse;
import com.ecommerce.api.catalog.dto.ProductSummaryResponse;
import com.ecommerce.api.common.error.BadRequestException;
import com.ecommerce.api.common.error.ResourceNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.function.Executable;
import org.mockito.ArgumentCaptor;
import org.mockito.ArgumentMatchers;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock
    private ProductRepository productRepository;

    @Mock
    private CategoryRepository categoryRepository;

    private ProductService productService;
    private Category electronics;
    private Category fashion;
    private Product headphones;

    @BeforeEach
    void setUp() {
        productService = new ProductService(productRepository, categoryRepository);
        electronics = new Category("Electronics", "electronics");
        fashion = new Category("Fashion", "fashion");
        headphones = new Product(
                "Wireless Headphones",
                "Great sound",
                new BigDecimal("129.99"),
                24,
                "https://example.com/headphones.jpg",
                electronics
        );
    }

    @Test
    void searchMapsPageWithRequestedPaginationAndSort() {
        Pageable expectedPageable = PageRequest.of(0, 12, Sort.by(Sort.Direction.ASC, "price"));
        Page<Product> page = new PageImpl<>(List.of(headphones), expectedPageable, 16);
        when(productRepository.findAll(ArgumentMatchers.<Specification<Product>>any(), eq(expectedPageable)))
                .thenReturn(page);

        PageResponse<ProductSummaryResponse> result = productService.search(
                "  head  ", List.of(" electronics "), new BigDecimal("50"), new BigDecimal("200"), 0, 12, "price,asc");

        assertEquals(1, result.content().size());
        ProductSummaryResponse item = result.content().get(0);
        assertEquals("Wireless Headphones", item.name());
        assertEquals(new BigDecimal("129.99"), item.price());
        assertEquals("https://example.com/headphones.jpg", item.imageUrl());
        assertEquals(24, item.stock());
        assertEquals("electronics", item.category().slug());
        assertEquals(0, result.page());
        assertEquals(12, result.size());
        assertEquals(16, result.totalElements());
        assertEquals(2, result.totalPages());

        ArgumentCaptor<Pageable> captor = ArgumentCaptor.forClass(Pageable.class);
        verify(productRepository).findAll(ArgumentMatchers.<Specification<Product>>any(), captor.capture());
        assertEquals(expectedPageable, captor.getValue());
    }

    @Test
    void searchAcceptsBlankFiltersAndUsesDefaultSort() {
        Pageable defaultPageable = PageRequest.of(0, 12, Sort.by(Sort.Direction.ASC, "name"));
        when(productRepository.findAll(ArgumentMatchers.<Specification<Product>>any(), eq(defaultPageable)))
                .thenReturn(Page.empty());

        PageResponse<ProductSummaryResponse> result = productService.search("   ", List.of(" "), null, null, 0, 12, " ");

        assertEquals(0, result.totalElements());
        verify(productRepository).findAll(ArgumentMatchers.<Specification<Product>>any(), eq(defaultPageable));
    }

    @Test
    void searchRejectsInvalidPaginationAndFilters() {
        assertBadRequest("INVALID_PAGE", () -> productService.search(null, null, null, null, -1, 12, "name,asc"));
        assertBadRequest("INVALID_SIZE", () -> productService.search(null, null, null, null, 0, 0, "name,asc"));
        assertBadRequest("INVALID_SIZE", () -> productService.search(null, null, null, null, 0, 49, "name,asc"));
        assertBadRequest("INVALID_PRICE_RANGE", () ->
                productService.search(null, null, new BigDecimal("-1"), null, 0, 12, "name,asc"));
        assertBadRequest("INVALID_PRICE_RANGE", () ->
                productService.search(null, null, null, new BigDecimal("-1"), 0, 12, "name,asc"));
        assertBadRequest("INVALID_PRICE_RANGE", () ->
                productService.search(null, null, new BigDecimal("100"), new BigDecimal("50"), 0, 12, "name,asc"));
        assertBadRequest("INVALID_SORT", () -> productService.search(null, null, null, null, 0, 12, "stock,asc"));
        assertBadRequest("INVALID_SORT", () -> productService.search(null, null, null, null, 0, 12, "name,up"));
        assertBadRequest("INVALID_SORT", () -> productService.search(null, null, null, null, 0, 12, "name,asc,extra"));

        verifyNoInteractions(productRepository);
    }

    @Test
    void getByIdReturnsActiveProduct() {
        when(productRepository.findById(1L)).thenReturn(Optional.of(headphones));

        ProductResponse response = productService.getById(1L);

        assertEquals("Wireless Headphones", response.name());
        assertEquals("Great sound", response.description());
        assertEquals(new BigDecimal("129.99"), response.price());
        assertEquals(24, response.stock());
        assertTrue(response.active());
        assertEquals("Electronics", response.category().name());
    }

    @Test
    void getByIdThrowsNotFoundWhenProductIsInactive() {
        headphones.deactivate();
        when(productRepository.findById(1L)).thenReturn(Optional.of(headphones));

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class, () -> productService.getById(1L));

        assertEquals("PRODUCT_NOT_FOUND", ex.getCode());
    }

    @Test
    void getByIdThrowsNotFoundWhenProductDoesNotExist() {
        when(productRepository.findById(99L)).thenReturn(Optional.empty());

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class, () -> productService.getById(99L));

        assertEquals("PRODUCT_NOT_FOUND", ex.getCode());
    }

    @Test
    void createSavesNormalizedProduct() {
        when(categoryRepository.findById(1L)).thenReturn(Optional.of(electronics));
        when(productRepository.save(any(Product.class))).thenAnswer(invocation -> invocation.getArgument(0));
        ProductRequest request = new ProductRequest(
                "  Smartwatch  ", "  Modern smartwatch  ", new BigDecimal("199.50"), 18, "   ", 1L);

        ProductResponse response = productService.create(request);

        assertEquals("Smartwatch", response.name());
        assertEquals("Modern smartwatch", response.description());
        assertEquals(new BigDecimal("199.50"), response.price());
        assertEquals(18, response.stock());
        assertNull(response.imageUrl());
        assertTrue(response.active());
        assertEquals("electronics", response.category().slug());

        ArgumentCaptor<Product> captor = ArgumentCaptor.forClass(Product.class);
        verify(productRepository).save(captor.capture());
        assertEquals("Smartwatch", captor.getValue().getName());
        assertTrue(captor.getValue().isActive());
    }

    @Test
    void createThrowsNotFoundWhenCategoryDoesNotExist() {
        when(categoryRepository.findById(99L)).thenReturn(Optional.empty());
        ProductRequest request = new ProductRequest(
                "Smartwatch", "Modern smartwatch", new BigDecimal("199.50"), 18, null, 99L);

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class, () -> productService.create(request));

        assertEquals("CATEGORY_NOT_FOUND", ex.getCode());
        verify(productRepository, never()).save(any());
    }

    @Test
    void updateChangesExistingProduct() {
        when(productRepository.findById(1L)).thenReturn(Optional.of(headphones));
        when(categoryRepository.findById(2L)).thenReturn(Optional.of(fashion));
        when(productRepository.save(any(Product.class))).thenAnswer(invocation -> invocation.getArgument(0));
        ProductRequest request = new ProductRequest(
                "Denim Jacket", "Classic denim jacket", new BigDecimal("79.90"), 15, "https://example.com/jacket.jpg", 2L);

        ProductResponse response = productService.update(1L, request);

        assertEquals("Denim Jacket", response.name());
        assertEquals("Classic denim jacket", response.description());
        assertEquals(new BigDecimal("79.90"), response.price());
        assertEquals(15, response.stock());
        assertEquals("https://example.com/jacket.jpg", response.imageUrl());
        assertEquals("fashion", response.category().slug());
        verify(productRepository).save(headphones);
    }

    @Test
    void updateThrowsNotFoundWhenProductDoesNotExist() {
        when(productRepository.findById(99L)).thenReturn(Optional.empty());
        ProductRequest request = new ProductRequest(
                "Denim Jacket", "Classic denim jacket", new BigDecimal("79.90"), 15, null, 2L);

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class, () -> productService.update(99L, request));

        assertEquals("PRODUCT_NOT_FOUND", ex.getCode());
        verifyNoInteractions(categoryRepository);
    }

    @Test
    void deleteDeactivatesProduct() {
        when(productRepository.findById(1L)).thenReturn(Optional.of(headphones));

        productService.delete(1L);

        assertFalse(headphones.isActive());
        verify(productRepository).save(headphones);
    }

    @Test
    void deleteThrowsNotFoundWhenProductDoesNotExist() {
        when(productRepository.findById(99L)).thenReturn(Optional.empty());

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class, () -> productService.delete(99L));

        assertEquals("PRODUCT_NOT_FOUND", ex.getCode());
        verify(productRepository, never()).save(any());
    }

    @Test
    void searchAllowsAdminToFilterInactiveAndAllProducts() {
        Pageable expectedPageable = PageRequest.of(0, 12, Sort.by(Sort.Direction.ASC, "name"));
        when(productRepository.findAll(ArgumentMatchers.<Specification<Product>>any(), eq(expectedPageable)))
                .thenReturn(Page.empty());

        productService.search(null, null, null, null, 0, 12, "name,asc", "inactive", true);
        productService.search(null, null, null, null, 0, 12, "name,asc", "all", true);
        productService.search(null, null, null, null, 0, 12, "name,asc", "active", false);

        verify(productRepository, org.mockito.Mockito.times(3))
                .findAll(ArgumentMatchers.<Specification<Product>>any(), eq(expectedPageable));
    }

    @Test
    void searchRejectsNonAdminStatusFiltersAndInvalidStatus() {
        AccessDeniedException forbidden = assertThrows(AccessDeniedException.class,
                () -> productService.search(null, null, null, null, 0, 12, "name,asc", "all", false));
        assertEquals("Admin role is required to list inactive products", forbidden.getMessage());
        assertThrows(AccessDeniedException.class,
                () -> productService.search(null, null, null, null, 0, 12, "name,asc", "inactive", false));

        assertBadRequest("INVALID_STATUS", () ->
                productService.search(null, null, null, null, 0, 12, "name,asc", "deleted", true));
        verifyNoInteractions(productRepository);
    }

    @Test
    void getByIdAllowsAdminToSeeInactiveProduct() {
        headphones.deactivate();
        when(productRepository.findById(1L)).thenReturn(Optional.of(headphones));

        ProductResponse response = productService.getById(1L, true);

        assertEquals("Wireless Headphones", response.name());
        assertFalse(response.active());
    }

    @Test
    void activateReactivatesProduct() {
        headphones.deactivate();
        when(productRepository.findById(1L)).thenReturn(Optional.of(headphones));
        when(productRepository.save(headphones)).thenReturn(headphones);

        ProductResponse response = productService.activate(1L);

        assertTrue(response.active());
        assertTrue(headphones.isActive());
        verify(productRepository).save(headphones);
    }

    @Test
    void activateThrowsNotFoundWhenProductDoesNotExist() {
        when(productRepository.findById(99L)).thenReturn(Optional.empty());

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class,
                () -> productService.activate(99L));

        assertEquals("PRODUCT_NOT_FOUND", ex.getCode());
        verify(productRepository, never()).save(any());
    }

    private static void assertBadRequest(String expectedCode, Executable executable) {
        BadRequestException ex = assertThrows(BadRequestException.class, executable);
        assertNotNull(ex.getCode());
        assertEquals(expectedCode, ex.getCode());
    }
}
