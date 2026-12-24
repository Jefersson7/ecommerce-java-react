import type { ReactElement } from 'react'
import { configureStore } from '@reduxjs/toolkit'
import { render } from '@testing-library/react'
import { ThemeProvider } from '@mui/material'
import { Provider } from 'react-redux'
import catalogReducer from '../features/catalog/catalogSlice'
import { theme } from '../theme'

export function createTestStore() {
  return configureStore({
    reducer: {
      catalog: catalogReducer,
    },
  })
}

export function renderApp(ui: ReactElement) {
  const store = createTestStore()
  return {
    store,
    ...render(
      <Provider store={store}>
        <ThemeProvider theme={theme}>{ui}</ThemeProvider>
      </Provider>,
    ),
  }
}
