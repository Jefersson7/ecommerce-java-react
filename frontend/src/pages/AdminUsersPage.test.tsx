import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as catalogApi from '../api/catalog'
import * as usersApi from '../api/users'
import {
  activeCustomer,
  adminUser,
  inactiveCustomer,
  makePage,
  makeUsersPage,
} from '../test/fixtures'
import { renderApp } from '../test/utils'

vi.mock('../api/catalog', () => ({
  fetchCategories: vi.fn(),
  fetchProducts: vi.fn(),
  fetchProduct: vi.fn(),
}))

vi.mock('../api/auth', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  fetchCurrentUser: vi.fn(),
  logoutUser: vi.fn(),
}))

vi.mock('../api/users', () => ({
  fetchUsers: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  deactivateUser: vi.fn(),
  activateUser: vi.fn(),
}))

const fetchUsersMock = vi.mocked(usersApi.fetchUsers)
const createUserMock = vi.mocked(usersApi.createUser)
const updateUserMock = vi.mocked(usersApi.updateUser)
const deactivateUserMock = vi.mocked(usersApi.deactivateUser)
const activateUserMock = vi.mocked(usersApi.activateUser)

const adminState = { auth: { user: adminUser, status: 'authenticated' as const } }

async function selectOption(label: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }))
  fireEvent.click(await screen.findByRole('option', { name: option }))
}

