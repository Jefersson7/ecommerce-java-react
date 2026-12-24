import { describe, expect, it } from 'vitest'
import { headphones, makePage } from '../../test/fixtures'
import catalogReducer, { initialCatalogState, loadProducts } from './catalogSlice'

describe('catalogSlice', () => {
  it('marks the catalog as loading when a request starts', () => {
    const state = catalogReducer(initialCatalogState, loadProducts.pending('req-1', { page: 0 }))

    expect(state.status).toBe('loading')
    expect(state.error).toBeNull()
    expect(state.currentRequestId).toBe('req-1')
  })

  it('stores page data when a request succeeds', () => {
    const page = makePage([headphones], { page: 2, size: 12, totalElements: 30, totalPages: 3 })

    const state = catalogReducer(
      catalogReducer(initialCatalogState, loadProducts.pending('req-1', { page: 2 })),
      loadProducts.fulfilled(page, 'req-1', { page: 2 }),
    )

    expect(state.status).toBe('succeeded')
    expect(state.items).toEqual([headphones])
    expect(state.page).toBe(2)
    expect(state.size).toBe(12)
    expect(state.totalElements).toBe(30)
    expect(state.totalPages).toBe(3)
    expect(state.currentRequestId).toBeNull()
  })

  it('stores the error message when a request fails', () => {
    const state = catalogReducer(
      catalogReducer(initialCatalogState, loadProducts.pending('req-1', { page: 0 })),
      loadProducts.rejected(new Error('Request failed'), 'req-1', { page: 0 }, 'Unable to load products.'),
    )

    expect(state.status).toBe('failed')
    expect(state.error).toBe('Unable to load products.')
    expect(state.currentRequestId).toBeNull()
  })

  it('ignores stale responses from older requests', () => {
    const pendingFirst = catalogReducer(initialCatalogState, loadProducts.pending('req-1', { page: 0 }))
    const pendingSecond = catalogReducer(pendingFirst, loadProducts.pending('req-2', { page: 0 }))

    const staleFulfilled = catalogReducer(
      pendingSecond,
      loadProducts.fulfilled(makePage([headphones]), 'req-1', { page: 0 }),
    )
    expect(staleFulfilled.status).toBe('loading')
    expect(staleFulfilled.items).toEqual([])

    const staleRejected = catalogReducer(
      pendingSecond,
      loadProducts.rejected(new Error('old'), 'req-1', { page: 0 }, 'old error'),
    )
    expect(staleRejected.status).toBe('loading')
    expect(staleRejected.error).toBeNull()
  })
})
