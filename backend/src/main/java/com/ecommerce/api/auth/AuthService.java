package com.ecommerce.api.auth;

import com.ecommerce.api.auth.dto.LoginRequest;
import com.ecommerce.api.auth.dto.RegisterRequest;
import com.ecommerce.api.auth.dto.UserResponse;
import com.ecommerce.api.common.error.ConflictException;
import com.ecommerce.api.common.error.UnauthorizedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public UserResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("EMAIL_ALREADY_EXISTS", "An account with this email already exists");
        }
        Customer customer = new Customer(
                request.name().trim(),
                email,
                passwordEncoder.encode(request.password())
        );
        return UserResponse.from(userRepository.save(customer));
    }

    @Transactional(readOnly = true)
    public LoginResult login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCase(email)
                .filter(User::isActive)
                .filter(candidate -> passwordEncoder.matches(request.password(), candidate.getPasswordHash()))
                .orElseThrow(() -> new UnauthorizedException("INVALID_CREDENTIALS", "Invalid email or password"));

        String token = jwtService.generateToken(user);
        return new LoginResult(UserResponse.from(user), token);
    }

    @Transactional(readOnly = true)
    public UserResponse getProfile(String email) {
        return userRepository.findByEmailIgnoreCase(normalizeEmail(email))
                .filter(User::isActive)
                .map(UserResponse::from)
                .orElseThrow(() -> new UnauthorizedException("UNAUTHENTICATED", "Authentication is required"));
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
}
