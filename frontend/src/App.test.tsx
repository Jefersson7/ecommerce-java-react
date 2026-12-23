import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

vi.mock('./api/health', () => ({
  fetchHealth: vi.fn().mockResolvedValue({
    status: 'UP',
    database: 'UP',
    timestamp: '2026-01-01T00:00:00Z',
  }),
}))

describe('App', () => {
  it('renders the layout and reports API status', async () => {
    render(<App />)

    expect(screen.getByRole('link', { name: 'E-Commerce' })).toBeInTheDocument()
    expect(await screen.findByText('API: UP')).toBeInTheDocument()
  })
})
