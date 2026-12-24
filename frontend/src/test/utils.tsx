import type { ReactElement } from 'react'
import { configureStore } from '@reduxjs/toolkit'
import { render } from '@testing-library/react'
import { ThemeProvider } from '@mui/material'
import { Provider } from 'react-redux'
import authReducer, { initialAuthState, type AuthState } from '../features/auth/authSlice'
import catalogReducer, { initialCatalogState, type CatalogState } from '../features/catalog/catalogSlice'
import { theme } from '../theme'

interface TestPreloadedState {
  catalog?: CatalogState
  auth?: AuthState
}

export function createTestStore(preloadedState?: TestPreloadedState) {
  return configureStore({
    reducer: {
      catalog: catalogReducer,
      auth: authReducer,
    },
    preloadedState: {
      catalog: preloadedState?.catalog ?? initialCatalogState,
      auth: preloadedState?.auth ?? initialAuthState,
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
