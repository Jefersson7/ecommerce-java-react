import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from '../App'
import * as catalogApi from '../api/catalog'
import { electronics, headphones, makePage } from '../test/fixtures'
import { renderApp } from '../test/utils'

vi.mock('../api/catalog', () => ({
  fetchCategories: vi.fn(),
  fetchProducts: vi.fn(),
  fetchProduct: vi.fn(),
}))

describe('NotFoundPage', () => {
  it('shows the not found state for unknown routes with a link back to the catalog', async () => {
    window.history.pushState({}, '', '/this-route-does-not-exist')
    vi.mocked(catalogApi.fetchCategories).mockResolvedValue([electronics])
    vi.mocked(catalogApi.fetchProducts).mockResolvedValue(makePage([headphones]))
    renderApp(<App />, { auth: { user: null, status: 'guest' } })

    expect(await screen.findByRole('heading', { name: '404' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to catalog' })).toHaveAttribute('href', '/')
  })
})
