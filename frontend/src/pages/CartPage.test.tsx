import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { headphones } from '../test/fixtures'
import { renderApp } from '../test/utils'
import type { CartItem } from '../features/cart/cartSlice'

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

const headphonesItem: CartItem = {
  productId: headphones.id,
  name: headphones.name,
  price: headphones.price,
  imageUrl: headphones.imageUrl,
  stock: headphones.stock,
  quantity: 1,
}

const toteBag: CartItem = {
  productId: 7,
  name: 'Canvas Tote Bag',
  price: 32,
  imageUrl: null,
  stock: 5,
  quantity: 1,
}

function cartState(items: CartItem[]) {
  return {
    auth: { user: null, status: 'guest' as const },
    cart: { items },
  }
}

describe('CartPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/cart')
  })

  it('shows the empty state with a link back to the catalog', () => {
    renderApp(<App />, cartState([]))

    expect(screen.getByRole('heading', { name: 'Your cart is empty' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to catalog/i })).toHaveAttribute('href', '/')
  })

  it('renders items, quantities and totals', () => {
    renderApp(<App />, cartState([{ ...headphonesItem, quantity: 2 }, toteBag]))

    expect(screen.getByRole('heading', { name: 'Shopping cart' })).toBeInTheDocument()
    expect(screen.getByText('3 items in your cart')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Wireless Headphones' })[0]).toHaveAttribute(
      'href',
      '/products/1',
    )
    expect(screen.getByText('$259.98')).toBeInTheDocument()
    expect(screen.getAllByText('$291.98')).toHaveLength(2)
  })

  it('increases and decreases item quantities', () => {
    const { store } = renderApp(<App />, cartState([{ ...headphonesItem, quantity: 2 }, toteBag]))

    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity of Wireless Headphones' }))
    expect(store.getState().cart.items.find((item) => item.productId === 1)?.quantity).toBe(3)
    expect(screen.getAllByText('$421.97')).toHaveLength(2)
    expect(store.getState().cart.items.reduce((total, item) => total + item.quantity, 0)).toBe(4)

    fireEvent.click(screen.getByRole('button', { name: 'Decrease quantity of Wireless Headphones' }))
    expect(store.getState().cart.items.find((item) => item.productId === 1)?.quantity).toBe(2)
  })

  it('disables quantity controls at their limits', () => {
    renderApp(<App />, cartState([headphonesItem, { ...toteBag, quantity: 5 }]))

    expect(screen.getByRole('button', { name: 'Decrease quantity of Wireless Headphones' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Increase quantity of Canvas Tote Bag' })).toBeDisabled()
    expect(screen.getByText('Max available (5)')).toBeInTheDocument()
  })

  it('removes an item and shows the empty state when nothing is left', () => {
    renderApp(<App />, cartState([toteBag]))

    fireEvent.click(screen.getByRole('button', { name: 'Remove Canvas Tote Bag from cart' }))

    expect(screen.getByRole('heading', { name: 'Your cart is empty' })).toBeInTheDocument()
  })
})
