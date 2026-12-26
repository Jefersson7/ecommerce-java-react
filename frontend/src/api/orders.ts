import { apiClient } from './client'

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED'

export interface OrderCustomer {
  id: number
  name: string
  email: string
}

export interface OrderItem {
  productId: number
  productName: string
  unitPrice: number
  imageUrl: string | null
  quantity: number
  subtotal: number
}

export interface Order {
  id: number
  status: OrderStatus
  customer: OrderCustomer
  total: number
  createdAt: string
  updatedAt: string
  items: OrderItem[]
}

export interface OrderSummary {
  id: number
  status: OrderStatus
  customer: OrderCustomer
  total: number
  itemCount: number
  createdAt: string
}

export interface OrderPage {
  content: OrderSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface OrderLineInput {
  productId: number
  quantity: number
}

export interface OrdersQuery {
  page?: number
  size?: number
  status?: OrderStatus
}

export async function createOrder(items: OrderLineInput[]): Promise<Order> {
  const { data } = await apiClient.post<Order>('/orders', { items })
  return data
}

export async function fetchOrders(query: OrdersQuery = {}): Promise<OrderPage> {
  const params: Record<string, number | string> = {}
  if (query.page !== undefined) {
    params.page = query.page
  }
  if (query.size !== undefined) {
    params.size = query.size
  }
  if (query.status !== undefined) {
    params.status = query.status
  }
  const { data } = await apiClient.get<OrderPage>('/orders', { params })
  return data
}

export async function fetchOrder(id: string | number): Promise<Order> {
  const { data } = await apiClient.get<Order>(`/orders/${id}`)
  return data
}

export async function confirmOrder(id: string | number): Promise<Order> {
  const { data } = await apiClient.post<Order>(`/orders/${id}/confirm`)
  return data
}

export async function cancelOrder(id: string | number): Promise<Order> {
  const { data } = await apiClient.post<Order>(`/orders/${id}/cancel`)
  return data
}
