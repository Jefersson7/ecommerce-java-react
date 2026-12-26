package com.ecommerce.api.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            UPDATE users
            SET name = :name,
                email = :email,
                user_type = :userType,
                updated_at = :updatedAt
            WHERE id = :id
            """, nativeQuery = true)
    int updateAccount(
            @Param("id") Long id,
            @Param("name") String name,
            @Param("email") String email,
            @Param("userType") String userType,
            @Param("updatedAt") Instant updatedAt
    );
}
