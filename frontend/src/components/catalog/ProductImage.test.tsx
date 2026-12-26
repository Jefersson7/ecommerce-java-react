import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ProductImage from './ProductImage'

describe('ProductImage', () => {
  it('renders the placeholder when the image source is missing', () => {
    render(<ProductImage src={null} alt="Wireless Headphones" />)

    expect(screen.getByRole('img', { name: 'Wireless Headphones image unavailable' })).toBeInTheDocument()
  })

  it('falls back to the placeholder when loading the image fails', () => {
    render(<ProductImage src="https://example.com/broken.jpg" alt="Broken product" />)

    const image = screen.getByRole('img', { name: 'Broken product' })
    expect(image).toHaveAttribute('src', 'https://example.com/broken.jpg')
    fireEvent.error(image)

    expect(screen.getByRole('img', { name: 'Broken product image unavailable' })).toBeInTheDocument()
  })
})
