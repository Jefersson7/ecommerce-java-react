import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as ordersApi from '../api/orders'
import { makeOrdersPage, pendingOrder } from '../test/fixtures'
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

const fetchOrderMock = vi.mocked(ordersApi.fetchOrder)
const confirmOrderMock = vi.mocked(ordersApi.confirmOrder)
const cancelOrderMock = vi.mocked(ordersApi.cancelOrder)

const customer = {
  id: 1,
  name: 'Jane Doe',
  email: 'jane@example.com',
  role: 'CUSTOMER' as const,
}

const authenticated = { auth: { user: customer, status: 'authenticated' as const } }

describe('OrderDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/orders/101')
    vi.mocked(ordersApi.fetchOrders).mockResolvedValue(makeOrdersPage([]))
  })

  it('renders the order detail with items, totals and pending actions', async () => {
    fetchOrderMock.mockResolvedValue(pendingOrder)

    renderApp(<App />, authenticated)

    expect(await screen.findByRole('heading', { name: 'Order #101' })).toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Wireless Headphones' })).toHaveAttribute(
      'href',
      '/products/1',
    )
    expect(screen.getByText('$129.99 × 2')).toBeInTheDocument()
    expect(screen.getByText('$259.98')).toBeInTheDocument()
    expect(screen.getByText('Canvas Tote Bag')).toBeInTheDocument()
    expect(screen.getAllByText('$291.98')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Confirm order' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel order' })).toBeInTheDocument()
    expect(fetchOrderMock).toHaveBeenCalledWith('101')
  })

  it('confirms a pending order', async () => {
    fetchOrderMock.mockResolvedValue(pendingOrder)
    confirmOrderMock.mockResolvedValue({ ...pendingOrder, status: 'CONFIRMED' })

    renderApp(<App />, authenticated)
    await screen.findByRole('heading', { name: 'Order #101' })

    fireEvent.click(screen.getByRole('button', { name: 'Confirm order' }))

    expect(await screen.findByText('Confirmed')).toBeInTheDocument()
    expect(await screen.findByText('Order confirmed')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirm order' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
    expect(confirmOrderMock).toHaveBeenCalledWith('101')
  })

  it('cancels a pending order', async () => {
    fetchOrderMock.mockResolvedValue(pendingOrder)
    cancelOrderMock.mockResolvedValue({ ...pendingOrder, status: 'CANCELLED' })

    renderApp(<App />, authenticated)
    await screen.findByRole('heading', { name: 'Order #101' })

    fireEvent.click(screen.getByRole('button', { name: 'Cancel order' }))

    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
    expect(await screen.findByText('Order cancelled')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirm order' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
    expect(cancelOrderMock).toHaveBeenCalledWith('101')
  })

  it('shows the server error when an order action fails', async () => {
    fetchOrderMock.mockResolvedValue(pendingOrder)
    confirmOrderMock.mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { detail: 'Only PENDING orders can be confirmed' } },
    })

    renderApp(<App />, authenticated)
    await screen.findByRole('heading', { name: 'Order #101' })

    fireEvent.click(screen.getByRole('button', { name: 'Confirm order' }))

    expect(await screen.findByText('Only PENDING orders can be confirmed')).toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm order' })).toBeEnabled()
  })

  it('shows the not found state for unknown or foreign orders', async () => {
    fetchOrderMock.mockRejectedValue({
      isAxiosError: true,
      response: { status: 404, data: { detail: 'Order 101 was not found' } },
    })

    renderApp(<App />, authenticated)

    expect(await screen.findByRole('heading', { name: 'Order not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to orders' })).toHaveAttribute('href', '/orders')
  })

  it('shows a floating notification and redirects to the orders list on load failure', async () => {
    fetchOrderMock.mockRejectedValueOnce({ isAxiosError: true, code: 'ERR_NETWORK' })

    renderApp(<App />, authenticated)

    expect(await screen.findByText(/Unable to reach the server/)).toBeInTheDocument()
    await waitFor(() => expect(window.location.pathname).toBe('/orders'))
    expect(await screen.findByRole('heading', { name: 'No orders yet' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    expect(fetchOrderMock).toHaveBeenCalledTimes(1)
  })

  it('redirects guests to the login page', async () => {
    renderApp(<App />, { auth: { user: null, status: 'guest' } })

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(fetchOrderMock).not.toHaveBeenCalled()
  })
})