describe('AdminUsersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/admin/users')
    fetchUsersMock.mockResolvedValue(
      makeUsersPage([adminUser, activeCustomer, inactiveCustomer]),
    )
    vi.mocked(catalogApi.fetchCategories).mockResolvedValue([])
    vi.mocked(catalogApi.fetchProducts).mockResolvedValue(makePage([]))
  })

  it('shows a loading skeleton while users load', () => {
    fetchUsersMock.mockReturnValue(new Promise(() => {}))
    renderApp(<App />, adminState)

    expect(screen.getByLabelText('Loading users')).toBeInTheDocument()
  })

  it('lists users and prevents deactivating self or inactive accounts', async () => {
    renderApp(<App />, adminState)

    const table = await screen.findByRole('table', { name: 'Users' })
    expect(within(table).getByText('Administrator')).toBeInTheDocument()
    expect(screen.getByText('Jane Doe')).toBeInTheDocument()
    expect(screen.getByText('Inactive Person')).toBeInTheDocument()
    expect(screen.getByText('Admin')).toBeInTheDocument()
    expect(screen.getAllByText('Customer')).toHaveLength(2)
    expect(screen.getByText('Inactive')).toBeInTheDocument()
    expect(screen.getByText('3 users')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New user' })).toBeInTheDocument()
    expect(fetchUsersMock).toHaveBeenCalledWith({
      search: undefined,
      role: undefined,
      active: undefined,
      page: 0,
      size: 10,
    })

    const adminRow = within(table).getByText('Administrator').closest('tr') as HTMLElement
    expect(within(adminRow).getByRole('button', { name: 'Deactivate' })).toBeDisabled()
    expect(within(adminRow).getByRole('button', { name: 'Edit' })).toBeDisabled()

    const inactiveRow = screen.getByText('Inactive Person').closest('tr') as HTMLElement
    expect(within(inactiveRow).queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument()
    expect(within(inactiveRow).getByRole('button', { name: 'Activate' })).toBeEnabled()

    const customerRow = screen.getByText('Jane Doe').closest('tr') as HTMLElement
    expect(within(customerRow).getByRole('button', { name: 'Deactivate' })).toBeEnabled()
  })

  it('filters by search, role and account status', async () => {
    renderApp(<App />, adminState)
    await screen.findByRole('table', { name: 'Users' })

    fireEvent.change(screen.getByLabelText('Search users'), { target: { value: ' jane ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    await waitFor(() =>
      expect(fetchUsersMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'jane', page: 0 }),
      ),
    )

    await selectOption('Role', 'Customer')
    await waitFor(() =>
      expect(fetchUsersMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'jane', role: 'CUSTOMER', page: 0 }),
      ),
    )

    await selectOption('Account status', 'Inactive')
    await waitFor(() =>
      expect(fetchUsersMock).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: 'jane',
          role: 'CUSTOMER',
          active: false,
          page: 0,
        }),
      ),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    await waitFor(() =>
      expect(fetchUsersMock).toHaveBeenLastCalledWith({
        search: undefined,
        role: undefined,
        active: undefined,
        page: 0,
        size: 10,
      }),
    )
  })

  it('deactivates a customer after confirmation and refreshes the list', async () => {
    deactivateUserMock.mockResolvedValue({ ...activeCustomer, active: false })
    renderApp(<App />, adminState)
    await screen.findByText('Jane Doe')

    const row = screen.getByText('Jane Doe').closest('tr') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: 'Deactivate' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Deactivate user?')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Deactivate' }))

    await waitFor(() => expect(deactivateUserMock).toHaveBeenCalledWith(1))
    expect(await screen.findByText('User deactivated')).toBeInTheDocument()
    await waitFor(() => expect(fetchUsersMock).toHaveBeenCalledTimes(2))
  })

  it('validates and creates a user with the selected role', async () => {
    createUserMock.mockResolvedValue({
      id: 5,
      name: 'New Admin',
      email: 'new.admin@example.com',
      role: 'ADMIN',
      active: true,
      createdAt: '2026-01-04T10:00:00Z',
    })
    renderApp(<App />, adminState)
    await screen.findByRole('table', { name: 'Users' })

    fireEvent.click(screen.getByRole('button', { name: 'New user' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create user' }))

    expect(await within(dialog).findByText('Name is required.')).toBeInTheDocument()
    expect(within(dialog).getByText('Email is required.')).toBeInTheDocument()
    expect(within(dialog).getByText('Password is required.')).toBeInTheDocument()
    expect(createUserMock).not.toHaveBeenCalled()

    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: ' New Admin ' } })
    fireEvent.change(within(dialog).getByLabelText('Email'), {
      target: { value: ' new.admin@example.com ' },
    })
    fireEvent.change(within(dialog).getByLabelText('Password'), {
      target: { value: 'Password123!' },
    })
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Role' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Admin' }))

    fireEvent.click(within(dialog).getByRole('button', { name: 'Create user' }))

    await waitFor(() =>
      expect(createUserMock).toHaveBeenCalledWith({
        name: 'New Admin',
        email: 'new.admin@example.com',
        password: 'Password123!',
        role: 'ADMIN',
      }),
    )
    expect(await screen.findByText('User created')).toBeInTheDocument()
    await waitFor(() => expect(fetchUsersMock).toHaveBeenCalledTimes(2))
  })

  it('edits a user without a password field', async () => {
    updateUserMock.mockResolvedValue({
      ...activeCustomer,
      name: 'Jane Updated',
      email: 'jane.updated@example.com',
      role: 'ADMIN',
    })
    renderApp(<App />, adminState)
    await screen.findByRole('table', { name: 'Users' })

    const row = screen.getByText('Jane Doe').closest('tr') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Edit user')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Jane Doe')
    expect(within(dialog).getByLabelText('Email')).toHaveValue('jane@example.com')
    expect(within(dialog).queryByLabelText('Password')).not.toBeInTheDocument()

    fireEvent.change(within(dialog).getByLabelText('Name'), {
      target: { value: 'Jane Updated' },
    })
    fireEvent.change(within(dialog).getByLabelText('Email'), {
      target: { value: 'jane.updated@example.com' },
    })
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Role' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Admin' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(updateUserMock).toHaveBeenCalledWith(1, {
        name: 'Jane Updated',
        email: 'jane.updated@example.com',
        role: 'ADMIN',
      }),
    )
    expect(await screen.findByText('User updated')).toBeInTheDocument()
    await waitFor(() => expect(fetchUsersMock).toHaveBeenCalledTimes(2))
  })

  it('shows the server error when editing a user fails', async () => {
    updateUserMock.mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { detail: 'An account with this email already exists' } },
    })
    renderApp(<App />, adminState)
    await screen.findByRole('table', { name: 'Users' })

    const row = screen.getByText('Jane Doe').closest('tr') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Email'), {
      target: { value: 'duplicate@example.com' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('An account with this email already exists')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()
  })

  it('shows the server error when creating a user fails', async () => {
    createUserMock.mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { detail: 'An account with this email already exists' } },
    })
    renderApp(<App />, adminState)
    await screen.findByRole('table', { name: 'Users' })

    fireEvent.click(screen.getByRole('button', { name: 'New user' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Jane Doe' } })
    fireEvent.change(within(dialog).getByLabelText('Email'), {
      target: { value: 'jane@example.com' },
    })
    fireEvent.change(within(dialog).getByLabelText('Password'), {
      target: { value: 'Password123!' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create user' }))

    expect(await screen.findByText('An account with this email already exists')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create user' })).toBeEnabled()
  })

  it('reactivates an inactive user after confirmation', async () => {
    activateUserMock.mockResolvedValue({ ...inactiveCustomer, active: true })
    renderApp(<App />, adminState)
    await screen.findByRole('table', { name: 'Users' })

    const row = screen.getByText('Inactive Person').closest('tr') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: 'Activate' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Activate user?')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Activate' }))

    await waitFor(() => expect(activateUserMock).toHaveBeenCalledWith(3))
    expect(await screen.findByText('User activated')).toBeInTheDocument()
    await waitFor(() => expect(fetchUsersMock).toHaveBeenCalledTimes(2))
  })

  it('shows the server error when deactivation fails', async () => {
    deactivateUserMock.mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { detail: 'You cannot deactivate your own account' } },
    })
    renderApp(<App />, adminState)
    await screen.findByText('Jane Doe')

    const row = screen.getByText('Jane Doe').closest('tr') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: 'Deactivate' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Deactivate' }))

    expect(
      await screen.findByText('You cannot deactivate your own account'),
    ).toBeInTheDocument()
  })

  it('shows a notification and redirects to the catalog when loading fails', async () => {
    fetchUsersMock.mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 500, data: { detail: 'Users unavailable' } },
    })
    renderApp(<App />, adminState)

    expect(await screen.findByText('Users unavailable')).toBeInTheDocument()
    await waitFor(() => expect(window.location.pathname).toBe('/'))
    expect(await screen.findByRole('heading', { name: 'Catalog' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    expect(fetchUsersMock).toHaveBeenCalledTimes(1)
  })

  it('paginates through users', async () => {
    fetchUsersMock.mockResolvedValue(
      makeUsersPage([activeCustomer], { totalElements: 11, totalPages: 2 }),
    )
    renderApp(<App />, adminState)
    await screen.findByText('Jane Doe')

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }))

    await waitFor(() =>
      expect(fetchUsersMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, size: 10 }),
      ),
    )
  })
})
