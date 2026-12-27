import { configureStore } from '@reduxjs/toolkit'
import authReducer from '../features/auth/authSlice'
import cartReducer from '../features/cart/cartSlice'
import { loadCartItems, saveCartItems } from '../features/cart/cartStorage'
import catalogReducer from '../features/catalog/catalogSlice'
import notificationsReducer from '../features/notifications/notificationsSlice'
import ordersReducer from '../features/orders/ordersSlice'

export const store = configureStore({
  reducer: {
    catalog: catalogReducer,
    auth: authReducer,
    cart: cartReducer,
    orders: ordersReducer,
    notifications: notificationsReducer,
  },
  preloadedState: {
    cart: { items: loadCartItems() },
  },
})

let lastCartItems = store.getState().cart.items
store.subscribe(() => {
  const items = store.getState().cart.items
  if (items !== lastCartItems) {
    lastCartItems = items
    saveCartItems(items)
  }
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
