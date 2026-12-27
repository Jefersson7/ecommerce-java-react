import { act, fireEvent, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import NotificationHost from './NotificationHost'
import { renderApp } from '../test/utils'

describe('NotificationHost', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('auto-dismisses notifications after five seconds', () => {
    const { store } = renderApp(<NotificationHost />, {
      notifications: { message: 'Order confirmed', severity: 'success', id: 1, action: null },
    })

    expect(screen.getByText('Order confirmed')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(5000)
    })

    expect(store.getState().notifications.message).toBeNull()
  })

  it('can be dismissed manually', () => {
    const { store } = renderApp(<NotificationHost />, {
      notifications: { message: 'Unable to load this order.', severity: 'error', id: 1, action: null },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(store.getState().notifications.message).toBeNull()
  })

  it('renders an action link and dismisses the notification when clicked', () => {
    const { store } = renderApp(
      <MemoryRouter>
        <NotificationHost />
      </MemoryRouter>,
      {
        notifications: {
          message: 'Added to cart',
          severity: 'success',
          id: 1,
          action: { label: 'View cart', to: '/cart' },
        },
      },
    )

    const link = screen.getByRole('link', { name: 'View cart' })
    expect(link).toHaveAttribute('href', '/cart')

    fireEvent.click(link)

    expect(store.getState().notifications.message).toBeNull()
    expect(store.getState().notifications.action).toBeNull()
  })
})
