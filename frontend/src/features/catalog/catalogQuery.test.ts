import { describe, expect, it } from 'vitest'
import { DEFAULT_PAGE_SIZE, DEFAULT_SORT, parseCatalogQuery } from './catalogQuery'

describe('parseCatalogQuery', () => {
  it('returns defaults for empty params', () => {
    expect(parseCatalogQuery(new URLSearchParams())).toEqual({
      name: undefined,
      categories: [],
      minPrice: undefined,
      maxPrice: undefined,
      page: 0,
      size: DEFAULT_PAGE_SIZE,
      sort: DEFAULT_SORT,
    })
  })

  it('parses valid filters, pagination, page size and sort', () => {
    const query = parseCatalogQuery(
      new URLSearchParams(
        'name=head&category=electronics&category=fashion&category=electronics&minPrice=50&maxPrice=200&page=2&size=24&sort=price,desc',
      ),
    )

    expect(query).toEqual({
      name: 'head',
      categories: ['electronics', 'fashion'],
      minPrice: 50,
      maxPrice: 200,
      page: 2,
      size: 24,
      sort: 'price,desc',
    })
  })

  it('ignores invalid or unknown values', () => {
    const query = parseCatalogQuery(
      new URLSearchParams(
        'name=%20%20&category=%20&category=sports&category=sports&minPrice=-5&maxPrice=abc&page=-1&size=100&sort=stock,asc',
      ),
    )

    expect(query.name).toBeUndefined()
    expect(query.categories).toEqual(['sports'])
    expect(query.minPrice).toBeUndefined()
    expect(query.maxPrice).toBeUndefined()
    expect(query.page).toBe(0)
    expect(query.size).toBe(DEFAULT_PAGE_SIZE)
    expect(query.sort).toBe(DEFAULT_SORT)
  })
})
