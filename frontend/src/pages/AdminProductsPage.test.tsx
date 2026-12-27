import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as catalogApi from '../api/catalog'
import {
  activeCustomer,
  adminUser,
  electronics,
  headphones,
  headphonesDetail,
  inactiveProduct,
  inactiveProductDetail,
  makePage,
} from '../test/fixtures'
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
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deactivateProduct: vi.fn(),
  activateProduct: vi.fn(),
}))

const fetchCategoriesMock = vi.mocked(catalogApi.fetchCategories)
const fetchProductsMock = vi.mocked(catalogApi.fetchProducts)
const fetchProductMock = vi.mocked(catalogApi.fetchProduct)
const createProductMock = vi.mocked(catalogApi.createProduct)
const updateProductMock = vi.mocked(catalogApi.updateProduct)
const deactivateProductMock = vi.mocked(catalogApi.deactivateProduct)
const activateProductMock = vi.mocked(catalogApi.activateProduct)

const adminState = { auth: { user: adminUser, status: 'authenticated' as const } }
const customerState = { auth: { user: activeCustomer, status: 'authenticated' as const } }

async function selectOption(label: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }))
  fireEvent.click(await screen.findByRole('option', { name: option }))
}

describe('AdminProductsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/admin/products')
    fetchCategoriesMock.mockResolvedValue([electronics])
    fetchProductsMock.mockResolvedValue(makePage([headphones, inactiveProduct]))
  })

  it('redirects guests to the login page', async () => {
    renderApp(<App />, { auth: { user: null, status: 'guest' } })

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
    expect(fetchProductsMock).not.toHaveBeenCalled()
  })

  it('shows a loading state while the session is being checked', () => {
    renderApp(<App />, { auth: { user: null, status: 'checking' } })

    expect(screen.getByLabelText('Checking session')).toBeInTheDocument()
    expect(fetchProductsMock).not.toHaveBeenCalled()
  })

  it('blocks authenticated customers from the admin area', async () => {
    renderApp(<App />, customerState)

    expect(await screen.findByRole('heading', { name: 'Not authorized' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to catalog' })).toHaveAttribute('href', '/')
    expect(fetchProductsMock).not.toHaveBeenCalled()
  })

  it('lists products including inactive ones with status actions', async () => {
    renderApp(<App />, adminState)

    expect(await screen.findByText('Wireless Headphones')).toBeInTheDocument()
    expect(screen.getByText('Glass Storage Jars')).toBeInTheDocument()
    expect(screen.getAllByText('Active').length).toBeGreaterThan(0)
    expect(screen.getByText('Inactive')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New product' })).toBeInTheDocument()
    expect(fetchProductsMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'all', page: 0, size: 10 }),
    )
  })

  it('filters by status and search using the URL', async () => {
    renderApp(<App />, adminState)
    await screen.findByText('Wireless Headphones')

    await selectOption('Status', 'Inactive')
    await waitFor(() =>
      expect(fetchProductsMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'inactive', page: 0 }),
      ),
    )
    expect(window.location.search).toBe('?status=inactive')

    fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'glass' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    await waitFor(() =>
      expect(fetchProductsMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'inactive', name: 'glass', page: 0 }),
      ),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    await waitFor(() =>
      expect(fetchProductsMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'all', name: undefined, page: 0 }),
      ),
    )
  })

  it('paginates through products', async () => {
    fetchProductsMock.mockResolvedValue(
      makePage([headphones], { totalElements: 11, totalPages: 2 }),
    )
    renderApp(<App />, adminState)
    await screen.findByText('Wireless Headphones')

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }))

    await waitFor(() => expect(window.location.search).toBe('?page=1'))
    await waitFor(() =>
      expect(fetchProductsMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'all', page: 1 }),
      ),
    )
  })

  it('shows a notification and redirects to the catalog when loading fails', async () => {
    fetchProductsMock.mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 500, data: { detail: 'Database is unavailable' } },
    })
    renderApp(<App />, adminState)

    expect(await screen.findByText('Database is unavailable')).toBeInTheDocument()
    await waitFor(() => expect(window.location.pathname).toBe('/'))
    expect(await screen.findByRole('heading', { name: 'Catalog' })).toBeInTheDocument()
    expect(await screen.findByText('Wireless Headphones')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    expect(fetchProductsMock).toHaveBeenCalledTimes(2)
  })

  it('shows an empty state when no products match', async () => {
    fetchProductsMock.mockResolvedValue(makePage([]))
    renderApp(<App />, adminState)

    expect(await screen.findByRole('heading', { name: 'No products found' })).toBeInTheDocument()
  })

  it('validates and creates a product', async () => {
    createProductMock.mockResolvedValue(headphonesDetail)
    renderApp(<App />, adminState)
    await screen.findByText('Wireless Headphones')

    fireEvent.click(screen.getByRole('button', { name: 'New product' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create product' }))

    expect(await within(dialog).findByText('Name is required.')).toBeInTheDocument()
    expect(within(dialog).getByText('Price must be greater than 0.')).toBeInTheDocument()
    expect(createProductMock).not.toHaveBeenCalled()

    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: '  New Product ' } })
    fireEvent.change(within(dialog).getByLabelText('Description'), {
      target: { value: 'A useful product' },
    })
    fireEvent.change(within(dialog).getByLabelText('Price'), { target: { value: '99.99' } })
    fireEvent.change(within(dialog).getByLabelText('Stock'), { target: { value: '5' } })
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Category' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Electronics' }))

    fireEvent.click(within(dialog).getByRole('button', { name: 'Create product' }))

    await waitFor(() =>
      expect(createProductMock).toHaveBeenCalledWith({
        name: 'New Product',
        description: 'A useful product',
        price: 99.99,
        stock: 5,
        imageUrl: null,
        categoryId: 1,
      }),
    )
    expect(await screen.findByText('Product created')).toBeInTheDocument()
    expect(fetchProductsMock).toHaveBeenCalledTimes(2)
  })

  it('loads and updates an existing product', async () => {
    fetchProductMock.mockResolvedValue(headphonesDetail)
    updateProductMock.mockResolvedValue({ ...headphonesDetail, name: 'Updated Headphones' })
    renderApp(<App />, adminState)
    await screen.findByText('Wireless Headphones')

    const row = screen.getByText('Wireless Headphones').closest('tr') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: 'Edit' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Wireless Headphones')
    fireEvent.change(within(dialog).getByLabelText('Name'), {
      target: { value: 'Updated Headphones' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(updateProductMock).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ name: 'Updated Headphones', categoryId: 1 }),
      ),
    )
    expect(await screen.findByText('Product updated')).toBeInTheDocument()
  })

  it('deactivates and activates products after confirmation', async () => {
    deactivateProductMock.mockResolvedValue(undefined)
    activateProductMock.mockResolvedValue({ ...inactiveProductDetail, active: true })
    renderApp(<App />, adminState)
    await screen.findByText('Wireless Headphones')

    const activeRow = screen.getByText('Wireless Headphones').closest('tr') as HTMLElement
    fireEvent.click(within(activeRow).getByRole('button', { name: 'Deactivate' }))
    const deactivateDialog = await screen.findByRole('dialog')
    expect(within(deactivateDialog).getByText('Deactivate product?')).toBeInTheDocument()
    fireEvent.click(within(deactivateDialog).getByRole('button', { name: 'Deactivate' }))

    await waitFor(() => expect(deactivateProductMock).toHaveBeenCalledWith(1))
    expect(await screen.findByText('Product deactivated')).toBeInTheDocument()

    await waitFor(() => expect(fetchProductsMock).toHaveBeenCalledTimes(2))
    const inactiveRow = (await screen.findByText('Glass Storage Jars')).closest('tr') as HTMLElement
    fireEvent.click(within(inactiveRow).getByText('Activate'))
    const activateDialog = await screen.findByRole('dialog')
    expect(within(activateDialog).getByText('Activate product?')).toBeInTheDocument()
    fireEvent.click(within(activateDialog).getByRole('button', { name: 'Activate' }))

    await waitFor(() => expect(activateProductMock).toHaveBeenCalledWith(12))
    expect(await screen.findByText('Product activated')).toBeInTheDocument()
  })
})
