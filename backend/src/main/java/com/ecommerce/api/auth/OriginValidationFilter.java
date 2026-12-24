package com.ecommerce.api.auth;

import com.ecommerce.api.common.error.ProblemResponseWriter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Set;

public class OriginValidationFilter extends OncePerRequestFilter {

    private static final Set<String> SAFE_METHODS = Set.of("GET", "HEAD", "OPTIONS", "TRACE");

    private final List<String> allowedOrigins;
    private final ProblemResponseWriter problemResponseWriter;

    public OriginValidationFilter(List<String> allowedOrigins, ProblemResponseWriter problemResponseWriter) {
        this.allowedOrigins = List.copyOf(allowedOrigins);
        this.problemResponseWriter = problemResponseWriter;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String origin = request.getHeader(HttpHeaders.ORIGIN);
        if (!SAFE_METHODS.contains(request.getMethod()) && origin != null && !allowedOrigins.contains(origin)) {
            problemResponseWriter.write(
                    response,
                    HttpStatus.FORBIDDEN,
                    "INVALID_ORIGIN",
                    "Origin is not allowed",
                    request.getRequestURI()
            );
            return;
        }
        filterChain.doFilter(request, response);
    }
}
