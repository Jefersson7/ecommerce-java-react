import { apiClient } from './client'

export interface Category {
  id: number
  name: string
  slug: string
}

export interface ProductSummary {
  id: number
  name: string
  price: number
  imageUrl: string | null
  stock: number
  category: Category
}

export interface Product extends ProductSummary {
  description: string
  active: boolean
  createdAt: string
  updatedAt: string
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
  const { data } = await apiClient.get<ProductPage>('/products', { params })
  return data
}

export async function fetchProduct(id: string | number): Promise<Product> {
  const { data } = await apiClient.get<Product>(`/products/${id}`)
  return data
}
