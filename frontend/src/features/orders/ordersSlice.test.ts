import { describe, expect, it } from 'vitest'
import { makeOrdersPage, pendingOrderSummary } from '../../test/fixtures'
import ordersReducer, {
  initialOrdersState,
  loadOrders,
} from './ordersSlice'

describe('ordersSlice', () => {
  it('marks orders as loading when a request starts', () => {
    const state = ordersReducer(initialOrdersState, loadOrders.pending('req-1', { page: 0 }))

    expect(state.status).toBe('loading')
    expect(state.error).toBeNull()
    expect(state.currentRequestId).toBe('req-1')
  })

  it('stores page data when a request succeeds', () => {
    const page = makeOrdersPage([pendingOrderSummary], { page: 1, totalElements: 11, totalPages: 2 })

    const state = ordersReducer(
      ordersReducer(initialOrdersState, loadOrders.pending('req-1', { page: 1 })),
      loadOrders.fulfilled(page, 'req-1', { page: 1 }),
    )

    expect(state.status).toBe('succeeded')
    expect(state.items).toEqual([pendingOrderSummary])
    expect(state.page).toBe(1)
    expect(state.totalElements).toBe(11)
    expect(state.totalPages).toBe(2)
    expect(state.currentRequestId).toBeNull()
  })

  it('stores the error message when a request fails', () => {
    const state = ordersReducer(
      ordersReducer(initialOrdersState, loadOrders.pending('req-1', { page: 0 })),
      loadOrders.rejected(new Error('Request failed'), 'req-1', { page: 0 }, 'Unable to load orders.'),
    )

    expect(state.status).toBe('failed')
    expect(state.error).toBe('Unable to load orders.')
    expect(state.currentRequestId).toBeNull()
  })

  it('ignores stale responses from older requests', () => {
    const first = ordersReducer(initialOrdersState, loadOrders.pending('req-1', { page: 0 }))
    const second = ordersReducer(first, loadOrders.pending('req-2', { page: 1 }))

    const staleFulfilled = ordersReducer(
      second,
      loadOrders.fulfilled(makeOrdersPage([pendingOrderSummary]), 'req-1', { page: 0 }),
    )
    expect(staleFulfilled.status).toBe('loading')
    expect(staleFulfilled.items).toEqual([])

    const staleRejected = ordersReducer(
      second,
      loadOrders.rejected(new Error('old'), 'req-1', { page: 0 }, 'old error'),
    )
    expect(staleRejected.status).toBe('loading')
    expect(staleRejected.error).toBeNull()
  })
})
