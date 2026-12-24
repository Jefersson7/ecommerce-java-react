import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as ordersApi from '../api/orders'
import {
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

const customer = {
  id: 1,
  name: 'Jane Doe',
  email: 'jane@example.com',
  role: 'CUSTOMER' as const,
}

const authenticated = { auth: { user: customer, status: 'authenticated' as const } }

describe('OrdersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/orders')
  })

  it('redirects guests to the login page', async () => {
    renderApp(<App />, { auth: { user: null, status: 'guest' } })

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
    expect(fetchOrdersMock).not.toHaveBeenCalled()
  })

  it('shows a loading state while the session is being checked', () => {
    renderApp(<App />, { auth: { user: null, status: 'checking' } })

    expect(screen.getByLabelText('Checking session')).toBeInTheDocument()
    expect(fetchOrdersMock).not.toHaveBeenCalled()
  })

  it('renders the order history with status and details links', async () => {
    fetchOrdersMock.mockResolvedValue(makeOrdersPage([pendingOrderSummary, confirmedOrderSummary]))

    renderApp(<App />, authenticated)

    expect(await screen.findByRole('heading', { name: 'Order #101' })).toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Order #100' })).toBeInTheDocument()
    expect(screen.getByText('Confirmed')).toBeInTheDocument()
    expect(screen.getByText('2 orders')).toBeInTheDocument()
    const links = screen.getAllByRole('link', { name: 'View details' })
    expect(links[0]).toHaveAttribute('href', '/orders/101')
    expect(links[1]).toHaveAttribute('href', '/orders/100')
    expect(fetchOrdersMock).toHaveBeenCalledWith({ page: 0, size: 10 })
  })

  it('shows the empty state', async () => {
    fetchOrdersMock.mockResolvedValue(makeOrdersPage([]))

    renderApp(<App />, authenticated)

    expect(await screen.findByRole('heading', { name: 'No orders yet' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to catalog/i })).toHaveAttribute('href', '/')
  })

  it('shows an error and retries', async () => {
    fetchOrdersMock
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: { status: 500, data: { detail: 'Database is unavailable' } },
      })
      .mockResolvedValueOnce(makeOrdersPage([pendingOrderSummary]))

    renderApp(<App />, authenticated)

    expect(await screen.findByText('Database is unavailable')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Order #101' })).toBeInTheDocument()
    expect(fetchOrdersMock).toHaveBeenCalledTimes(2)
  })

  it('paginates through the order history using the URL', async () => {
    fetchOrdersMock.mockResolvedValue(
      makeOrdersPage([pendingOrderSummary], { totalElements: 12, totalPages: 2 }),
    )

    renderApp(<App />, authenticated)
    await screen.findByRole('heading', { name: 'Order #101' })

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }))

    await waitFor(() => expect(window.location.search).toBe('?page=1'))
    await waitFor(() =>
      expect(fetchOrdersMock).toHaveBeenLastCalledWith({ page: 1, size: 10 }),
    )
  })
})
