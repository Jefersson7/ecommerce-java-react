import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as authApi from '../api/auth'
import * as catalogApi from '../api/catalog'
import { electronics, makePage } from '../test/fixtures'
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

const registerMock = vi.mocked(authApi.registerUser)
const loginMock = vi.mocked(authApi.loginUser)

const guestState = { auth: { user: null, status: 'guest' as const } }

const validForm = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  password: 'Password123!',
  confirmPassword: 'Password123!',
}

function fillForm(values: typeof validForm) {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: values.name } })
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: values.email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: values.password } })
  fireEvent.change(screen.getByLabelText('Confirm password'), {
    target: { value: values.confirmPassword },
  })
}

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/register')
    vi.mocked(catalogApi.fetchCategories).mockResolvedValue([electronics])
    vi.mocked(catalogApi.fetchProducts).mockResolvedValue(makePage([]))
  })

  it('renders the registration form', () => {
    renderApp(<App />, guestState)

    expect(screen.getByRole('heading', { name: 'Create account' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByLabelText('Confirm password')).toBeInTheDocument()
  })

  it('validates required fields', async () => {
    renderApp(<App />, guestState)

    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Name must be at least 2 characters.')).toBeInTheDocument()
    expect(screen.getByText('Email is required.')).toBeInTheDocument()
    expect(screen.getByText('Password is required.')).toBeInTheDocument()
    expect(screen.getByText('Please confirm your password.')).toBeInTheDocument()
    expect(registerMock).not.toHaveBeenCalled()
  })

  it('validates password length and confirmation match', async () => {
    renderApp(<App />, guestState)

    fillForm({
      ...validForm,
      email: 'invalid-email',
      password: 'short',
      confirmPassword: 'different',
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument()
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument()
    expect(registerMock).not.toHaveBeenCalled()
  })

  it('shows the server error when the email is already registered', async () => {
    registerMock.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { detail: 'An account with this email already exists' },
      },
    })
    renderApp(<App />, guestState)

    fillForm(validForm)
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(
      await screen.findByText('An account with this email already exists'),
    ).toBeInTheDocument()
    expect(loginMock).not.toHaveBeenCalled()
    expect(window.location.pathname).toBe('/register')
  })

  it('registers, logs in automatically and redirects to the catalog', async () => {
    registerMock.mockResolvedValue({
      id: 1,
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'CUSTOMER',
    })
    loginMock.mockResolvedValue({
      id: 1,
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'CUSTOMER',
    })
    renderApp(<App />, guestState)

    fillForm(validForm)
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(window.location.pathname).toBe('/'))
    expect(registerMock).toHaveBeenCalledWith({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Password123!',
    })
    expect(loginMock).toHaveBeenCalledWith({
      email: 'jane@example.com',
      password: 'Password123!',
    })
    expect(await screen.findByRole('heading', { name: 'Catalog' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Account menu' })).toBeInTheDocument()
  })
})
