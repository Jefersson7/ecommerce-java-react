package com.ecommerce.api.order;

import com.ecommerce.api.order.dto.OrderItemCount;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    @Query("""
            select new com.ecommerce.api.order.dto.OrderItemCount(oi.order.id, sum(oi.quantity))
            from OrderItem oi
            where oi.order.id in :orderIds
            group by oi.order.id
            """)
    List<OrderItemCount> countItemsByOrderIds(@Param("orderIds") Collection<Long> orderIds);
}
