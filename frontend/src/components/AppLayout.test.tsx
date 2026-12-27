import { fireEvent, screen, waitFor, within } from '@testing-library/react'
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

const customer = {
  id: 1,
  name: 'Jane Doe',
  email: 'jane@example.com',
  role: 'CUSTOMER' as const,
}

describe('AppLayout navigation and account controls', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/')
    vi.mocked(catalogApi.fetchCategories).mockResolvedValue([electronics])
    vi.mocked(catalogApi.fetchProducts).mockResolvedValue(makePage([headphones]))
  })

  it('shows the view title and guest options without the old brand', async () => {
    renderApp(<App />, { auth: { user: null, status: 'guest' } })
    await screen.findByText('Wireless Headphones')

    expect(screen.getByRole('heading', { name: 'Catalog' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'E-Commerce' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Account menu' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'My orders' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    expect(screen.getByText('Menu')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close navigation menu' })).toBeInTheDocument()
    const sidebar = within(await screen.findByRole('navigation', { name: 'Sidebar navigation' }))
    expect(sidebar.getByRole('link', { name: 'Catalog' })).toHaveAttribute('href', '/')
    expect(sidebar.getByRole('link', { name: 'My Cart' })).toHaveAttribute('href', '/cart')
    expect(sidebar.getByRole('link', { name: 'Login' })).toBeInTheDocument()
    expect(sidebar.getByRole('link', { name: 'Register' })).toBeInTheDocument()
    expect(sidebar.queryByRole('link', { name: 'Products' })).not.toBeInTheDocument()
    expect(sidebar.queryByRole('link', { name: 'My orders' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Logout' })).not.toBeInTheDocument()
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
    const sidebar = within(await screen.findByRole('navigation', { name: 'Sidebar navigation' }))
    expect(sidebar.getByRole('link', { name: 'My Cart (2)' })).toBeInTheDocument()
  })

  it('shows the account menu with profile details and logs out from it', async () => {
    vi.mocked(authApi.logoutUser).mockResolvedValue(undefined)
    renderApp(<App />, { auth: { user: admin, status: 'authenticated' } })
    await screen.findByText('Wireless Headphones')

    expect(screen.queryByText('Administrator')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))

    const menu = within(await screen.findByRole('menu'))
    expect(menu.getByText('Administrator')).toBeInTheDocument()
    expect(menu.getByText('admin@ecommerce.local')).toBeInTheDocument()
    expect(menu.getByText('Admin')).toBeInTheDocument()
    expect(menu.queryByRole('menuitem', { name: 'My orders' })).not.toBeInTheDocument()
    expect(menu.getByRole('menuitem', { name: 'Orders' })).toHaveAttribute('href', '/admin/orders')

    fireEvent.click(menu.getByRole('menuitem', { name: 'Logout' }))

    await waitFor(() => expect(authApi.logoutUser).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Account menu' })).not.toBeInTheDocument()
  })

  it('shows the customer account menu with My orders and Logout', async () => {
    vi.mocked(authApi.logoutUser).mockResolvedValue(undefined)
    renderApp(<App />, { auth: { user: customer, status: 'authenticated' } })
    await screen.findByText('Wireless Headphones')

    expect(screen.queryByRole('link', { name: 'My orders' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    const menu = within(await screen.findByRole('menu'))
    expect(menu.getByText('Jane Doe')).toBeInTheDocument()
    expect(menu.getByText('jane@example.com')).toBeInTheDocument()
    expect(menu.getByText('Customer')).toBeInTheDocument()
    expect(menu.getByRole('menuitem', { name: 'My orders' })).toHaveAttribute('href', '/orders')
    expect(menu.getByRole('menuitem', { name: 'Logout' })).toBeInTheDocument()
  })

  it('shows the admin sidebar links, active route and bottom logout button', async () => {
    vi.mocked(authApi.logoutUser).mockResolvedValue(undefined)
    window.history.pushState({}, '', '/admin/products')
    renderApp(<App />, { auth: { user: admin, status: 'authenticated' } })

    expect(await screen.findByRole('heading', { name: 'Products' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Search')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'My orders' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    expect(await screen.findByText('Hello, Administrator')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close navigation menu' })).toBeInTheDocument()
    const sidebar = within(await screen.findByRole('navigation', { name: 'Sidebar navigation' }))
    const productsLink = sidebar.getByRole('link', { name: 'Products' })
    expect(productsLink).toHaveAttribute('href', '/admin/products')
    expect(productsLink).toHaveClass('Mui-selected')
    expect(sidebar.getByRole('link', { name: 'Orders' })).toHaveAttribute('href', '/admin/orders')
    expect(sidebar.getByRole('link', { name: 'Users' })).toHaveAttribute('href', '/admin/users')
    expect(sidebar.getByRole('link', { name: 'Catalog' })).toHaveAttribute('href', '/')
    expect(sidebar.getByRole('link', { name: 'My Cart' })).toHaveAttribute('href', '/cart')
    expect(sidebar.queryByRole('link', { name: 'My orders' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }))

    await waitFor(() => expect(authApi.logoutUser).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })

  it('shows the customer sidebar links, active route and logs out from the sidebar', async () => {
    vi.mocked(authApi.logoutUser).mockResolvedValue(undefined)
    renderApp(<App />, { auth: { user: customer, status: 'authenticated' } })
    await screen.findByText('Wireless Headphones')

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    expect(await screen.findByText('Hello, Jane Doe')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close navigation menu' })).toBeInTheDocument()
    const sidebar = within(await screen.findByRole('navigation', { name: 'Sidebar navigation' }))
    expect(sidebar.getByRole('link', { name: 'Catalog' })).toHaveClass('Mui-selected')
    expect(sidebar.getByRole('link', { name: 'My orders' })).toHaveAttribute('href', '/orders')
    expect(sidebar.getByRole('link', { name: 'My Cart' })).toHaveAttribute('href', '/cart')
    expect(sidebar.queryByRole('link', { name: 'Products' })).not.toBeInTheDocument()
    expect(sidebar.queryByRole('link', { name: 'Orders' })).not.toBeInTheDocument()
    expect(sidebar.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }))
    await waitFor(() => expect(authApi.logoutUser).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })
})
