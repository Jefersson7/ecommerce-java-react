import type { Category, Product, ProductPage, ProductSummary } from '../api/catalog'
import type { Order, OrderPage, OrderSummary } from '../api/orders'

export const electronics: Category = { id: 1, name: 'Electronics', slug: 'electronics' }

export const headphones: ProductSummary = {
  id: 1,
  name: 'Wireless Headphones',
  price: 129.99,
  imageUrl: 'https://example.com/headphones.jpg',
  stock: 24,
  category: electronics,
}

export const keyboard: ProductSummary = {
  id: 4,
  name: 'Mechanical Keyboard',
  price: 149.99,
  imageUrl: null,
  stock: 0,
  category: electronics,
}

export const headphonesDetail: Product = {
  ...headphones,
  description: 'Over-ear wireless headphones with active noise cancellation.',
  active: true,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
}

export function makePage(
  content: ProductSummary[],
  overrides: Partial<ProductPage> = {},
): ProductPage {
  return {
    content,
    page: 0,
    size: 12,
    totalElements: content.length,
    totalPages: content.length === 0 ? 0 : 1,
    ...overrides,
  }
}

export const pendingOrderSummary: OrderSummary = {
  id: 101,
  status: 'PENDING',
  total: 291.98,
  itemCount: 3,
  createdAt: '2026-01-02T10:00:00Z',
}

export const confirmedOrderSummary: OrderSummary = {
  id: 100,
  status: 'CONFIRMED',
  total: 32,
  itemCount: 1,
  createdAt: '2026-01-01T10:00:00Z',
}

export const pendingOrder: Order = {
  id: 101,
  status: 'PENDING',
  total: 291.98,
  createdAt: '2026-01-02T10:00:00Z',
  updatedAt: '2026-01-02T10:00:00Z',
  items: [
    {
      productId: 1,
      productName: 'Wireless Headphones',
      unitPrice: 129.99,
      imageUrl: 'https://example.com/headphones.jpg',
      quantity: 2,
      subtotal: 259.98,
    },
    {
      productId: 7,
      productName: 'Canvas Tote Bag',
      unitPrice: 32,
      imageUrl: null,
      quantity: 1,
      subtotal: 32,
    },
  ],
}

export function makeOrdersPage(
  content: OrderSummary[],
  overrides: Partial<OrderPage> = {},
): OrderPage {
  return {
    content,
    page: 0,
    size: 10,
    totalElements: content.length,
    totalPages: content.length === 0 ? 0 : 1,
    ...overrides,
  }
}
