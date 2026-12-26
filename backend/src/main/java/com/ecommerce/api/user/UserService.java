package com.ecommerce.api.user;

import com.ecommerce.api.auth.Admin;
import com.ecommerce.api.auth.Customer;
import com.ecommerce.api.auth.Role;
import com.ecommerce.api.auth.User;
import com.ecommerce.api.auth.UserRepository;
import com.ecommerce.api.common.dto.PageResponse;
import com.ecommerce.api.common.error.BadRequestException;
import com.ecommerce.api.common.error.ConflictException;
import com.ecommerce.api.common.error.ResourceNotFoundException;
import com.ecommerce.api.user.dto.CreateUserRequest;
import com.ecommerce.api.user.dto.UpdateUserRequest;
import com.ecommerce.api.user.dto.UserSummaryResponse;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
@Transactional(readOnly = true)
public class UserService {

    static final int MAX_PAGE_SIZE = 50;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public PageResponse<UserSummaryResponse> listUsers(
            String search,
            Role role,
            Boolean active,
            int page,
            int size
    ) {
        validatePagination(page, size);
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "name"));
        Specification<User> specification = userSpecification(normalize(search), role, active);
        Page<User> users = userRepository.findAll(specification, pageable);
        return PageResponse.from(users, UserSummaryResponse::from);
    }

    @Transactional
    public UserSummaryResponse createUser(CreateUserRequest request) {
        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("EMAIL_ALREADY_EXISTS", "An account with this email already exists");
        }
        String passwordHash = passwordEncoder.encode(request.password());
        User user = request.role() == Role.ADMIN
                ? new Admin(request.name().trim(), email, passwordHash)
                : new Customer(request.name().trim(), email, passwordHash);
        return UserSummaryResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserSummaryResponse updateUser(String actorEmail, Long id, UpdateUserRequest request) {
        User user = findUser(id);
        if (user.getEmail().equalsIgnoreCase(actorEmail)) {
            throw new ConflictException(
                    "CANNOT_EDIT_SELF",
                    "You cannot edit your own account from user administration"
            );
        }
        String email = normalizeEmail(request.email());
        if (!user.getEmail().equalsIgnoreCase(email) && userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("EMAIL_ALREADY_EXISTS", "An account with this email already exists");
        }
        String name = request.name().trim();
        if (user.getRole() == request.role()) {
            user.updateProfile(name, email);
            return UserSummaryResponse.from(userRepository.save(user));
        }
        userRepository.updateAccount(id, name, email, request.role().name(), Instant.now());
        return UserSummaryResponse.from(findUser(id));
    }

    @Transactional
    public UserSummaryResponse deactivateUser(String actorEmail, Long id) {
        User user = findUser(id);
        if (user.getEmail().equalsIgnoreCase(actorEmail)) {
            throw new ConflictException(
                    "CANNOT_DEACTIVATE_SELF",
                    "You cannot deactivate your own account"
            );
        }
        user.deactivate();
        return UserSummaryResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserSummaryResponse activateUser(Long id) {
        User user = findUser(id);
        user.activate();
        return UserSummaryResponse.from(userRepository.save(user));
    }

    private User findUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "USER_NOT_FOUND", "User %d was not found".formatted(id)));
    }

    private static Specification<User> userSpecification(String search, Role role, Boolean active) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (search != null) {
                String pattern = "%" + escapeLike(search.toLowerCase(Locale.ROOT)) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern, '\\'),
                        cb.like(cb.lower(root.get("email")), pattern, '\\')
                ));
            }
            if (role != null) {
                predicates.add(cb.equal(root.type(), role == Role.ADMIN ? Admin.class : Customer.class));
            }
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String normalizeEmail(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }

    private static String escapeLike(String value) {
        return value
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }

    private static void validatePagination(int page, int size) {
        if (page < 0) {
            throw new BadRequestException("INVALID_PAGE", "page must be greater than or equal to 0");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new BadRequestException("INVALID_SIZE", "size must be between 1 and " + MAX_PAGE_SIZE);
        }
    }
}
