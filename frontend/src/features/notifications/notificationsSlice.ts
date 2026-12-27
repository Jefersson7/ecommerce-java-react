import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export type NotificationSeverity = 'error' | 'success' | 'info' | 'warning'

export interface NotificationState {
  message: string | null
  severity: NotificationSeverity
  id: number
}

export interface NotificationPayload {
  message: string
  severity?: NotificationSeverity
}

export const initialNotificationsState: NotificationState = {
  message: null,
  severity: 'info',
  id: 0,
}

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState: initialNotificationsState,
  reducers: {
    showNotification(state, action: PayloadAction<NotificationPayload>) {
      state.message = action.payload.message
      state.severity = action.payload.severity ?? 'error'
      state.id += 1
    },
    dismissNotification(state) {
      state.message = null
    },
  },
})

export const { showNotification, dismissNotification } = notificationsSlice.actions
export default notificationsSlice.reducer
