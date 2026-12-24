import { describe, expect, it } from 'vitest'
import authReducer, {
  initialAuthState,
  login,
  logout,
  register,
  restoreSession,
  sessionExpired,
} from './authSlice'

const customer = {
  id: 1,
  name: 'Jane Doe',
  email: 'jane@example.com',
  role: 'CUSTOMER' as const,
}

const admin = {
  id: 2,
  name: 'Administrator',
  email: 'admin@ecommerce.local',
  role: 'ADMIN' as const,
}

describe('authSlice', () => {
  it('marks the session as authenticated when restore succeeds', () => {
    const state = authReducer(
      initialAuthState,
      restoreSession.fulfilled(customer, 'req-1', undefined),
    )

    expect(state.status).toBe('authenticated')
    expect(state.user).toEqual(customer)
  })

  it('marks the session as guest when restore returns no user', () => {
    const state = authReducer(
      initialAuthState,
      restoreSession.fulfilled(null, 'req-1', undefined),
    )

    expect(state.status).toBe('guest')
    expect(state.user).toBeNull()
  })

  it('stores the user after logging in', () => {
    const state = authReducer(
      initialAuthState,
      login.fulfilled(customer, 'req-1', { email: customer.email, password: 'Password123!' }),
    )

    expect(state.status).toBe('authenticated')
    expect(state.user).toEqual(customer)
  })

  it('stores the user after registering with automatic login', () => {
    const state = authReducer(
      initialAuthState,
      register.fulfilled(customer, 'req-1', {
        name: customer.name,
        email: customer.email,
        password: 'Password123!',
      }),
    )

    expect(state.status).toBe('authenticated')
    expect(state.user).toEqual(customer)
  })

  it('clears the session on logout even if the request fails', () => {
    const authenticated = { user: admin, status: 'authenticated' as const }

    const fulfilledState = authReducer(authenticated, logout.fulfilled(undefined, 'req-1', undefined))
    expect(fulfilledState.user).toBeNull()
    expect(fulfilledState.status).toBe('guest')

    const rejectedState = authReducer(
      authenticated,
      logout.rejected(new Error('offline'), 'req-2', undefined),
    )
    expect(rejectedState.user).toBeNull()
    expect(rejectedState.status).toBe('guest')
  })

  it('clears the session when it expires', () => {
    const state = authReducer(
      { user: customer, status: 'authenticated' },
      sessionExpired(),
    )

    expect(state.user).toBeNull()
    expect(state.status).toBe('guest')
  })
})
