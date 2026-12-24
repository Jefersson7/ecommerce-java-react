package com.ecommerce.api.auth;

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

import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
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
class SecurityApiTest {

    private static final String CONTEXT_PATH = "/api";
    private static final String ADMIN_EMAIL = "admin@ecommerce.local";
    private static final String ADMIN_PASSWORD = "Admin123!";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private RevokedTokenRepository revokedTokenRepository;

    @Test
    void registersCustomerAccountAndLogsIn() throws Exception {
        String body = """
                {"name":"Jane Doe","email":"Jane@Example.com","password":"Password123!"}
                """;

        mockMvc.perform(post(CONTEXT_PATH + "/auth/register")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.name").value("Jane Doe"))
                .andExpect(jsonPath("$.email").value("jane@example.com"))
                .andExpect(jsonPath("$.role").value("CUSTOMER"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.password").doesNotExist());

        mockMvc.perform(post(CONTEXT_PATH + "/auth/login")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(credentialsJson("jane@example.com", "Password123!")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value("jane@example.com"))
                .andExpect(jsonPath("$.user.role").value("CUSTOMER"))
                .andExpect(header().exists("Set-Cookie"));
    }

    @Test
    void registerRejectsDuplicateEmailAndInvalidBody() throws Exception {
        registerCustomer("duplicate@example.com");

        mockMvc.perform(post(CONTEXT_PATH + "/auth/register")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Other User","email":"DUPLICATE@example.com","password":"Password123!"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("EMAIL_ALREADY_EXISTS"));

        mockMvc.perform(post(CONTEXT_PATH + "/auth/register")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"J","email":"not-an-email","password":"short"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors", hasSize(3)))
                .andExpect(jsonPath("$.errors[*].field", hasItems("name", "email", "password")));
    }

    @Test
    void loginWithSeededAdminSetsSessionCookieAndMeReturnsProfile() throws Exception {
        MvcResult result = mockMvc.perform(loginRequest(ADMIN_EMAIL, ADMIN_PASSWORD))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value(ADMIN_EMAIL))
                .andExpect(jsonPath("$.user.role").value("ADMIN"))
                .andExpect(jsonPath("$.accessToken").doesNotExist())
                .andReturn();

        String setCookie = result.getResponse().getHeader("Set-Cookie");
        assertNotNull(setCookie);
        assertTrue(setCookie.startsWith("access_token="), setCookie);
        assertTrue(setCookie.contains("HttpOnly"), setCookie);
        assertTrue(setCookie.contains("SameSite=Strict"), setCookie);
        assertTrue(setCookie.contains("Path=/api"), setCookie);
        assertTrue(setCookie.contains("Max-Age=7200"), setCookie);
        assertFalse(setCookie.contains("; Secure"), setCookie);

        mockMvc.perform(get(CONTEXT_PATH + "/auth/me")
                        .contextPath(CONTEXT_PATH)
                        .cookie(sessionCookie(result)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(ADMIN_EMAIL))
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void loginWithInvalidCredentialsReturnsUnauthorizedWithoutCookie() throws Exception {
        mockMvc.perform(loginRequest(ADMIN_EMAIL, "WrongPassword!"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andExpect(jsonPath("$.detail").value("Invalid email or password"))
                .andExpect(header().doesNotExist("Set-Cookie"));

        mockMvc.perform(loginRequest("missing@example.com", "Password123!"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andExpect(header().doesNotExist("Set-Cookie"));
    }

    @Test
    void meRequiresValidSessionCookie() throws Exception {
        mockMvc.perform(get(CONTEXT_PATH + "/auth/me").contextPath(CONTEXT_PATH))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"))
                .andExpect(jsonPath("$.instance").value(CONTEXT_PATH + "/auth/me"));

        mockMvc.perform(get(CONTEXT_PATH + "/auth/me")
                        .contextPath(CONTEXT_PATH)
                        .cookie(new Cookie("access_token", "invalid.token.value")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    @Test
    void logoutClearsSessionCookieAndRevokesToken() throws Exception {
        MvcResult login = mockMvc.perform(loginRequest(ADMIN_EMAIL, ADMIN_PASSWORD))
                .andExpect(status().isOk())
                .andReturn();
        Cookie cookie = sessionCookie(login);

        mockMvc.perform(get(CONTEXT_PATH + "/auth/me").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isOk());

        mockMvc.perform(post(CONTEXT_PATH + "/auth/logout")
                        .contextPath(CONTEXT_PATH)
                        .cookie(cookie))
                .andExpect(status().isNoContent())
                .andExpect(header().string("Set-Cookie", org.hamcrest.Matchers.allOf(
                        org.hamcrest.Matchers.containsString("access_token=;"),
                        org.hamcrest.Matchers.containsString("Max-Age=0"),
                        org.hamcrest.Matchers.containsString("Path=/api"))));

        mockMvc.perform(get(CONTEXT_PATH + "/auth/me").contextPath(CONTEXT_PATH).cookie(cookie))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));

        assertEquals(1, revokedTokenRepository.count());
    }

    @Test
    void logoutRevokesOnlyTheCurrentToken() throws Exception {
        MvcResult firstLogin = mockMvc.perform(loginRequest(ADMIN_EMAIL, ADMIN_PASSWORD))
                .andExpect(status().isOk())
                .andReturn();
        MvcResult secondLogin = mockMvc.perform(loginRequest(ADMIN_EMAIL, ADMIN_PASSWORD))
                .andExpect(status().isOk())
                .andReturn();
        Cookie firstCookie = sessionCookie(firstLogin);
        Cookie secondCookie = sessionCookie(secondLogin);

        mockMvc.perform(post(CONTEXT_PATH + "/auth/logout")
                        .contextPath(CONTEXT_PATH)
                        .cookie(firstCookie))
                .andExpect(status().isNoContent());

        mockMvc.perform(get(CONTEXT_PATH + "/auth/me").contextPath(CONTEXT_PATH).cookie(firstCookie))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get(CONTEXT_PATH + "/auth/me").contextPath(CONTEXT_PATH).cookie(secondCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(ADMIN_EMAIL));
    }

    @Test
    void productWritesRequireAdminRole() throws Exception {
        String productBody = productJson();

        mockMvc.perform(post(CONTEXT_PATH + "/products")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productBody))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));

        registerCustomer("customer@example.com");
        Cookie customerCookie = loginAndGetCookie("customer@example.com", "Password123!");

        mockMvc.perform(post(CONTEXT_PATH + "/products")
                        .contextPath(CONTEXT_PATH)
                        .cookie(customerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productBody))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(put(CONTEXT_PATH + "/products/1")
                        .contextPath(CONTEXT_PATH)
                        .cookie(customerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productBody))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete(CONTEXT_PATH + "/products/1")
                        .contextPath(CONTEXT_PATH)
                        .cookie(customerCookie))
                .andExpect(status().isForbidden());

        Cookie adminCookie = loginAndGetCookie(ADMIN_EMAIL, ADMIN_PASSWORD);

        MvcResult created = mockMvc.perform(post(CONTEXT_PATH + "/products")
                        .contextPath(CONTEXT_PATH)
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Security Test Product"))
                .andReturn();

        Number id = JsonPath.read(created.getResponse().getContentAsString(), "$.id");
        String updatedBody = productJson().replace("Security Test Product", "Updated Security Product");

        mockMvc.perform(put(CONTEXT_PATH + "/products/" + id.longValue())
                        .contextPath(CONTEXT_PATH)
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatedBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Security Product"));

        mockMvc.perform(delete(CONTEXT_PATH + "/products/" + id.longValue())
                        .contextPath(CONTEXT_PATH)
                        .cookie(adminCookie))
                .andExpect(status().isNoContent());

        mockMvc.perform(get(CONTEXT_PATH + "/products").contextPath(CONTEXT_PATH))
                .andExpect(status().isOk());
    }

    @Test
    void originValidationRejectsUntrustedOriginsForUnsafeMethods() throws Exception {
        mockMvc.perform(loginRequest(ADMIN_EMAIL, ADMIN_PASSWORD)
                        .header("Origin", "http://evil.example"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("INVALID_ORIGIN"));

        mockMvc.perform(loginRequest(ADMIN_EMAIL, ADMIN_PASSWORD)
                        .header("Origin", "http://localhost:5173"))
                .andExpect(status().isOk());

        mockMvc.perform(loginRequest(ADMIN_EMAIL, ADMIN_PASSWORD)
                        .header("Origin", "http://localhost:8080"))
                .andExpect(status().isOk());
    }

    @Test
    void loginRejectsInvalidRequestBody() throws Exception {
        mockMvc.perform(post(CONTEXT_PATH + "/auth/login")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"not-an-email","password":""}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[*].field", hasItems("email", "password")));
    }

    private void registerCustomer(String email) throws Exception {
        mockMvc.perform(post(CONTEXT_PATH + "/auth/register")
                        .contextPath(CONTEXT_PATH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Test Customer","email":"%s","password":"Password123!"}
                                """.formatted(email)))
                .andExpect(status().isCreated());
    }

    private Cookie loginAndGetCookie(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(loginRequest(email, password))
                .andExpect(status().isOk())
                .andReturn();
        return sessionCookie(result);
    }

    private MockHttpServletRequestBuilder loginRequest(String email, String password) {
        return post(CONTEXT_PATH + "/auth/login")
                .contextPath(CONTEXT_PATH)
                .contentType(MediaType.APPLICATION_JSON)
                .content(credentialsJson(email, password));
    }

    private static Cookie sessionCookie(MvcResult result) {
        String setCookie = result.getResponse().getHeader("Set-Cookie");
        assertNotNull(setCookie);
        String token = setCookie.substring("access_token=".length(), setCookie.indexOf(';'));
        return new Cookie("access_token", token);
    }

    private static String credentialsJson(String email, String password) {
        return """
                {"email":"%s","password":"%s"}
                """.formatted(email, password);
    }

    private static String productJson() {
        return """
                {
                  "name": "Security Test Product",
                  "description": "Product created in a security test.",
                  "price": 19.99,
                  "stock": 5,
                  "imageUrl": null,
                  "categoryId": 1
                }
                """;
    }
}
