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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.ArgumentMatchers;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    private static final String ADMIN_EMAIL = "admin@ecommerce.local";

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    private UserService userService;

    @BeforeEach
    void setUp() {
        userService = new UserService(userRepository, passwordEncoder);
    }

    @Test
    void listUsersMapsPageWithPaginationAndSort() {
        Customer customer = new Customer("Jane Doe", "jane@example.com", "hash");
        PageRequest pageable = PageRequest.of(0, 10, Sort.by(Sort.Direction.ASC, "name"));
        when(userRepository.findAll(ArgumentMatchers.<Specification<User>>any(), eq(pageable)))
                .thenReturn(new PageImpl<>(List.of(customer), pageable, 1));

        PageResponse<UserSummaryResponse> result =
                userService.listUsers(" jane ", Role.CUSTOMER, true, 0, 10);

        assertEquals(1, result.content().size());
        UserSummaryResponse user = result.content().get(0);
        assertEquals("Jane Doe", user.name());
        assertEquals("jane@example.com", user.email());
        assertEquals(Role.CUSTOMER, user.role());
        assertTrue(user.active());
        assertEquals(0, result.page());
        assertEquals(10, result.size());
        assertEquals(1, result.totalElements());
        assertEquals(1, result.totalPages());
        verify(userRepository).findAll(ArgumentMatchers.<Specification<User>>any(), eq(pageable));
    }

    @Test
    void listUsersValidatesPagination() {
        BadRequestException invalidPage = assertThrows(BadRequestException.class,
                () -> userService.listUsers(null, null, null, -1, 10));
        assertEquals("INVALID_PAGE", invalidPage.getCode());

        BadRequestException zeroSize = assertThrows(BadRequestException.class,
                () -> userService.listUsers(null, null, null, 0, 0));
        assertEquals("INVALID_SIZE", zeroSize.getCode());

        BadRequestException tooLarge = assertThrows(BadRequestException.class,
                () -> userService.listUsers(null, null, null, 0, 51));
        assertEquals("INVALID_SIZE", tooLarge.getCode());

        verifyNoInteractions(userRepository);
    }

    @Test
    void deactivateUserMarksCustomerInactive() {
        Customer customer = new Customer("Jane Doe", "jane@example.com", "hash");
        when(userRepository.findById(5L)).thenReturn(Optional.of(customer));
        when(userRepository.save(customer)).thenReturn(customer);

        UserSummaryResponse response = userService.deactivateUser(ADMIN_EMAIL, 5L);

        assertFalse(response.active());
        assertFalse(customer.isActive());
        assertEquals("jane@example.com", response.email());
        verify(userRepository).save(customer);
    }

    @Test
    void deactivateUserRejectsSelfDeactivation() {
        Customer admin = new Customer("Administrator", ADMIN_EMAIL, "hash");
        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));

        ConflictException ex = assertThrows(ConflictException.class,
                () -> userService.deactivateUser(ADMIN_EMAIL, 1L));

        assertEquals("CANNOT_DEACTIVATE_SELF", ex.getCode());
        assertTrue(admin.isActive());
        verify(userRepository, never()).save(any());
    }

    @Test
    void deactivateUserRejectsUnknownUser() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class,
                () -> userService.deactivateUser(ADMIN_EMAIL, 99L));

        assertEquals("USER_NOT_FOUND", ex.getCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    void createUserCreatesCustomerWithHashedPassword() {
        when(userRepository.existsByEmailIgnoreCase("jane@example.com")).thenReturn(false);
        when(passwordEncoder.encode("Password123!")).thenReturn("hashed");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        UserSummaryResponse response = userService.createUser(new CreateUserRequest(
                "  Jane Doe  ", "  Jane@Example.com ", "Password123!", Role.CUSTOMER));

        assertEquals("Jane Doe", response.name());
        assertEquals("jane@example.com", response.email());
        assertEquals(Role.CUSTOMER, response.role());
        assertTrue(response.active());
        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertTrue(captor.getValue() instanceof Customer);
        assertEquals("hashed", captor.getValue().getPasswordHash());
    }

    @Test
    void createUserCreatesAdmin() {
        when(userRepository.existsByEmailIgnoreCase("boss@example.com")).thenReturn(false);
        when(passwordEncoder.encode("Password123!")).thenReturn("hashed");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        UserSummaryResponse response = userService.createUser(new CreateUserRequest(
                "Boss", "boss@example.com", "Password123!", Role.ADMIN));

        assertEquals(Role.ADMIN, response.role());
        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertTrue(captor.getValue() instanceof Admin);
    }

    @Test
    void createUserRejectsDuplicateEmailWithoutHashing() {
        when(userRepository.existsByEmailIgnoreCase("jane@example.com")).thenReturn(true);

        ConflictException ex = assertThrows(ConflictException.class, () -> userService.createUser(
                new CreateUserRequest("Jane Doe", "Jane@Example.com", "Password123!", Role.CUSTOMER)));

        assertEquals("EMAIL_ALREADY_EXISTS", ex.getCode());
        verifyNoInteractions(passwordEncoder);
        verify(userRepository, never()).save(any());
    }

    @Test
    void updateUserChangesNameAndEmailWhenRoleIsUnchanged() {
        Customer customer = new Customer("Jane Doe", "jane@example.com", "hash");
        when(userRepository.findById(5L)).thenReturn(Optional.of(customer));
        when(userRepository.existsByEmailIgnoreCase("new@example.com")).thenReturn(false);
        when(userRepository.save(customer)).thenReturn(customer);

        UserSummaryResponse response = userService.updateUser(ADMIN_EMAIL, 5L, new UpdateUserRequest(
                "  Jane Updated  ", " New@Example.com ", Role.CUSTOMER));

        assertEquals("Jane Updated", response.name());
        assertEquals("new@example.com", response.email());
        assertEquals(Role.CUSTOMER, response.role());
        assertEquals("Jane Updated", customer.getName());
        assertEquals("new@example.com", customer.getEmail());
        verify(userRepository).save(customer);
        verify(userRepository, never()).updateAccount(any(), any(), any(), any(), any());
    }

    @Test
    void updateUserChangesRoleUsingNativeUpdateAndReloadsAccount() {
        Customer customer = new Customer("Jane Doe", "jane@example.com", "hash");
        Admin promoted = new Admin("Jane Promoted", "promoted@example.com", "hash");
        when(userRepository.findById(5L)).thenReturn(Optional.of(customer), Optional.of(promoted));
        when(userRepository.existsByEmailIgnoreCase("promoted@example.com")).thenReturn(false);

        UserSummaryResponse response = userService.updateUser(ADMIN_EMAIL, 5L, new UpdateUserRequest(
                "  Jane Promoted ", "Promoted@Example.com", Role.ADMIN));

        assertEquals("Jane Promoted", response.name());
        assertEquals("promoted@example.com", response.email());
        assertEquals(Role.ADMIN, response.role());
        verify(userRepository).updateAccount(
                eq(5L),
                eq("Jane Promoted"),
                eq("promoted@example.com"),
                eq("ADMIN"),
                ArgumentMatchers.any(Instant.class)
        );
        verify(userRepository, never()).save(any());
    }

    @Test
    void updateUserRejectsOwnAccountChanges() {
        Customer admin = new Customer("Administrator", ADMIN_EMAIL, "hash");
        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));

        ConflictException ex = assertThrows(ConflictException.class, () -> userService.updateUser(
                ADMIN_EMAIL, 1L, new UpdateUserRequest("Changed", "changed@example.com", Role.ADMIN)));

        assertEquals("CANNOT_EDIT_SELF", ex.getCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    void updateUserRejectsDuplicateEmail() {
        Customer customer = new Customer("Jane Doe", "jane@example.com", "hash");
        when(userRepository.findById(5L)).thenReturn(Optional.of(customer));
        when(userRepository.existsByEmailIgnoreCase("taken@example.com")).thenReturn(true);

        ConflictException ex = assertThrows(ConflictException.class, () -> userService.updateUser(
                ADMIN_EMAIL, 5L, new UpdateUserRequest("Jane", "taken@example.com", Role.CUSTOMER)));

        assertEquals("EMAIL_ALREADY_EXISTS", ex.getCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    void updateUserRejectsUnknownUser() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class, () -> userService.updateUser(
                ADMIN_EMAIL, 99L, new UpdateUserRequest("Jane", "jane@example.com", Role.CUSTOMER)));

        assertEquals("USER_NOT_FOUND", ex.getCode());
    }

    @Test
    void activateUserReactivatesAccount() {
        Customer customer = new Customer("Jane Doe", "jane@example.com", "hash");
        customer.deactivate();
        when(userRepository.findById(5L)).thenReturn(Optional.of(customer));
        when(userRepository.save(customer)).thenReturn(customer);

        UserSummaryResponse response = userService.activateUser(5L);

        assertTrue(response.active());
        assertTrue(customer.isActive());
        verify(userRepository).save(customer);
    }

    @Test
    void activateUserRejectsUnknownUser() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class,
                () -> userService.activateUser(99L));

        assertEquals("USER_NOT_FOUND", ex.getCode());
        verify(userRepository, never()).save(any());
    }
}
