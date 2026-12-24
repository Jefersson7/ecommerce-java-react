import { configureStore } from '@reduxjs/toolkit'
import authReducer from '../features/auth/authSlice'
import catalogReducer from '../features/catalog/catalogSlice'

export const store = configureStore({
  reducer: {
    catalog: catalogReducer,
    auth: authReducer,
  },
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
