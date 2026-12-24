import { beforeEach, describe, expect, it } from 'vitest'
import type { CartItem } from './cartSlice'
import { CART_STORAGE_KEY, loadCartItems, saveCartItems } from './cartStorage'

const item: CartItem = {
  productId: 1,
  name: 'Wireless Headphones',
  price: 129.99,
  imageUrl: 'https://example.com/headphones.jpg',
  stock: 24,
  quantity: 2,
}

describe('cartStorage', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('saves and loads cart items', () => {
    saveCartItems([item])

    expect(loadCartItems()).toEqual([item])
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).not.toBeNull()
  })

  it('returns an empty cart when nothing is stored', () => {
    expect(loadCartItems()).toEqual([])
  })

  it('returns an empty cart for invalid JSON or non-array values', () => {
    window.localStorage.setItem(CART_STORAGE_KEY, '{not-json')
    expect(loadCartItems()).toEqual([])

    window.localStorage.setItem(CART_STORAGE_KEY, '{"items":[]}')
    expect(loadCartItems()).toEqual([])
  })

  it('filters out malformed items and invalid quantities', () => {
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        item,
        { productId: 'x' },
        { ...item, quantity: 0 },
        { ...item, quantity: 99 },
        { ...item, stock: 0 },
        null,
      ]),
    )

    expect(loadCartItems()).toEqual([item])
  })

  it('degrades gracefully when storage throws', () => {
    const failingStorage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    } as unknown as Storage

    expect(loadCartItems(failingStorage)).toEqual([])
    expect(() => saveCartItems([item], failingStorage)).not.toThrow()
  })
})
