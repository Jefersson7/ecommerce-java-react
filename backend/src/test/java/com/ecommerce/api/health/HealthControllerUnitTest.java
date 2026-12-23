package com.ecommerce.api.health;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class HealthControllerUnitTest {

    @Test
    void returnsServiceUnavailableWhenDatabaseIsDown() {
        JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
        when(jdbcTemplate.queryForObject("SELECT 1", Integer.class))
                .thenThrow(new DataAccessResourceFailureException("database unavailable"));

        HealthController controller = new HealthController(jdbcTemplate);

        ResponseEntity<HealthResponse> response = controller.health();

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, response.getStatusCode());
        HealthResponse body = response.getBody();
        assertNotNull(body);
        assertEquals("DOWN", body.status());
        assertEquals("DOWN", body.database());
        assertNotNull(body.timestamp());
    }
}
