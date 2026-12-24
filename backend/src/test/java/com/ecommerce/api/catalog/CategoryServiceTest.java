package com.ecommerce.api.catalog;

import com.ecommerce.api.catalog.dto.CategoryResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CategoryServiceTest {

    @Mock
    private CategoryRepository categoryRepository;

    @InjectMocks
    private CategoryService categoryService;

    @Test
    void listAllMapsCategoriesInRepositoryOrder() {
        when(categoryRepository.findAllByOrderByNameAsc()).thenReturn(List.of(
                new Category("Electronics", "electronics"),
                new Category("Fashion", "fashion")
        ));

        List<CategoryResponse> result = categoryService.listAll();

        assertEquals(2, result.size());
        assertEquals("Electronics", result.get(0).name());
        assertEquals("electronics", result.get(0).slug());
        assertEquals("Fashion", result.get(1).name());
        assertEquals("fashion", result.get(1).slug());
    }
}
