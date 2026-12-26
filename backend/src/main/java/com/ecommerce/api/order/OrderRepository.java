package com.ecommerce.api.order;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long>, JpaSpecificationExecutor<Order> {

    @Override
    @EntityGraph(attributePaths = "user")
    Page<Order> findAll(Specification<Order> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"items", "user"})
    @Query("select o from Order o where o.id = :id and lower(o.user.email) = lower(:email)")
    Optional<Order> findByIdAndUserEmailWithItems(@Param("id") Long id, @Param("email") String email);

    @EntityGraph(attributePaths = {"items", "user"})
    @Query("select o from Order o where o.id = :id")
    Optional<Order> findByIdWithItemsAndUser(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = {"items", "user"})
    @Query("select o from Order o where o.id = :id and lower(o.user.email) = lower(:email)")
    Optional<Order> findByIdAndUserEmailForUpdate(@Param("id") Long id, @Param("email") String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = {"items", "user"})
    @Query("select o from Order o where o.id = :id")
    Optional<Order> findByIdForUpdate(@Param("id") Long id);
}
