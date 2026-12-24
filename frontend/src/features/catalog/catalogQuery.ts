export const DEFAULT_PAGE_SIZE = 12
export const PAGE_SIZE_OPTIONS: readonly number[] = [8, 12, 24, 48]
export const DEFAULT_SORT = 'name,asc'

export const SORT_OPTIONS = [
  { value: 'name,asc', label: 'Name (A–Z)' },
  { value: 'price,asc', label: 'Price: low to high' },
  { value: 'price,desc', label: 'Price: high to low' },
  { value: 'createdAt,desc', label: 'Newest' },
] as const

export interface CatalogQuery {
  name?: string
  categories: string[]
  minPrice?: number
  maxPrice?: number
  page: number
  size: number
  sort: string
}

function parseNonNegative(value: string | null): number | undefined {
  if (value === null || value.trim() === '') {
    return undefined
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

export function parseCatalogQuery(params: URLSearchParams): CatalogQuery {
  const name = params.get('name')?.trim() || undefined
  const categories = Array.from(
    new Set(
      params
        .getAll('category')
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  )
  const minPrice = parseNonNegative(params.get('minPrice'))
  const maxPrice = parseNonNegative(params.get('maxPrice'))

  const rawPage = parseNonNegative(params.get('page'))
  const page = rawPage !== undefined && Number.isInteger(rawPage) ? rawPage : 0

  const rawSize = parseNonNegative(params.get('size'))
  const size =
    rawSize !== undefined && PAGE_SIZE_OPTIONS.includes(rawSize) ? rawSize : DEFAULT_PAGE_SIZE

  const rawSort = params.get('sort')
  const sort = SORT_OPTIONS.some((option) => option.value === rawSort) ? rawSort! : DEFAULT_SORT

  return { name, categories, minPrice, maxPrice, page, size, sort }
}
