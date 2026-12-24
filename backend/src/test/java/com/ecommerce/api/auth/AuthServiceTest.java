package com.ecommerce.api.auth;

import com.ecommerce.api.auth.dto.LoginRequest;
import com.ecommerce.api.auth.dto.RegisterRequest;
import com.ecommerce.api.auth.dto.UserResponse;
import com.ecommerce.api.common.error.ConflictException;
import com.ecommerce.api.common.error.UnauthorizedException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(userRepository, passwordEncoder, jwtService);
    }

    @Test
    void registerCreatesCustomerWithNormalizedEmailAndHashedPassword() {
        when(userRepository.existsByEmailIgnoreCase("jane@example.com")).thenReturn(false);
        when(passwordEncoder.encode("Password123!")).thenReturn("encoded-password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        UserResponse response = authService.register(
                new RegisterRequest("  Jane Doe  ", "  Jane@Example.com ", "Password123!"));

        assertEquals("Jane Doe", response.name());
        assertEquals("jane@example.com", response.email());
        assertEquals(Role.CUSTOMER, response.role());

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User saved = captor.getValue();
        assertInstanceOf(Customer.class, saved);
        assertEquals("encoded-password", saved.getPasswordHash());
        assertEquals("jane@example.com", saved.getEmail());
    }

    @Test
    void registerRejectsDuplicateEmail() {
        when(userRepository.existsByEmailIgnoreCase("jane@example.com")).thenReturn(true);

        ConflictException ex = assertThrows(ConflictException.class, () -> authService.register(
                new RegisterRequest("Jane Doe", "Jane@Example.com", "Password123!")));

        assertEquals("EMAIL_ALREADY_EXISTS", ex.getCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    void loginReturnsUserAndTokenForValidCredentials() {
        Admin admin = new Admin("Administrator", "admin@ecommerce.local", "hashed");
        when(userRepository.findByEmailIgnoreCase("admin@ecommerce.local")).thenReturn(Optional.of(admin));
        when(passwordEncoder.matches("Admin123!", "hashed")).thenReturn(true);
        when(jwtService.generateToken(admin)).thenReturn("jwt-token");

        LoginResult result = authService.login(new LoginRequest(" Admin@Ecommerce.local ", "Admin123!"));

        assertEquals("jwt-token", result.token());
        assertEquals("admin@ecommerce.local", result.user().email());
        assertEquals(Role.ADMIN, result.user().role());
    }

    @Test
    void loginRejectsWrongPasswordWithGenericMessage() {
        Customer customer = new Customer("Jane", "jane@example.com", "hashed");
        when(userRepository.findByEmailIgnoreCase("jane@example.com")).thenReturn(Optional.of(customer));
        when(passwordEncoder.matches("wrong-password", "hashed")).thenReturn(false);

        UnauthorizedException ex = assertThrows(UnauthorizedException.class,
                () -> authService.login(new LoginRequest("jane@example.com", "wrong-password")));

        assertEquals("INVALID_CREDENTIALS", ex.getCode());
        assertEquals("Invalid email or password", ex.getMessage());
        verify(jwtService, never()).generateToken(any());
    }

    @Test
    void loginRejectsUnknownEmail() {
        when(userRepository.findByEmailIgnoreCase("missing@example.com")).thenReturn(Optional.empty());

        UnauthorizedException ex = assertThrows(UnauthorizedException.class,
                () -> authService.login(new LoginRequest("missing@example.com", "Password123!")));

        assertEquals("INVALID_CREDENTIALS", ex.getCode());
    }

    @Test
    void loginRejectsInactiveUser() {
        Customer customer = new Customer("Jane", "jane@example.com", "hashed");
        customer.deactivate();
        when(userRepository.findByEmailIgnoreCase("jane@example.com")).thenReturn(Optional.of(customer));

        UnauthorizedException ex = assertThrows(UnauthorizedException.class,
                () -> authService.login(new LoginRequest("jane@example.com", "Password123!")));

        assertEquals("INVALID_CREDENTIALS", ex.getCode());
        verify(passwordEncoder, never()).matches(any(), any());
    }

    @Test
    void getProfileReturnsActiveUser() {
        Customer customer = new Customer("Jane", "jane@example.com", "hashed");
        when(userRepository.findByEmailIgnoreCase("jane@example.com")).thenReturn(Optional.of(customer));

        UserResponse response = authService.getProfile("Jane@Example.com");

        assertEquals("jane@example.com", response.email());
        assertEquals(Role.CUSTOMER, response.role());
    }

    @Test
    void getProfileRejectsUnknownOrInactiveUser() {
        Customer inactive = new Customer("Jane", "jane@example.com", "hashed");
        inactive.deactivate();
        when(userRepository.findByEmailIgnoreCase("jane@example.com")).thenReturn(Optional.of(inactive));

        UnauthorizedException ex = assertThrows(UnauthorizedException.class,
                () -> authService.getProfile("jane@example.com"));

        assertEquals("UNAUTHENTICATED", ex.getCode());
    }
}
