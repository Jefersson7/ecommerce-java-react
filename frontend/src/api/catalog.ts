import { apiClient } from './client'

export interface Category {
  id: number
  name: string
  slug: string
}

export type ProductStatusFilter = 'active' | 'inactive' | 'all'

export interface ProductSummary {
  id: number
  name: string
  price: number
  imageUrl: string | null
  stock: number
  active: boolean
  category: Category
}

export interface Product extends ProductSummary {
  description: string
  createdAt: string
  updatedAt: string
}

export interface ProductInput {
  name: string
  description: string
  price: number
  stock: number
  imageUrl: string | null
  categoryId: number
}

export interface ProductPage {
  content: ProductSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface ProductQuery {
  name?: string
  categories?: string[]
  minPrice?: number
  maxPrice?: number
  page?: number
  size?: number
  sort?: string
  status?: ProductStatusFilter
}

export async function fetchCategories(): Promise<Category[]> {
  const { data } = await apiClient.get<Category[]>('/categories')
  return data
}

export async function fetchProducts(query: ProductQuery = {}): Promise<ProductPage> {
  const params = new URLSearchParams()
  if (query.name) {
    params.set('name', query.name)
  }
  for (const category of query.categories ?? []) {
    params.append('category', category)
  }
  if (query.minPrice !== undefined) {
    params.set('minPrice', String(query.minPrice))
  }
  if (query.maxPrice !== undefined) {
    params.set('maxPrice', String(query.maxPrice))
  }
  if (query.page !== undefined) {
    params.set('page', String(query.page))
  }
  if (query.size !== undefined) {
    params.set('size', String(query.size))
  }
  if (query.sort) {
    params.set('sort', query.sort)
  }
  if (query.status) {
    params.set('status', query.status)
  }
  const { data } = await apiClient.get<ProductPage>('/products', { params })
  return data
}

export async function fetchProduct(id: string | number): Promise<Product> {
  const { data } = await apiClient.get<Product>(`/products/${id}`)
  return data
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const { data } = await apiClient.post<Product>('/products', input)
  return data
}

export async function updateProduct(id: string | number, input: ProductInput): Promise<Product> {
  const { data } = await apiClient.put<Product>(`/products/${id}`, input)
  return data
}

export async function deactivateProduct(id: string | number): Promise<void> {
  await apiClient.delete(`/products/${id}`)
}

export async function activateProduct(id: string | number): Promise<Product> {
  const { data } = await apiClient.post<Product>(`/products/${id}/activate`)
  return data
}
