import { act, fireEvent, screen } from '@testing-library/react'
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
      notifications: { message: 'Order confirmed', severity: 'success', id: 1 },
    })

    expect(screen.getByText('Order confirmed')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(5000)
    })

    expect(store.getState().notifications.message).toBeNull()
  })

  it('can be dismissed manually', () => {
    const { store } = renderApp(<NotificationHost />, {
      notifications: { message: 'Unable to load this order.', severity: 'error', id: 1 },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(store.getState().notifications.message).toBeNull()
  })
})
