import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as ordersApi from '../api/orders'
import { adminUser, makeOrdersPage, pendingOrder } from '../test/fixtures'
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
const cancelOrderMock = vi.mocked(ordersApi.cancelOrder)
const adminState = { auth: { user: adminUser, status: 'authenticated' as const } }

describe('AdminOrderDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/admin/orders/101')
    vi.mocked(ordersApi.fetchOrders).mockResolvedValue(makeOrdersPage([]))
  })

  it('renders customer, snapshot items and only the cancel action', async () => {
    fetchOrderMock.mockResolvedValue(pendingOrder)
    renderApp(<App />, adminState)

    expect(await screen.findByRole('heading', { name: 'Order #101' })).toBeInTheDocument()
    expect(screen.getByText('Customer')).toBeInTheDocument()
    expect(screen.getByText('Jane Doe')).toBeInTheDocument()
    expect(screen.getByText('jane@example.com')).toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Wireless Headphones' })).toHaveAttribute(
      'href',
      '/products/1',
    )
    expect(screen.getByText('$129.99 × 2')).toBeInTheDocument()
    expect(screen.getAllByText('$291.98')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Cancel order' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirm order' })).not.toBeInTheDocument()
    expect(fetchOrderMock).toHaveBeenCalledWith('101')
  })

  it('cancels a pending order and hides the action', async () => {
    fetchOrderMock.mockResolvedValue(pendingOrder)
    cancelOrderMock.mockResolvedValue({ ...pendingOrder, status: 'CANCELLED' })
    renderApp(<App />, adminState)
    await screen.findByRole('heading', { name: 'Order #101' })

    fireEvent.click(screen.getByRole('button', { name: 'Cancel order' }))

    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
    expect(await screen.findByText('Order cancelled and stock restored')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
    expect(cancelOrderMock).toHaveBeenCalledWith('101')
  })

  it('shows the server error when cancelling fails', async () => {
    fetchOrderMock.mockResolvedValue(pendingOrder)
    cancelOrderMock.mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { detail: 'Only PENDING orders can be cancelled' } },
    })
    renderApp(<App />, adminState)
    await screen.findByRole('heading', { name: 'Order #101' })

    fireEvent.click(screen.getByRole('button', { name: 'Cancel order' }))

    expect(
      await screen.findByText('Only PENDING orders can be cancelled'),
    ).toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
  })

  it('shows the not found state for unknown orders', async () => {
    fetchOrderMock.mockRejectedValue({
      isAxiosError: true,
      response: { status: 404, data: { detail: 'Order 101 was not found' } },
    })
    renderApp(<App />, adminState)

    expect(await screen.findByRole('heading', { name: 'Order not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to orders' })).toHaveAttribute(
      'href',
      '/admin/orders',
    )
  })

  it('shows a floating notification and redirects to the admin orders list on load failure', async () => {
    fetchOrderMock.mockRejectedValueOnce({ isAxiosError: true, code: 'ERR_NETWORK' })
    renderApp(<App />, adminState)

    expect(await screen.findByText(/Unable to reach the server/)).toBeInTheDocument()
    await waitFor(() => expect(window.location.pathname).toBe('/admin/orders'))
    expect(await screen.findByRole('heading', { name: 'No orders found' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    expect(fetchOrderMock).toHaveBeenCalledTimes(1)
  })
})
