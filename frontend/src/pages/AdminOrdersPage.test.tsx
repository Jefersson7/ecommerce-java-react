import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as ordersApi from '../api/orders'
import {
  adminUser,
  confirmedOrderSummary,
  makeOrdersPage,
  pendingOrderSummary,
} from '../test/fixtures'
import { renderApp } from '../test/utils'

vi.mock('../api/auth', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  fetchCurrentUser: vi.fn(),
  logoutUser: vi.fn(),
}))

vi.mock('../api/orders', () => ({
  createOrder: vi.fn(),
  fetchOrders: vi.fn(),
  fetchOrder: vi.fn(),
  confirmOrder: vi.fn(),
  cancelOrder: vi.fn(),
}))

const fetchOrdersMock = vi.mocked(ordersApi.fetchOrders)
const adminState = { auth: { user: adminUser, status: 'authenticated' as const } }

async function selectOption(label: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }))
  fireEvent.click(await screen.findByRole('option', { name: option }))
}

describe('AdminOrdersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/admin/orders')
    fetchOrdersMock.mockResolvedValue(makeOrdersPage([pendingOrderSummary, confirmedOrderSummary]))
  })

  it('shows a loading skeleton while orders load', () => {
    fetchOrdersMock.mockReturnValue(new Promise(() => {}))
    renderApp(<App />, adminState)

    expect(screen.getByLabelText('Loading orders')).toBeInTheDocument()
  })

  it('lists all orders with customer details and detail links', async () => {
    renderApp(<App />, adminState)

    expect(await screen.findByRole('heading', { name: 'Order #101' })).toBeInTheDocument()
    expect(screen.getAllByText('Jane Doe · jane@example.com')).toHaveLength(2)
    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(screen.getByText('Confirmed')).toBeInTheDocument()
    expect(screen.getByText('2 orders')).toBeInTheDocument()
    const links = screen.getAllByRole('link', { name: 'View details' })
    expect(links[0]).toHaveAttribute('href', '/admin/orders/101')
    expect(links[1]).toHaveAttribute('href', '/admin/orders/100')
    expect(fetchOrdersMock).toHaveBeenCalledWith({ page: 0, size: 10, status: undefined })
  })

  it('filters by status and paginates using the URL', async () => {
    fetchOrdersMock.mockResolvedValue(
      makeOrdersPage([pendingOrderSummary], { totalElements: 11, totalPages: 2 }),
    )
    renderApp(<App />, adminState)
    await screen.findByRole('heading', { name: 'Order #101' })

    await selectOption('Status', 'Pending')
    await waitFor(() =>
      expect(fetchOrdersMock).toHaveBeenLastCalledWith({
        page: 0,
        size: 10,
        status: 'PENDING',
      }),
    )
    expect(window.location.search).toBe('?status=PENDING')

    await selectOption('Status', 'All statuses')
    await waitFor(() => expect(window.location.search).toBe(''))
    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }))
    await waitFor(() => expect(window.location.search).toBe('?page=1'))
    await waitFor(() =>
      expect(fetchOrdersMock).toHaveBeenLastCalledWith({
        page: 1,
        size: 10,
        status: undefined,
      }),
    )
  })

  it('shows an error and retries', async () => {
    fetchOrdersMock
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: { status: 500, data: { detail: 'Orders unavailable' } },
      })
      .mockResolvedValueOnce(makeOrdersPage([pendingOrderSummary]))
    renderApp(<App />, adminState)

    expect(await screen.findByText('Orders unavailable')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Order #101' })).toBeInTheDocument()
    expect(fetchOrdersMock).toHaveBeenCalledTimes(2)
  })

  it('shows an empty state when no orders match', async () => {
    fetchOrdersMock.mockResolvedValue(makeOrdersPage([]))
    renderApp(<App />, adminState)

    expect(await screen.findByRole('heading', { name: 'No orders found' })).toBeInTheDocument()
  })
})
