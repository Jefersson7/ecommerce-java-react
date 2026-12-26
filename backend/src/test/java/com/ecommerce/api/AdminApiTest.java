package com.ecommerce.api;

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

import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class AdminApiTest {

    private static final String CONTEXT_PATH = "/api";
    private static final String ADMIN_EMAIL = "admin@ecommerce.local";
    private static final String ADMIN_PASSWORD = "Admin123!";
    private static final String PASSWORD = "Password123!";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Autowired
    private EntityManager entityManager;

    @Test
    void userEndpointsRequireAdminRole() throws Exception {
        mockMvc.perform(apiGet("/users"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));

        Cookie customer = registerAndLogin("plain@example.com", "Plain Customer");
        mockMvc.perform(apiGet("/users").cookie(customer))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mockMvc.perform(apiPost("/users/1/deactivate").cookie(customer))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(apiGet("/users").cookie(adminCookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").isNumber())
                .andExpect(jsonPath("$.content[0].active").isBoolean())
                .andExpect(jsonPath("$.content[0].createdAt").isNotEmpty())
                .andExpect(jsonPath("$.content[0].passwordHash").doesNotExist());
    }

    @Test
    void adminListsFiltersAndDeactivatesUsers() throws Exception {
        Cookie admin = adminCookie();
        Cookie alice = registerAndLogin("alice@example.com", "Alice Buyer");
        registerAndLogin("bruno@example.com", "Bruno Shopper");

        mockMvc.perform(apiGet("/users").cookie(admin).param("search", "ALICE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].name").value("Alice Buyer"))
                .andExpect(jsonPath("$.content[0].email").value("alice@example.com"))
                .andExpect(jsonPath("$.content[0].role").value("CUSTOMER"))
                .andExpect(jsonPath("$.content[0].active").value(true));

        mockMvc.perform(apiGet("/users").cookie(admin).param("role", "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].email").value(ADMIN_EMAIL));

        mockMvc.perform(apiGet("/users").cookie(admin).param("active", "false"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        long aliceId = userIdByEmail(admin, "alice@example.com");
        mockMvc.perform(apiPost("/users/" + aliceId + "/deactivate").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(aliceId))
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(apiGet("/users").cookie(admin).param("active", "false"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].email").value("alice@example.com"));

        mockMvc.perform(post(CONTEXT_PATH + "/auth/login")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(credentialsJson("alice@example.com", PASSWORD)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));

        mockMvc.perform(apiGet("/auth/me").cookie(alice))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));

        long adminId = userIdByEmail(admin, ADMIN_EMAIL);
        mockMvc.perform(apiPost("/users/" + adminId + "/deactivate").cookie(admin))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CANNOT_DEACTIVATE_SELF"));

        mockMvc.perform(apiPost("/users/999999/deactivate").cookie(admin))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("USER_NOT_FOUND"));

        mockMvc.perform(apiGet("/users").cookie(admin).param("size", "51"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_SIZE"));

        mockMvc.perform(apiGet("/users").cookie(admin).param("page", "-1"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_PAGE"));
    }

    @Test
    void productStatusFilterAndReactivationRespectRoles() throws Exception {
        Cookie admin = adminCookie();
        Cookie customer = registerAndLogin("shopper@example.com", "Shopper");
        long jarsId = productIdByName("Glass Storage Jars");

        mockMvc.perform(apiGet("/products").param("status", "all"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(apiGet("/products").param("status", "inactive").cookie(customer))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(apiGet("/products").param("status", "bogus").cookie(admin))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_STATUS"));

        mockMvc.perform(delete(CONTEXT_PATH + "/products/" + jarsId).contextPath(CONTEXT_PATH).cookie(admin))
                .andExpect(status().isNoContent());

        mockMvc.perform(apiGet("/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(15));

        mockMvc.perform(apiGet("/products").cookie(admin).param("status", "all").param("size", "48"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(16))
                .andExpect(jsonPath("$.content[*].active", hasItems(true, false)));

        mockMvc.perform(apiGet("/products").cookie(admin).param("status", "inactive"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(jarsId))
                .andExpect(jsonPath("$.content[0].active").value(false));

        mockMvc.perform(apiGet("/products/" + jarsId))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PRODUCT_NOT_FOUND"));

        mockMvc.perform(apiGet("/products/" + jarsId).cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(jarsId))
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(apiPost("/products/" + jarsId + "/activate").cookie(customer))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(apiPost("/products/" + jarsId + "/activate").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(jarsId))
                .andExpect(jsonPath("$.active").value(true));

        mockMvc.perform(apiGet("/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(16));
        mockMvc.perform(apiGet("/products/" + jarsId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));

        mockMvc.perform(apiPost("/products/999999/activate").cookie(admin))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PRODUCT_NOT_FOUND"));
    }

    @Test
    void adminSeesAllOrdersWithCustomerInfoAndCanCancelPending() throws Exception {
        Cookie admin = adminCookie();
        Cookie alice = registerAndLogin("alice.orders@example.com", "Alice Orders");
        Cookie bruno = registerAndLogin("bruno.orders@example.com", "Bruno Orders");
        long toteBagId = productIdByName("Canvas Tote Bag");
        assertStock(toteBagId, 21);

        long aliceOrderId = createOrder(alice, toteBagId, 2);
        long brunoOrderId = createOrder(bruno, toteBagId, 3);
        assertStock(toteBagId, 16);

        mockMvc.perform(apiGet("/orders").cookie(alice))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(aliceOrderId))
                .andExpect(jsonPath("$.content[0].customer.email").value("alice.orders@example.com"));

        mockMvc.perform(apiGet("/orders").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].id").value(brunoOrderId))
                .andExpect(jsonPath("$.content[0].customer.name").value("Bruno Orders"))
                .andExpect(jsonPath("$.content[0].customer.email").value("bruno.orders@example.com"))
                .andExpect(jsonPath("$.content[0].itemCount").value(3))
                .andExpect(jsonPath("$.content[0].total").value(96.0))
                .andExpect(jsonPath("$.content[1].id").value(aliceOrderId))
                .andExpect(jsonPath("$.content[1].customer.email").value("alice.orders@example.com"))
                .andExpect(jsonPath("$.content[1].itemCount").value(2));

        mockMvc.perform(apiGet("/orders/" + aliceOrderId).cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(aliceOrderId))
                .andExpect(jsonPath("$.customer.id").isNumber())
                .andExpect(jsonPath("$.customer.email").value("alice.orders@example.com"))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].productName").value("Canvas Tote Bag"));

        mockMvc.perform(apiPost("/orders/" + aliceOrderId + "/confirm").cookie(admin))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ORDER_NOT_FOUND"));

        mockMvc.perform(apiPost("/orders/" + brunoOrderId + "/cancel").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.customer.email").value("bruno.orders@example.com"));
        assertStock(toteBagId, 19);

        mockMvc.perform(apiPost("/orders/" + brunoOrderId + "/cancel").cookie(admin))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_ORDER_STATUS"));

        mockMvc.perform(apiGet("/orders").cookie(admin).param("status", "CANCELLED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(brunoOrderId))
                .andExpect(jsonPath("$.content[0].status").value("CANCELLED"));
        mockMvc.perform(apiGet("/orders").cookie(admin).param("status", "PENDING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(aliceOrderId));
        mockMvc.perform(apiGet("/orders").cookie(alice).param("status", "CANCELLED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(apiGet("/orders").cookie(admin).param("status", "BOGUS"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(apiPost("/orders/999999/cancel").cookie(admin))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ORDER_NOT_FOUND"));
    }

    @Test
    void adminOrderEndpointsUseAConstantNumberOfQueries() throws Exception {
        Cookie admin = adminCookie();
        Cookie alice = registerAndLogin("alice.stats@example.com", "Alice Stats");
        Cookie bruno = registerAndLogin("bruno.stats@example.com", "Bruno Stats");
        long toteBagId = productIdByName("Canvas Tote Bag");
        long headphonesId = productIdByName("Wireless Headphones");

        createOrder(alice, toteBagId, 1);
        createOrder(alice, headphonesId, 1);
        createOrder(bruno, toteBagId, 1);
        long brunoOrderId = createOrder(bruno, headphonesId, 1);

        entityManager.flush();
        Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();

        statistics.clear();
        mockMvc.perform(apiGet("/orders").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(4))
                .andExpect(jsonPath("$.content", hasSize(4)))
                .andExpect(jsonPath("$.content[*].itemCount", hasItems(1)))
                .andExpect(jsonPath("$.content[*].customer.email", hasItems(
                        "alice.stats@example.com", "bruno.stats@example.com")));
        long listQueries = statistics.getPrepareStatementCount();
        assertTrue(listQueries <= 6,
                "Expected a constant number of queries for admin order history, got " + listQueries);

        statistics.clear();
        mockMvc.perform(apiGet("/orders/" + brunoOrderId).cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.customer.email").value("bruno.stats@example.com"));
        long detailQueries = statistics.getPrepareStatementCount();
        assertTrue(detailQueries <= 4,
                "Expected a constant number of queries for admin order detail, got " + detailQueries);
    }


    @Test
    void adminCreatesUsersOfBothRolesAndReactivatesDeactivatedAccounts() throws Exception {
        Cookie admin = adminCookie();

        mockMvc.perform(apiPost("/users")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"New Admin","email":"New.Admin@Example.com","password":"Password123!","role":"ADMIN"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.name").value("New Admin"))
                .andExpect(jsonPath("$.email").value("new.admin@example.com"))
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.active").value(true))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        mockMvc.perform(post(CONTEXT_PATH + "/auth/login")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(credentialsJson("new.admin@example.com", PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("ADMIN"));

        mockMvc.perform(apiPost("/users")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Created Customer","email":"created@example.com","password":"Password123!","role":"CUSTOMER"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("CUSTOMER"))
                .andExpect(jsonPath("$.active").value(true));

        mockMvc.perform(post(CONTEXT_PATH + "/auth/login")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(credentialsJson("created@example.com", PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("CUSTOMER"));

        mockMvc.perform(apiPost("/users")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Duplicate","email":"CREATED@example.com","password":"Password123!","role":"CUSTOMER"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_ALREADY_EXISTS"));

        mockMvc.perform(apiPost("/users")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"X","email":"not-an-email","password":"short","role":"CUSTOMER"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[*].field", hasItems("name", "email", "password")));

        Cookie customer = registerAndLogin("create.guard@example.com", "Create Guard");
        mockMvc.perform(apiPost("/users")
                        .cookie(customer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Forbidden","email":"forbidden@example.com","password":"Password123!","role":"CUSTOMER"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mockMvc.perform(apiPost("/users/" + userIdByEmail(admin, "created@example.com") + "/activate")
                        .cookie(customer))
                .andExpect(status().isForbidden());

        long createdId = userIdByEmail(admin, "created@example.com");
        mockMvc.perform(apiPost("/users/" + createdId + "/deactivate").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(apiPost("/users/" + createdId + "/activate").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(createdId))
                .andExpect(jsonPath("$.active").value(true));

        mockMvc.perform(post(CONTEXT_PATH + "/auth/login")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(credentialsJson("created@example.com", PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value("created@example.com"));

        mockMvc.perform(apiPost("/users/999999/activate").cookie(admin))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("USER_NOT_FOUND"));
    }

    private static String orderBody(long productId, int quantity) {
        return "{\"items\":[{\"productId\":%d,\"quantity\":%d}]}".formatted(productId, quantity);
    }

    private long createOrder(Cookie cookie, long productId, int quantity) throws Exception {
        MvcResult result = mockMvc.perform(post(CONTEXT_PATH + "/orders")
                        .contextPath(CONTEXT_PATH)
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderBody(productId, quantity)))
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

    private long productIdByName(String name) throws Exception {
        String json = mockMvc.perform(apiGet("/products").param("name", name).param("size", "48"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andReturn().getResponse().getContentAsString();
        Number id = JsonPath.read(json, "$.content[0].id");
        return id.longValue();
    }

    private long userIdByEmail(Cookie admin, String email) throws Exception {
        String json = mockMvc.perform(apiGet("/users").cookie(admin).param("search", email))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andReturn().getResponse().getContentAsString();
        Number id = JsonPath.read(json, "$.content[0].id");
        return id.longValue();
    }


    @Test
    void adminEditsUsersIncludingRoleChangesAndRejectsInvalidEdits() throws Exception {
        Cookie admin = adminCookie();
        long customerId = registerAndLoginUserId("edit.me@example.com", "Edit Me");

        mockMvc.perform(put(CONTEXT_PATH + "/users/" + customerId)
                        .contextPath(CONTEXT_PATH)
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Edited Name","email":"edited@example.com","role":"CUSTOMER"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(customerId))
                .andExpect(jsonPath("$.name").value("Edited Name"))
                .andExpect(jsonPath("$.email").value("edited@example.com"))
                .andExpect(jsonPath("$.role").value("CUSTOMER"))
                .andExpect(jsonPath("$.active").value(true));

        mockMvc.perform(post(CONTEXT_PATH + "/auth/login")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(credentialsJson("edited@example.com", PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.name").value("Edited Name"));

        mockMvc.perform(put(CONTEXT_PATH + "/users/" + customerId)
                        .contextPath(CONTEXT_PATH)
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Promoted","email":"promoted@example.com","role":"ADMIN"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Promoted"))
                .andExpect(jsonPath("$.email").value("promoted@example.com"))
                .andExpect(jsonPath("$.role").value("ADMIN"));

        MvcResult promotedLogin = mockMvc.perform(post(CONTEXT_PATH + "/auth/login")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(credentialsJson("promoted@example.com", PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("ADMIN"))
                .andReturn();
        String promotedCookieHeader = promotedLogin.getResponse().getHeader("Set-Cookie");
        assertNotNull(promotedCookieHeader);
        String promotedToken = promotedCookieHeader.substring("access_token=".length(), promotedCookieHeader.indexOf(';'));
        mockMvc.perform(apiGet("/users").cookie(new Cookie("access_token", promotedToken)))
                .andExpect(status().isOk());

        mockMvc.perform(put(CONTEXT_PATH + "/users/" + customerId)
                        .contextPath(CONTEXT_PATH)
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Duplicate","email":"ADMIN@ecommerce.local","role":"CUSTOMER"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_ALREADY_EXISTS"));

        long adminId = userIdByEmail(admin, ADMIN_EMAIL);
        mockMvc.perform(put(CONTEXT_PATH + "/users/" + adminId)
                        .contextPath(CONTEXT_PATH)
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Me","email":"admin@ecommerce.local","role":"CUSTOMER"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CANNOT_EDIT_SELF"));

        Cookie customer = registerAndLogin("edit.guard@example.com", "Edit Guard");
        mockMvc.perform(put(CONTEXT_PATH + "/users/" + customerId)
                        .contextPath(CONTEXT_PATH)
                        .cookie(customer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Nope","email":"nope@example.com","role":"CUSTOMER"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(put(CONTEXT_PATH + "/users/999999")
                        .contextPath(CONTEXT_PATH)
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Missing","email":"missing@example.com","role":"CUSTOMER"}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("USER_NOT_FOUND"));

        mockMvc.perform(put(CONTEXT_PATH + "/users/" + customerId)
                        .contextPath(CONTEXT_PATH)
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"X","email":"not-an-email","role":"CUSTOMER"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[*].field", hasItems("name", "email")));
    }

    private long registerAndLoginUserId(String email, String name) throws Exception {
        mockMvc.perform(post(CONTEXT_PATH + "/auth/register")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","email":"%s","password":"%s"}
                                """.formatted(name, email, PASSWORD)))
                .andExpect(status().isCreated());
        return userIdByEmail(adminCookie(), email);
    }

    private Cookie registerAndLogin(String email, String name) throws Exception {
        mockMvc.perform(post(CONTEXT_PATH + "/auth/register")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","email":"%s","password":"%s"}
                                """.formatted(name, email, PASSWORD)))
                .andExpect(status().isCreated());
        return loginCookie(email, PASSWORD);
    }

    private Cookie adminCookie() throws Exception {
        return loginCookie(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    private static String credentialsJson(String email, String password) {
        return """
                {"email":"%s","password":"%s"}
                """.formatted(email, password);
    }

    private Cookie loginCookie(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post(CONTEXT_PATH + "/auth/login")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(credentialsJson(email, password)))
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
