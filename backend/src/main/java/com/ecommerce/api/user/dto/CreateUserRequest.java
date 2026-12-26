package com.ecommerce.api.user.dto;

import com.ecommerce.api.auth.Role;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateUserRequest(
        @NotBlank
        @Size(min = 2, max = 120)
        @Schema(example = "Jane Doe")
        String name,

        @NotBlank
        @Email
        @Size(max = 255)
        @Schema(example = "jane@example.com")
        String email,

        @NotBlank
        @Size(min = 8, max = 72)
        @Schema(example = "Password123!")
        String password,

        @NotNull
        @Schema(example = "CUSTOMER")
        Role role
) {
}
