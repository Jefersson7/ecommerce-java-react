import type { Category, Product, ProductPage, ProductSummary } from '../api/catalog'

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
