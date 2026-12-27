import { describe, expect, it } from 'vitest'
import reducer, {
  dismissNotification,
  initialNotificationsState,
  showNotification,
} from './notificationsSlice'

describe('notificationsSlice', () => {
  it('stores a notification with default error severity and increments the id', () => {
    const shown = reducer(
      initialNotificationsState,
      showNotification({ message: 'Unable to load this product.' }),
    )

    expect(shown.message).toBe('Unable to load this product.')
    expect(shown.severity).toBe('error')
    expect(shown.id).toBe(1)
  })

  it('replaces and dismisses notifications', () => {
    const first = reducer(
      initialNotificationsState,
      showNotification({ message: 'First', severity: 'info' }),
    )
    const second = reducer(first, showNotification({ message: 'Second', severity: 'warning' }))
    expect(second.message).toBe('Second')
    expect(second.severity).toBe('warning')
    expect(second.id).toBe(2)

    const dismissed = reducer(second, dismissNotification())
    expect(dismissed.message).toBeNull()
  })
})
