package com.ecommerce.api.config;

import com.ecommerce.api.auth.AppUserDetailsService;
import com.ecommerce.api.auth.AuthProperties;
import com.ecommerce.api.auth.JwtAuthenticationFilter;
import com.ecommerce.api.auth.JwtService;
import com.ecommerce.api.auth.OriginValidationFilter;
import com.ecommerce.api.auth.TokenRevocationService;
import com.ecommerce.api.common.error.ProblemResponseWriter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    private final AuthProperties authProperties;
    private final JwtService jwtService;
    private final AppUserDetailsService userDetailsService;
    private final TokenRevocationService tokenRevocationService;
    private final ProblemResponseWriter problemResponseWriter;

    public SecurityConfig(
            AuthProperties authProperties,
            JwtService jwtService,
            AppUserDetailsService userDetailsService,
            TokenRevocationService tokenRevocationService,
            ProblemResponseWriter problemResponseWriter
    ) {
        this.authProperties = authProperties;
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
        this.tokenRevocationService = tokenRevocationService;
        this.problemResponseWriter = problemResponseWriter;
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        JwtAuthenticationFilter jwtAuthenticationFilter =
                new JwtAuthenticationFilter(jwtService, userDetailsService, tokenRevocationService);
        OriginValidationFilter originValidationFilter =
                new OriginValidationFilter(authProperties.allowedOrigins(), problemResponseWriter);

        http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(new RestAuthenticationEntryPoint(problemResponseWriter))
                        .accessDeniedHandler(new RestAccessDeniedHandler(problemResponseWriter)))
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers(HttpMethod.POST, "/auth/register", "/auth/login", "/auth/logout").permitAll()
                        .requestMatchers(HttpMethod.GET, "/health", "/products/**", "/categories").permitAll()
                        .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                        .requestMatchers("/error").permitAll()
                        .requestMatchers(HttpMethod.POST, "/products/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/products/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/products/**").hasRole("ADMIN")
                        .requestMatchers("/admin/**").hasRole("ADMIN")
                        .requestMatchers("/orders/**").authenticated()
                        .anyRequest().authenticated())
                .addFilterBefore(originValidationFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
