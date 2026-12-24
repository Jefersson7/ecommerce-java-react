import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as catalogApi from '../api/catalog'
import { electronics, headphones, keyboard, makePage } from '../test/fixtures'
import { renderApp } from '../test/utils'

vi.mock('../api/catalog', () => ({
  fetchCategories: vi.fn(),
  fetchProducts: vi.fn(),
  fetchProduct: vi.fn(),
}))

const fetchProductsMock = vi.mocked(catalogApi.fetchProducts)

describe('CatalogPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/')
    vi.mocked(catalogApi.fetchCategories).mockResolvedValue([electronics])
  })

  it('renders products with price and stock information', async () => {
    fetchProductsMock.mockResolvedValue(makePage([headphones, keyboard]))

    renderApp(<App />)

    expect(await screen.findByText('Wireless Headphones')).toBeInTheDocument()
    expect(screen.getByText('Mechanical Keyboard')).toBeInTheDocument()
    expect(screen.getByText('$129.99')).toBeInTheDocument()
    expect(screen.getByText('Out of stock')).toBeInTheDocument()
    expect(screen.getByText('Showing 1–2 of 2 products')).toBeInTheDocument()
    expect(fetchProductsMock).toHaveBeenCalledWith(
      expect.objectContaining({ page: 0, size: 12, sort: 'name,asc' }),
    )
  })

  it('shows the empty state and clears filters', async () => {
    window.history.pushState({}, '', '/?name=zzz')
    fetchProductsMock.mockResolvedValue(makePage([]))

    renderApp(<App />)

    expect(await screen.findByText('No products found')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0])

    await waitFor(() => expect(window.location.search).toBe(''))
    await waitFor(() =>
      expect(fetchProductsMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 0, sort: 'name,asc' }),
      ),
    )
    expect(fetchProductsMock.mock.lastCall?.[0]?.name).toBeUndefined()
  })

  it('shows an error message and retries the request', async () => {
    fetchProductsMock
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: { status: 500, data: { detail: 'Database is unavailable' } },
      })
      .mockResolvedValueOnce(makePage([headphones]))

    renderApp(<App />)

    expect(await screen.findByText('Database is unavailable')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Wireless Headphones')).toBeInTheDocument()
    expect(fetchProductsMock).toHaveBeenCalledTimes(2)
  })

  it('sends filters and pagination from the URL to the API', async () => {
    window.history.pushState(
      {},
      '',
      '/?category=electronics&minPrice=50&maxPrice=200&sort=price,asc&page=1',
    )
    fetchProductsMock.mockResolvedValue(
      makePage([keyboard], { page: 1, totalElements: 13, totalPages: 2 }),
    )

    renderApp(<App />)

    expect(await screen.findByText('Mechanical Keyboard')).toBeInTheDocument()
    expect(fetchProductsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        categories: ['electronics'],
        minPrice: 50,
        maxPrice: 200,
        page: 1,
        sort: 'price,asc',
        size: 12,
      }),
    )
    expect(screen.getByText('Showing 13–13 of 13 products')).toBeInTheDocument()
  })

  it('filters by multiple categories with checkboxes', async () => {
    vi.mocked(catalogApi.fetchCategories).mockResolvedValue([
      electronics,
      { id: 2, name: 'Fashion', slug: 'fashion' },
    ])
    fetchProductsMock.mockResolvedValue(makePage([headphones]))
    renderApp(<App />)
    await screen.findByText('Wireless Headphones')

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Electronics' }))
    await waitFor(() => expect(window.location.search).toBe('?category=electronics'))

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Fashion' }))
    await waitFor(() =>
      expect(window.location.search).toBe('?category=electronics&category=fashion'),
    )
    await waitFor(() =>
      expect(fetchProductsMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ categories: ['electronics', 'fashion'], page: 0 }),
      ),
    )

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Electronics' }))
    await waitFor(() => expect(window.location.search).toBe('?category=fashion'))
  })

  it('shows a price range slider with minimum and maximum thumbs', async () => {
    fetchProductsMock.mockResolvedValue(makePage([headphones]))
    renderApp(<App />)
    await screen.findByText('Wireless Headphones')

    expect(screen.getByRole('slider', { name: 'Minimum price' })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Maximum price' })).toBeInTheDocument()
  })

  it('updates the URL and reloads after typing in the search field', async () => {
    fetchProductsMock.mockResolvedValue(makePage([headphones]))

    renderApp(<App />)
    await screen.findByText('Wireless Headphones')

    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'head' } })

    await waitFor(() => expect(window.location.search).toContain('name=head'), { timeout: 2000 })
    await waitFor(
      () =>
        expect(fetchProductsMock).toHaveBeenLastCalledWith(
          expect.objectContaining({ name: 'head', page: 0 }),
        ),
      { timeout: 2000 },
    )
  })

  it('shows the selected price range above the slider', async () => {
    window.history.pushState({}, '', '/?minPrice=50&maxPrice=150')
    fetchProductsMock.mockResolvedValue(makePage([headphones]))

    renderApp(<App />)
    await screen.findByText('Wireless Headphones')

    expect(screen.getByText('$50 – $150')).toBeInTheDocument()
    expect(screen.queryByLabelText('Min price')).not.toBeInTheDocument()
    expect(fetchProductsMock).toHaveBeenCalledWith(
      expect.objectContaining({ minPrice: 50, maxPrice: 150 }),
    )
  })

  it('navigates to the next page', async () => {
    fetchProductsMock
      .mockResolvedValueOnce(makePage([headphones], { totalElements: 13, totalPages: 2 }))
      .mockResolvedValueOnce(makePage([keyboard], { page: 1, totalElements: 13, totalPages: 2 }))

    renderApp(<App />)
    await screen.findByText('Wireless Headphones')

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }))

    await waitFor(() => expect(window.location.search).toBe('?page=1'))
    expect(await screen.findByText('Mechanical Keyboard')).toBeInTheDocument()
    expect(fetchProductsMock).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }))
  })

  it('uses the page size from the URL', async () => {
    window.history.pushState({}, '', '/?size=24')
    fetchProductsMock.mockResolvedValue(makePage([headphones], { size: 24 }))

    renderApp(<App />)

    expect(await screen.findByText('Wireless Headphones')).toBeInTheDocument()
    expect(fetchProductsMock).toHaveBeenCalledWith(
      expect.objectContaining({ page: 0, size: 24, sort: 'name,asc' }),
    )
  })

  it('changes the number of items per page and resets the page', async () => {
    window.history.pushState({}, '', '/?page=1')
    fetchProductsMock
      .mockResolvedValueOnce(makePage([keyboard], { page: 1, size: 12, totalElements: 13, totalPages: 2 }))
      .mockResolvedValueOnce(makePage([headphones, keyboard], { page: 0, size: 24, totalElements: 13, totalPages: 1 }))

    renderApp(<App />)
    await screen.findByText('Mechanical Keyboard')

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Items per page' }))
    fireEvent.click(await screen.findByRole('option', { name: '24' }))

    await waitFor(() => expect(window.location.search).toBe('?size=24'))
    await waitFor(() =>
      expect(fetchProductsMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 0, size: 24 }),
      ),
    )
    expect(await screen.findByText('Wireless Headphones')).toBeInTheDocument()
  })

  it('adds in-stock products to the cart from the product card', async () => {
    fetchProductsMock.mockResolvedValue(makePage([headphones, keyboard]))
    const { store } = renderApp(<App />)
    await screen.findByText('Wireless Headphones')

    const addButtons = screen.getAllByRole('button', { name: 'Add to cart' })
    expect(addButtons[1]).toBeDisabled()
    fireEvent.click(addButtons[0])

    expect(store.getState().cart.items).toEqual([
      expect.objectContaining({ productId: 1, name: 'Wireless Headphones', quantity: 1 }),
    ])
    expect(window.location.pathname).toBe('/')
  })
})
