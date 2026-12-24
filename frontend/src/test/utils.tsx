import type { ReactElement } from 'react'
import { configureStore } from '@reduxjs/toolkit'
import { render } from '@testing-library/react'
import { ThemeProvider } from '@mui/material'
import { Provider } from 'react-redux'
import authReducer, { initialAuthState, type AuthState } from '../features/auth/authSlice'
import cartReducer, { initialCartState, type CartState } from '../features/cart/cartSlice'
import catalogReducer, { initialCatalogState, type CatalogState } from '../features/catalog/catalogSlice'
import ordersReducer, { initialOrdersState, type OrdersState } from '../features/orders/ordersSlice'
import { theme } from '../theme'

interface TestPreloadedState {
  catalog?: CatalogState
  auth?: AuthState
  cart?: CartState
  orders?: OrdersState
}

export function createTestStore(preloadedState?: TestPreloadedState) {
  return configureStore({
    reducer: {
      catalog: catalogReducer,
      auth: authReducer,
      cart: cartReducer,
      orders: ordersReducer,
    },
    preloadedState: {
      catalog: preloadedState?.catalog ?? initialCatalogState,
      auth: preloadedState?.auth ?? initialAuthState,
      cart: preloadedState?.cart ?? initialCartState,
      orders: preloadedState?.orders ?? initialOrdersState,
    },
  })
}

export function renderApp(ui: ReactElement, preloadedState?: TestPreloadedState) {
  const store = createTestStore(preloadedState)
  return {
    store,
    ...render(
      <Provider store={store}>
        <ThemeProvider theme={theme}>{ui}</ThemeProvider>
      </Provider>,
    ),
  }
}
