package com.ecommerce.api.order;

import com.ecommerce.api.TestcontainersConfiguration;
import com.jayway.jsonpath.JsonPath;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.servlet.http.Cookie;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class OrderApiTest {

    private static final String CONTEXT_PATH = "/api";
    private static final String ADMIN_EMAIL = "admin@ecommerce.local";
    private static final String ADMIN_PASSWORD = "Admin123!";
    private static final String CUSTOMER_PASSWORD = "Password123!";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Autowired
    private EntityManager entityManager;

    @Test
    void anonymousRequestsRequireAuthentication() throws Exception {
        String body = orderBody(List.of(new ProductLine(1L, 1)));

        mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));

        mockMvc.perform(apiGet("/orders")).andExpect(status().isUnauthorized());
        mockMvc.perform(apiGet("/orders/1")).andExpect(status().isUnauthorized());
        mockMvc.perform(apiPost("/orders/1/confirm")).andExpect(status().isUnauthorized());
        mockMvc.perform(apiPost("/orders/1/cancel")).andExpect(status().isUnauthorized());
    }

    @Test
    void createsPendingOrderReservingStockAndReturnsHistoryAndDetail() throws Exception {
        Cookie cookie = customerCookie("buyer@example.com");
        long headphonesId = productIdByName("Wireless Headphones");
        long smartwatchId = productIdByName("Smartwatch");
        assertStock(headphonesId, 24);
        assertStock(smartwatchId, 18);

        MvcResult created = mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderBody(List.of(new ProductLine(headphonesId, 2), new ProductLine(smartwatchId, 1)))))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", matchesPattern(".*/api/orders/\\d+$")))
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.total").value(459.48))
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.items[0].productId").value(headphonesId))
                .andExpect(jsonPath("$.items[0].productName").value("Wireless Headphones"))
                .andExpect(jsonPath("$.items[0].unitPrice").value(129.99))
                .andExpect(jsonPath("$.items[0].quantity").value(2))
                .andExpect(jsonPath("$.items[0].subtotal").value(259.98))
                .andExpect(jsonPath("$.items[0].imageUrl").value(matchesPattern("^https://images\\.pexels\\.com/.*")))
                .andExpect(jsonPath("$.items[1].productName").value("Smartwatch"))
                .andExpect(jsonPath("$.items[1].unitPrice").value(199.5))
                .andExpect(jsonPath("$.items[1].subtotal").value(199.5))
                .andReturn();

        long orderId = ((Number) JsonPath.read(created.getResponse().getContentAsString(), "$.id")).longValue();
        String location = created.getResponse().getHeader("Location");
        assertNotNull(location);
        assertTrue(location.endsWith(CONTEXT_PATH + "/orders/" + orderId), "Unexpected Location: " + location);

        assertStock(headphonesId, 22);
        assertStock(smartwatchId, 17);

        mockMvc.perform(apiGet("/orders").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.totalPages").value(1))
                .andExpect(jsonPath("$.content[0].id").value(orderId))
                .andExpect(jsonPath("$.content[0].status").value("PENDING"))
                .andExpect(jsonPath("$.content[0].total").value(459.48))
                .andExpect(jsonPath("$.content[0].itemCount").value(3))
                .andExpect(jsonPath("$.content[0].createdAt").isNotEmpty());

        mockMvc.perform(apiGet("/orders/" + orderId).contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(orderId))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.items[*].productName", hasItems("Wireless Headphones", "Smartwatch")));
    }

    @Test
    void listsOrdersNewestFirstWithPagination() throws Exception {
        Cookie cookie = customerCookie("paginated@example.com");
        long toteBagId = productIdByName("Canvas Tote Bag");
        long firstOrderId = createOrder(cookie, List.of(new ProductLine(toteBagId, 1)));
        long secondOrderId = createOrder(cookie, List.of(new ProductLine(toteBagId, 2)));

        mockMvc.perform(apiGet("/orders").contextPath(CONTEXT_PATH).cookie(cookie)
                        .param("size", "1").param("page", "0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].id").value(secondOrderId))
                .andExpect(jsonPath("$.content[0].itemCount").value(2));

        mockMvc.perform(apiGet("/orders").contextPath(CONTEXT_PATH).cookie(cookie)
                        .param("size", "1").param("page", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].id").value(firstOrderId));

        mockMvc.perform(apiGet("/orders").contextPath(CONTEXT_PATH).cookie(cookie).param("size", "51"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_SIZE"));
    }

    @Test
    void customerCannotSeeOrModifyAnotherUsersOrder() throws Exception {
        Cookie owner = customerCookie("owner@example.com");
        Cookie intruder = customerCookie("intruder@example.com");
        long toteBagId = productIdByName("Canvas Tote Bag");
        long orderId = createOrder(owner, List.of(new ProductLine(toteBagId, 1)));

        assertProblem(apiGet("/orders/" + orderId).contextPath(CONTEXT_PATH).cookie(intruder),
                404, "ORDER_NOT_FOUND");

        mockMvc.perform(apiGet("/orders").contextPath(CONTEXT_PATH).cookie(intruder))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        assertProblem(apiPost("/orders/" + orderId + "/confirm").contextPath(CONTEXT_PATH).cookie(intruder),
                404, "ORDER_NOT_FOUND");
        assertProblem(apiPost("/orders/" + orderId + "/cancel").contextPath(CONTEXT_PATH).cookie(intruder),
                404, "ORDER_NOT_FOUND");

        mockMvc.perform(apiGet("/orders/" + orderId).contextPath(CONTEXT_PATH).cookie(owner))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    void insufficientStockReturnsConflictWithoutSideEffects() throws Exception {
        Cookie cookie = customerCookie("stock@example.com");
        long dumbbellsId = productIdByName("Adjustable Dumbbells");
        assertStock(dumbbellsId, 7);

        mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderBody(List.of(new ProductLine(dumbbellsId, 8)))))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("INSUFFICIENT_STOCK"))
                .andExpect(jsonPath("$.detail").value(
                        org.hamcrest.Matchers.containsString("requested 8, available 7")));

        assertStock(dumbbellsId, 7);
        mockMvc.perform(apiGet("/orders").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        long keyboardId = productIdByName("Mechanical Keyboard");
        mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderBody(List.of(new ProductLine(keyboardId, 1)))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INSUFFICIENT_STOCK"));
    }

    @Test
    void sequentialOrdersCannotOversellStock() throws Exception {
        Cookie cookie = customerCookie("sequential@example.com");
        long dumbbellsId = productIdByName("Adjustable Dumbbells");

        createOrder(cookie, List.of(new ProductLine(dumbbellsId, 5)));
        assertStock(dumbbellsId, 2);

        mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderBody(List.of(new ProductLine(dumbbellsId, 3)))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INSUFFICIENT_STOCK"));

        assertStock(dumbbellsId, 2);
        mockMvc.perform(apiGet("/orders").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void rejectsUnknownProductsAndInvalidBodies() throws Exception {
        Cookie cookie = customerCookie("validation@example.com");
        long toteBagId = productIdByName("Canvas Tote Bag");

        mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderBody(List.of(new ProductLine(999999L, 1)))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PRODUCT_NOT_FOUND"));

        mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"items":[]}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("items"));

        mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderBody(List.of(new ProductLine(toteBagId, 0)))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("items[0].quantity"));

        mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderBody(List.of(new ProductLine(toteBagId, 1), new ProductLine(toteBagId, 2)))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("DUPLICATE_PRODUCT"));
    }

    @Test
    void inactiveProductsCannotBeOrdered() throws Exception {
        Cookie admin = adminCookie();
        long jarsId = productIdByName("Glass Storage Jars");
        mockMvc.perform(delete(CONTEXT_PATH + "/products/" + jarsId).contextPath(CONTEXT_PATH).cookie(admin))
                .andExpect(status().isNoContent());

        Cookie customer = customerCookie("inactive@example.com");
        mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .cookie(customer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderBody(List.of(new ProductLine(jarsId, 1)))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PRODUCT_UNAVAILABLE"));
    }

    @Test
    void confirmsPendingOrderAndRejectsInvalidTransitions() throws Exception {
        Cookie cookie = customerCookie("confirm@example.com");
        long toteBagId = productIdByName("Canvas Tote Bag");
        long orderId = createOrder(cookie, List.of(new ProductLine(toteBagId, 2)));
        assertStock(toteBagId, 19);

        mockMvc.perform(apiPost("/orders/" + orderId + "/confirm").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.total").value(64.0));

        mockMvc.perform(apiPost("/orders/" + orderId + "/confirm").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_ORDER_STATUS"));

        mockMvc.perform(apiPost("/orders/" + orderId + "/cancel").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_ORDER_STATUS"));

        assertStock(toteBagId, 19);
        mockMvc.perform(apiGet("/orders/" + orderId).contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(jsonPath("$.status").value("CONFIRMED"));
    }

    @Test
    void cancelsPendingOrderAndRestoresStock() throws Exception {
        Cookie cookie = customerCookie("cancel@example.com");
        long toteBagId = productIdByName("Canvas Tote Bag");
        long orderId = createOrder(cookie, List.of(new ProductLine(toteBagId, 3)));
        assertStock(toteBagId, 18);

        mockMvc.perform(apiPost("/orders/" + orderId + "/cancel").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.total").value(96.0));

        assertStock(toteBagId, 21);

        mockMvc.perform(apiPost("/orders/" + orderId + "/cancel").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_ORDER_STATUS"));
        mockMvc.perform(apiPost("/orders/" + orderId + "/confirm").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_ORDER_STATUS"));

        mockMvc.perform(apiGet("/orders").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(jsonPath("$.content[0].status").value("CANCELLED"))
                .andExpect(jsonPath("$.content[0].itemCount").value(3));
    }

    @Test
    void orderEndpointsUseAConstantNumberOfQueries() throws Exception {
        Cookie cookie = customerCookie("stats@example.com");
        long orderId = createOrder(cookie, List.of(
                new ProductLine(productIdByName("Wireless Headphones"), 1),
                new ProductLine(productIdByName("Smartwatch"), 1)));
        createOrder(cookie, List.of(
                new ProductLine(productIdByName("Canvas Tote Bag"), 1),
                new ProductLine(productIdByName("Polarized Sunglasses"), 1)));
        createOrder(cookie, List.of(
                new ProductLine(productIdByName("Yoga Mat"), 1),
                new ProductLine(productIdByName("Cycling Helmet"), 1)));

        entityManager.flush();
        Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();

        statistics.clear();
        mockMvc.perform(apiGet("/orders").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[*].itemCount", hasItems(2, 2, 2)));
        long historyQueries = statistics.getPrepareStatementCount();
        assertTrue(historyQueries <= 5,
                "Expected a constant number of queries for order history, got " + historyQueries);

        statistics.clear();
        mockMvc.perform(apiGet("/orders/" + orderId).contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(2)));
        long detailQueries = statistics.getPrepareStatementCount();
        assertTrue(detailQueries <= 3,
                "Expected a constant number of queries for order detail, got " + detailQueries);
    }

    private record ProductLine(long productId, int quantity) {
    }

    private static String orderBody(List<ProductLine> lines) {
        String items = lines.stream()
                .map(line -> "{\"productId\":%d,\"quantity\":%d}".formatted(line.productId(), line.quantity()))
                .reduce((a, b) -> a + "," + b)
                .orElse("");
        return "{\"items\":[" + items + "]}";
    }

    private long createOrder(Cookie cookie, List<ProductLine> lines) throws Exception {
        MvcResult result = mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderBody(lines)))
                .andExpect(status().isCreated())
                .andReturn();
        Number id = JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    private void assertStock(long productId, int expectedStock) throws Exception {
        mockMvc.perform(apiGet("/products/" + productId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stock").value(expectedStock));
    }

    private void assertProblem(MockHttpServletRequestBuilder request, int status, String code) throws Exception {
        mockMvc.perform(request)
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().is(status))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value(code));
    }

    private long productIdByName(String name) throws Exception {
        String json = mockMvc.perform(apiGet("/products").param("name", name).param("size", "48"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andReturn().getResponse().getContentAsString();
        Number id = JsonPath.read(json, "$.content[0].id");
        return id.longValue();
    }

    private Cookie customerCookie(String email) throws Exception {
        mockMvc.perform(post(CONTEXT_PATH + "/auth/register")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Order Customer","email":"%s","password":"%s"}
                                """.formatted(email, CUSTOMER_PASSWORD)))
                .andExpect(status().isCreated());
        return loginCookie(email, CUSTOMER_PASSWORD);
    }

    private Cookie adminCookie() throws Exception {
        return loginCookie(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    private Cookie loginCookie(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post(CONTEXT_PATH + "/auth/login")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s"}
                                """.formatted(email, password)))
                .andExpect(status().isOk())
                .andReturn();
        String setCookie = result.getResponse().getHeader("Set-Cookie");
        assertNotNull(setCookie);
        String token = setCookie.substring("access_token=".length(), setCookie.indexOf(';'));
        return new Cookie("access_token", token);
    }

    private MockHttpServletRequestBuilder apiGet(String path) {
        return get(CONTEXT_PATH + path).contextPath(CONTEXT_PATH);
    }

    private MockHttpServletRequestBuilder apiPost(String path) {
        return post(CONTEXT_PATH + path).contextPath(CONTEXT_PATH);
    }
}
