package com.ecommerce.api.order;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long> {

    Page<Order> findByUserEmailIgnoreCaseOrderByCreatedAtDescIdDesc(String email, Pageable pageable);

    @EntityGraph(attributePaths = "items")
    @Query("select o from Order o where o.id = :id and lower(o.user.email) = lower(:email)")
    Optional<Order> findByIdAndUserEmailWithItems(@Param("id") Long id, @Param("email") String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = "items")
    @Query("select o from Order o where o.id = :id and lower(o.user.email) = lower(:email)")
    Optional<Order> findByIdAndUserEmailForUpdate(@Param("id") Long id, @Param("email") String email);
}
