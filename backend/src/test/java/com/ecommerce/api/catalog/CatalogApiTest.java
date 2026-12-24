package com.ecommerce.api.catalog;

import com.ecommerce.api.TestcontainersConfiguration;
import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.matchesPattern;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class CatalogApiTest {

    private static final String CONTEXT_PATH = "/api";

    @Autowired
    private MockMvc mockMvc;

    @Test
    void listsFirstPageOfActiveProductsSortedByName() throws Exception {
        mockMvc.perform(apiGet("/products"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(12))
                .andExpect(jsonPath("$.totalElements").value(16))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.content", hasSize(12)))
                .andExpect(jsonPath("$.content[0].name").value("Adjustable Dumbbells"))
                .andExpect(jsonPath("$.content[0].category.slug").value("sports"))
                .andExpect(jsonPath("$.content[0].description").doesNotExist())
                .andExpect(jsonPath("$.content[0].imageUrl").value(matchesPattern("^https://images\\.pexels\\.com/.*")));
    }

    @Test
    void returnsSecondPageWithRemainingProducts() throws Exception {
        mockMvc.perform(apiGet("/products").param("page", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.totalElements").value(16))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.content", hasSize(4)));
    }

    @Test
    void sortsByPriceAscendingAndDescending() throws Exception {
        mockMvc.perform(apiGet("/products").param("sort", "price,asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].name").value("Insulated Sports Bottle"))
                .andExpect(jsonPath("$.content[0].price").value(27.5));

        mockMvc.perform(apiGet("/products").param("sort", "price,desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].name").value("Smartwatch"))
                .andExpect(jsonPath("$.content[0].price").value(199.5));
    }

    @Test
    void filtersByNameCaseInsensitive() throws Exception {
        mockMvc.perform(apiGet("/products").param("name", "KEYboard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].name").value("Mechanical Keyboard"))
                .andExpect(jsonPath("$.content[0].stock").value(0));
    }

    @Test
    void filtersByCategorySlug() throws Exception {
        mockMvc.perform(apiGet("/products").param("category", "sports"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(4))
                .andExpect(jsonPath("$.content[*].category.slug", everyItem(is("sports"))))
                .andExpect(jsonPath("$.content[*].name", hasItems(
                        "Adjustable Dumbbells", "Cycling Helmet", "Insulated Sports Bottle", "Yoga Mat")));
    }

    @Test
    void filtersByMultipleCategoriesAndIncludesAllWhenNoneSelected() throws Exception {
        mockMvc.perform(apiGet("/products").param("category", "electronics", "sports"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(8))
                .andExpect(jsonPath("$.content[*].category.slug", everyItem(is(org.hamcrest.Matchers.oneOf("electronics", "sports")))));

        mockMvc.perform(apiGet("/products").param("category", ""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(16));
    }

    @Test
    void filtersByPriceRange() throws Exception {
        mockMvc.perform(apiGet("/products").param("minPrice", "50").param("maxPrice", "100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[*].name", contains(
                        "Bluetooth Speaker", "Polarized Sunglasses")));
    }

    @Test
    void combinesFiltersWithPaginationAndSorting() throws Exception {
        mockMvc.perform(apiGet("/products")
                        .param("category", "electronics")
                        .param("minPrice", "80")
                        .param("maxPrice", "200")
                        .param("sort", "price,desc")
                        .param("size", "2")
                        .param("page", "0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(4))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.content", hasSize(2)))
                .andExpect(jsonPath("$.content[0].name").value("Smartwatch"))
                .andExpect(jsonPath("$.content[1].name").value("Mechanical Keyboard"));
    }

    @Test
    void returnsEmptyPageWhenNothingMatches() throws Exception {
        mockMvc.perform(apiGet("/products").param("name", "no-such-product"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)))
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.totalPages").value(0));
    }

    @Test
    void rejectsInvalidQueryParameters() throws Exception {
        assertProblem("/products?page=-1", 400, "INVALID_PAGE");
        assertProblem("/products?size=0", 400, "INVALID_SIZE");
        assertProblem("/products?size=49", 400, "INVALID_SIZE");
        assertProblem("/products?minPrice=-1", 400, "INVALID_PRICE_RANGE");
        assertProblem("/products?maxPrice=-5", 400, "INVALID_PRICE_RANGE");
        assertProblem("/products?minPrice=100&maxPrice=50", 400, "INVALID_PRICE_RANGE");
        assertProblem("/products?sort=stock,asc", 400, "INVALID_SORT");
        assertProblem("/products?sort=name,sideways", 400, "INVALID_SORT");
        assertProblem("/products?size=abc", 400, "INVALID_PARAMETER");
    }

    @Test
    void returnsProductDetail() throws Exception {
        long id = findProductIdByName("Smartwatch");

        mockMvc.perform(apiGet("/products/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.name").value("Smartwatch"))
                .andExpect(jsonPath("$.description").isNotEmpty())
                .andExpect(jsonPath("$.price").value(199.5))
                .andExpect(jsonPath("$.stock").value(18))
                .andExpect(jsonPath("$.imageUrl").value(matchesPattern("^https://images\\.pexels\\.com/.*")))
                .andExpect(jsonPath("$.active").value(true))
                .andExpect(jsonPath("$.category.name").value("Electronics"))
                .andExpect(jsonPath("$.category.slug").value("electronics"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.updatedAt").isNotEmpty());
    }

    @Test
    void returnsNotFoundForMissingProduct() throws Exception {
        assertProblem("/products/999999", 404, "PRODUCT_NOT_FOUND");
    }

    @Test
    void rejectsInvalidPathVariableType() throws Exception {
        assertProblem("/products/abc", 400, "INVALID_PARAMETER");
    }

    @Test
    void createsProduct() throws Exception {
        long sportsId = findCategoryIdBySlug("sports");
        String body = productJson("Trail Running Cap", "Lightweight running cap.", "24.99", 10,
                "https://example.com/cap.jpg", sportsId);

        MvcResult result = mockMvc.perform(post(CONTEXT_PATH + "/products")
                        .contextPath(CONTEXT_PATH)
                        .cookie(adminCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", matchesPattern(".*/api/products/\\d+$")))
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.name").value("Trail Running Cap"))
                .andExpect(jsonPath("$.price").value(24.99))
                .andExpect(jsonPath("$.stock").value(10))
                .andExpect(jsonPath("$.active").value(true))
                .andExpect(jsonPath("$.category.slug").value("sports"))
                .andReturn();

        Number id = JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        String location = result.getResponse().getHeader("Location");
        assertNotNull(location);
        assertTrue(location.endsWith(CONTEXT_PATH + "/products/" + id.longValue()), "Unexpected Location: " + location);

        mockMvc.perform(apiGet("/products/" + id.longValue()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Trail Running Cap"))
                .andExpect(jsonPath("$.imageUrl").value("https://example.com/cap.jpg"));
    }

    @Test
    void createRejectsInvalidBody() throws Exception {
        String body = """
                {"name":" ","description":"","price":0,"stock":-1,"categoryId":null}
                """;

        mockMvc.perform(post(CONTEXT_PATH + "/products")
                        .contextPath(CONTEXT_PATH)
                        .cookie(adminCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.instance").value(CONTEXT_PATH + "/products"))
                .andExpect(jsonPath("$.errors", hasSize(5)))
                .andExpect(jsonPath("$.errors[*].field", hasItems("name", "description", "price", "stock", "categoryId")))
                .andExpect(jsonPath("$.errors[*].message", everyItem(is(org.hamcrest.Matchers.not(org.hamcrest.Matchers.emptyOrNullString())))));
    }

    @Test
    void createRejectsMalformedBodyAndUnknownCategory() throws Exception {
        mockMvc.perform(post(CONTEXT_PATH + "/products")
                        .contextPath(CONTEXT_PATH)
                        .cookie(adminCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{not json"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));

        String body = productJson("Unknown Category Product", "Description", "10.00", 1, null, 999999L);
        mockMvc.perform(post(CONTEXT_PATH + "/products")
                        .contextPath(CONTEXT_PATH)
                        .cookie(adminCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("CATEGORY_NOT_FOUND"));
    }

    @Test
    void updatesProduct() throws Exception {
        long id = findProductIdByName("Classic Sneakers");
        long fashionId = findCategoryIdBySlug("fashion");
        String body = productJson("Suede Sneakers", "Soft suede sneakers.", "115.00", 5,
                "https://example.com/sneakers.jpg", fashionId);

        mockMvc.perform(put(CONTEXT_PATH + "/products/" + id)
                        .contextPath(CONTEXT_PATH)
                        .cookie(adminCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.name").value("Suede Sneakers"))
                .andExpect(jsonPath("$.price").value(115.0))
                .andExpect(jsonPath("$.stock").value(5))
                .andExpect(jsonPath("$.category.slug").value("fashion"));
    }

    @Test
    void updateRejectsMissingProduct() throws Exception {
        long sportsId = findCategoryIdBySlug("sports");
        String body = productJson("Ghost Product", "Not stored anywhere.", "10.00", 1, null, sportsId);

        mockMvc.perform(put(CONTEXT_PATH + "/products/999999")
                        .contextPath(CONTEXT_PATH)
                        .cookie(adminCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("PRODUCT_NOT_FOUND"));
    }

    @Test
    void deletesProductLogically() throws Exception {
        long id = findProductIdByName("Yoga Mat");

        mockMvc.perform(delete(CONTEXT_PATH + "/products/" + id).contextPath(CONTEXT_PATH).cookie(adminCookie()))
                .andExpect(status().isNoContent());

        assertProblem("/products/" + id, 404, "PRODUCT_NOT_FOUND");

        mockMvc.perform(apiGet("/products").param("name", "Yoga Mat"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        mockMvc.perform(delete(CONTEXT_PATH + "/products/" + id).contextPath(CONTEXT_PATH).cookie(adminCookie()))
                .andExpect(status().isNoContent());
    }

    @Test
    void listsCategoriesSortedByName() throws Exception {
        mockMvc.perform(apiGet("/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(4)))
                .andExpect(jsonPath("$[*].name", contains("Electronics", "Fashion", "Home & Living", "Sports")))
                .andExpect(jsonPath("$[*].slug", contains("electronics", "fashion", "home-living", "sports")));
    }

    private MockHttpServletRequestBuilder apiGet(String path) {
        return get(CONTEXT_PATH + path).contextPath(CONTEXT_PATH);
    }

    private Cookie adminCookie() throws Exception {
        String credentials = """
                {"email":"admin@ecommerce.local","password":"Admin123!"}
                """;
        MvcResult result = mockMvc.perform(post(CONTEXT_PATH + "/auth/login")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(credentials))
                .andExpect(status().isOk())
                .andReturn();
        String setCookie = result.getResponse().getHeader("Set-Cookie");
        String token = setCookie.substring("access_token=".length(), setCookie.indexOf(';'));
        return new Cookie("access_token", token);
    }

    private void assertProblem(String path, int expectedStatus, String expectedCode) throws Exception {
        mockMvc.perform(apiGet(path))
                .andExpect(status().is(expectedStatus))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(expectedStatus))
                .andExpect(jsonPath("$.code").value(expectedCode))
                .andExpect(jsonPath("$.title").isNotEmpty())
                .andExpect(jsonPath("$.detail").isNotEmpty())
                .andExpect(jsonPath("$.instance").isNotEmpty());
    }

    private long findProductIdByName(String name) throws Exception {
        String json = mockMvc.perform(apiGet("/products").param("name", name).param("size", "48"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andReturn().getResponse().getContentAsString();
        Number id = JsonPath.read(json, "$.content[0].id");
        return id.longValue();
    }

    private long findCategoryIdBySlug(String slug) throws Exception {
        String json = mockMvc.perform(apiGet("/categories"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        List<Map<String, Object>> categories = JsonPath.read(json, "$");
        return categories.stream()
                .filter(category -> slug.equals(category.get("slug")))
                .map(category -> ((Number) category.get("id")).longValue())
                .findFirst()
                .orElseThrow();
    }

    private static String productJson(String name, String description, String price, int stock,
                                      String imageUrl, Long categoryId) {
        String imageValue = imageUrl == null ? "null" : "\"" + imageUrl + "\"";
        return """
                {
                  "name": "%s",
                  "description": "%s",
                  "price": %s,
                  "stock": %d,
                  "imageUrl": %s,
                  "categoryId": %d
                }
                """.formatted(name, description, price, stock, imageValue, categoryId);
    }
}
