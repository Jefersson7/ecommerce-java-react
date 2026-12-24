import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as catalogApi from '../api/catalog'
import { headphonesDetail } from '../test/fixtures'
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

  it('shows an error and retries on unexpected failures', async () => {
    fetchProductMock
      .mockRejectedValueOnce({ isAxiosError: true, code: 'ERR_NETWORK' })
      .mockResolvedValueOnce({ ...headphonesDetail, id: 7 })

    renderApp(<App />)

    expect(await screen.findByText(/Unable to reach the server/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Wireless Headphones' })).toBeInTheDocument()
    expect(fetchProductMock).toHaveBeenCalledTimes(2)
  })
})
