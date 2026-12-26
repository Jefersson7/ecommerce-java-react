package com.ecommerce.api.user;

import com.ecommerce.api.auth.Role;
import com.ecommerce.api.common.dto.PageResponse;
import com.ecommerce.api.user.dto.CreateUserRequest;
import com.ecommerce.api.user.dto.UpdateUserRequest;
import com.ecommerce.api.user.dto.UserSummaryResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;

@Tag(name = "Users", description = "User administration")
@RestController
@RequestMapping("/users")
@PreAuthorize("hasRole('ADMIN')")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @Operation(summary = "List users with optional search, role and active filters")
    @GetMapping
    public PageResponse<UserSummaryResponse> list(
            @Parameter(description = "Case-insensitive partial match on name or email")
            @RequestParam(required = false) String search,

            @Parameter(description = "Role filter: CUSTOMER or ADMIN")
            @RequestParam(required = false) Role role,

            @Parameter(description = "Active flag filter")
            @RequestParam(required = false) Boolean active,

            @Parameter(description = "Zero-based page index")
            @RequestParam(defaultValue = "0") int page,

            @Parameter(description = "Page size (1-50)")
            @RequestParam(defaultValue = "10") int size
    ) {
        return userService.listUsers(search, role, active, page, size);
    }

    @Operation(summary = "Create a CUSTOMER or ADMIN user")
    @PostMapping
    public ResponseEntity<UserSummaryResponse> create(@Valid @RequestBody CreateUserRequest request) {
        UserSummaryResponse created = userService.createUser(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(created.id())
                .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @Operation(summary = "Update a user's name, email and role")
    @PutMapping("/{id}")
    public UserSummaryResponse update(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserRequest request
    ) {
        return userService.updateUser(authentication.getName(), id, request);
    }

    @Operation(summary = "Deactivate a user account (soft deactivate)")
    @PostMapping("/{id}/deactivate")
    public UserSummaryResponse deactivate(Authentication authentication, @PathVariable Long id) {
        return userService.deactivateUser(authentication.getName(), id);
    }

    @Operation(summary = "Reactivate a previously deactivated user account")
    @PostMapping("/{id}/activate")
    public UserSummaryResponse activate(@PathVariable Long id) {
        return userService.activateUser(id);
    }
}
