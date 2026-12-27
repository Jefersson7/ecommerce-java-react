import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export type NotificationSeverity = 'error' | 'success' | 'info' | 'warning'

export interface NotificationAction {
  label: string
  to: string
}

export interface NotificationState {
  message: string | null
  severity: NotificationSeverity
  id: number
  action: NotificationAction | null
}

export interface NotificationPayload {
  message: string
  severity?: NotificationSeverity
  action?: NotificationAction
}

export const initialNotificationsState: NotificationState = {
  message: null,
  severity: 'info',
  id: 0,
  action: null,
}

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState: initialNotificationsState,
  reducers: {
    showNotification(state, action: PayloadAction<NotificationPayload>) {
      state.message = action.payload.message
      state.severity = action.payload.severity ?? 'error'
      state.action = action.payload.action ?? null
      state.id += 1
    },
    dismissNotification(state) {
      state.message = null
      state.action = null
    },
  },
})

export const { showNotification, dismissNotification } = notificationsSlice.actions
export default notificationsSlice.reducer
