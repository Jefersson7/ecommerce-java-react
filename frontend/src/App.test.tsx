import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import * as catalogApi from './api/catalog'
import { electronics, headphones, makePage } from './test/fixtures'
import { renderApp } from './test/utils'

vi.mock('./api/catalog', () => ({
  fetchCategories: vi.fn(),
  fetchProducts: vi.fn(),
  fetchProduct: vi.fn(),
}))

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/')
    vi.mocked(catalogApi.fetchCategories).mockResolvedValue([electronics])
    vi.mocked(catalogApi.fetchProducts).mockResolvedValue(makePage([headphones]))
  })

  it('renders the layout and loads the product catalog', async () => {
    renderApp(<App />)

    expect(screen.getByRole('link', { name: 'E-Commerce' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Filters' })).toBeInTheDocument()
    expect(await screen.findByText('Wireless Headphones')).toBeInTheDocument()
  })
})
