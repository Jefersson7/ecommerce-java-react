import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as catalogApi from '../api/catalog'
import { headphonesDetail, makePage } from '../test/fixtures'
import { renderApp } from '../test/utils'

vi.mock('../api/catalog', () => ({
  fetchCategories: vi.fn(),
  fetchProducts: vi.fn(),
  fetchProduct: vi.fn(),
}))

const fetchProductMock = vi.mocked(catalogApi.fetchProduct)

describe('ProductDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/products/7')
    vi.mocked(catalogApi.fetchCategories).mockResolvedValue([])
    vi.mocked(catalogApi.fetchProducts).mockResolvedValue(makePage([]))
  })

  it('renders the product detail', async () => {
    fetchProductMock.mockResolvedValue({ ...headphonesDetail, id: 7 })

    renderApp(<App />)

    expect(await screen.findByRole('heading', { name: 'Wireless Headphones' })).toBeInTheDocument()
    expect(
      screen.getByText('Over-ear wireless headphones with active noise cancellation.'),
    ).toBeInTheDocument()
    expect(screen.getByText('$129.99')).toBeInTheDocument()
    expect(screen.getByText('In stock · 24 available')).toBeInTheDocument()
    expect(screen.getByText('Electronics')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to catalog' })).toHaveAttribute('href', '/')
  })

  it('shows a not found state when the product does not exist', async () => {
    fetchProductMock.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 404,
        data: { detail: 'Product 7 was not found', code: 'PRODUCT_NOT_FOUND' },
      },
    })

    renderApp(<App />)

    expect(await screen.findByRole('heading', { name: 'Product not found' })).toBeInTheDocument()
    expect(
      screen.getByText('The product you are looking for does not exist or is no longer available.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to catalog' })).toHaveAttribute('href', '/')
  })

  it('shows a floating notification and redirects to the catalog on load failure', async () => {
    fetchProductMock.mockRejectedValueOnce({ isAxiosError: true, code: 'ERR_NETWORK' })

    renderApp(<App />)

    expect(await screen.findByText(/Unable to reach the server/)).toBeInTheDocument()
    await waitFor(() => expect(window.location.pathname).toBe('/'))
    expect(await screen.findByRole('heading', { name: 'Catalog' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    expect(fetchProductMock).toHaveBeenCalledTimes(1)
  })

  it('adds the product to the cart with the selected quantity', async () => {
    fetchProductMock.mockResolvedValue({ ...headphonesDetail, id: 7 })
    const { store } = renderApp(<App />)
    await screen.findByRole('heading', { name: 'Wireless Headphones' })

    const quantity = screen.getByText('1')
    expect(quantity).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }))
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))

    expect(store.getState().cart.items).toEqual([
      expect.objectContaining({ productId: 7, name: 'Wireless Headphones', quantity: 3 }),
    ])
    expect(store.getState().notifications).toMatchObject({
      message: 'Added to cart',
      severity: 'success',
      action: { label: 'View cart', to: '/cart' },
    })
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Added to cart')
    const viewCart = screen.getByRole('link', { name: 'View cart' })
    expect(viewCart).toHaveAttribute('href', '/cart')

    fireEvent.click(viewCart)
    await waitFor(() => expect(window.location.pathname).toBe('/cart'))
    expect(store.getState().notifications.message).toBeNull()
  })

  it('does not allow adding an out-of-stock product', async () => {
    fetchProductMock.mockResolvedValue({ ...headphonesDetail, id: 7, stock: 0 })
    const { store } = renderApp(<App />)
    await screen.findByRole('heading', { name: 'Wireless Headphones' })

    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Increase quantity' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Decrease quantity' })).toBeDisabled()
    expect(store.getState().cart.items).toEqual([])
  })
})
