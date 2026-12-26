import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as authApi from '../api/auth'
import * as catalogApi from '../api/catalog'
import { electronics, headphones, makePage } from '../test/fixtures'
import { renderApp } from '../test/utils'

vi.mock('../api/auth', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  fetchCurrentUser: vi.fn(),
  logoutUser: vi.fn(),
}))

vi.mock('../api/catalog', () => ({
  fetchCategories: vi.fn(),
  fetchProducts: vi.fn(),
  fetchProduct: vi.fn(),
}))

const admin = {
  id: 2,
  name: 'Administrator',
  email: 'admin@ecommerce.local',
  role: 'ADMIN' as const,
}

describe('AppLayout authentication navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/')
    vi.mocked(catalogApi.fetchCategories).mockResolvedValue([electronics])
    vi.mocked(catalogApi.fetchProducts).mockResolvedValue(makePage([headphones]))
  })

  it('shows login and register options to guests', async () => {
    renderApp(<App />, { auth: { user: null, status: 'guest' } })
    await screen.findByText('Wireless Headphones')

    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    expect(await screen.findByRole('link', { name: 'Login' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Register' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Catalog' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'My Cart' })).toHaveAttribute('href', '/cart')
    expect(screen.queryByRole('link', { name: 'Products' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'My orders' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Orders' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument()
  })

  it('hides the catalog search, cart and sign in link on auth pages', () => {
    window.history.pushState({}, '', '/login')
    renderApp(<App />, { auth: { user: null, status: 'guest' } })

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Search')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Cart' })).not.toBeInTheDocument()
  })

  it('shows the cart badge and drawer entry with the item count', async () => {
    renderApp(<App />, {
      auth: { user: null, status: 'guest' },
      cart: {
        items: [
          {
            productId: 1,
            name: 'Wireless Headphones',
            price: 129.99,
            imageUrl: null,
            stock: 24,
            quantity: 2,
          },
        ],
      },
    })
    await screen.findByText('Wireless Headphones')

    const cartLink = screen.getByRole('link', { name: 'Cart' })
    expect(cartLink).toHaveAttribute('href', '/cart')
    expect(cartLink).toHaveTextContent('2')

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    expect(await screen.findByRole('link', { name: 'My Cart (2)' })).toBeInTheDocument()
  })

  it('shows the user and logs out from the header', async () => {
    vi.mocked(authApi.logoutUser).mockResolvedValue(undefined)
    renderApp(<App />, { auth: { user: admin, status: 'authenticated' } })
    await screen.findByText('Wireless Headphones')

    expect(screen.getByText('Administrator')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    expect(await screen.findByRole('link', { name: 'Products' })).toHaveAttribute(
      'href',
      '/admin/products',
    )
    expect(screen.getByRole('link', { name: 'Catalog' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Orders' })).toHaveAttribute(
      'href',
      '/admin/orders',
    )
    expect(screen.getByRole('link', { name: 'Users' })).toHaveAttribute(
      'href',
      '/admin/users',
    )
    expect(screen.getByRole('link', { name: 'My Cart' })).toHaveAttribute('href', '/cart')
    expect(screen.queryByRole('link', { name: 'My orders' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }))

    await waitFor(() => expect(authApi.logoutUser).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByText('Administrator')).not.toBeInTheDocument()
  })

  it('hides the admin drawer links from customers', async () => {
    const customer = {
      id: 1,
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'CUSTOMER' as const,
    }
    renderApp(<App />, { auth: { user: customer, status: 'authenticated' } })
    await screen.findByText('Wireless Headphones')

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    expect(await screen.findByRole('link', { name: 'My orders' })).toHaveAttribute(
      'href',
      '/orders',
    )
    expect(screen.getByRole('link', { name: 'Catalog' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'My Cart' })).toHaveAttribute('href', '/cart')
    expect(screen.queryByRole('link', { name: 'Products' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Orders' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument()
  })

  it('hides the catalog search input on admin pages', async () => {
    window.history.pushState({}, '', '/admin/products')
    renderApp(<App />, { auth: { user: admin, status: 'authenticated' } })

    expect(await screen.findByRole('heading', { name: 'Products' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Search')).not.toBeInTheDocument()
  })
})
