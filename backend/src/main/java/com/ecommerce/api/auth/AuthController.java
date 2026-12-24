package com.ecommerce.api.auth;

import com.ecommerce.api.auth.dto.AuthResponse;
import com.ecommerce.api.auth.dto.LoginRequest;
import com.ecommerce.api.auth.dto.RegisterRequest;
import com.ecommerce.api.auth.dto.UserResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Authentication", description = "Registration, login and session management")
@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;
    private final AuthCookieService authCookieService;
    private final JwtService jwtService;
    private final TokenRevocationService tokenRevocationService;

    public AuthController(
            AuthService authService,
            AuthCookieService authCookieService,
            JwtService jwtService,
            TokenRevocationService tokenRevocationService
    ) {
        this.authService = authService;
        this.authCookieService = authCookieService;
        this.jwtService = jwtService;
        this.tokenRevocationService = tokenRevocationService;
    }

    @Operation(summary = "Register a new customer account")
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @Operation(summary = "Log in and receive the session cookie")
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        LoginResult result = authService.login(request);
        ResponseCookie cookie = authCookieService.createSessionCookie(result.token());
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body(new AuthResponse(result.user()));
    }

    @Operation(summary = "Get the authenticated user")
    @GetMapping("/me")
    public UserResponse me(Authentication authentication) {
        return authService.getProfile(authentication.getName());
    }

    @Operation(summary = "Log out by revoking the current token and clearing the session cookie")
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request) {
        AuthCookieService.readAccessToken(request)
                .flatMap(jwtService::parseToken)
                .ifPresent(claims -> tokenRevocationService.revoke(claims.tokenId(), claims.expiresAt()));

        ResponseCookie cookie = authCookieService.clearSessionCookie();
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .build();
    }
}
