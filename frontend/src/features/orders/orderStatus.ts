import type { OrderStatus } from '../../api/orders'

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; color: 'warning' | 'success' | 'error' }
> = {
  PENDING: { label: 'Pending', color: 'warning' },
  CONFIRMED: { label: 'Confirmed', color: 'success' },
  CANCELLED: { label: 'Cancelled', color: 'error' },
}
