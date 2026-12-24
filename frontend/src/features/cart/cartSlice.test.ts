import { describe, expect, it } from 'vitest'
import { headphones, keyboard } from '../../test/fixtures'
import { logout } from '../auth/authSlice'
import cartReducer, {
  addItem,
  clearCart,
  hydrateCart,
  initialCartState,
  lineSubtotal,
  removeItem,
  selectCartCount,
  selectCartItems,
  selectCartSubtotal,
  setQuantity,
  type CartItem,
  type CartState,
} from './cartSlice'

function subtotalOf(state: CartState) {
  return selectCartSubtotal({ cart: state })
}

function countOf(state: CartState) {
  return selectCartCount({ cart: state })
}

describe('cartSlice', () => {
  it('adds a new product using its snapshot', () => {
    const state = cartReducer(initialCartState, addItem({ product: headphones }))

    expect(state.items).toEqual([
      {
        productId: headphones.id,
        name: headphones.name,
        price: headphones.price,
        imageUrl: headphones.imageUrl,
        stock: headphones.stock,
        quantity: 1,
      },
    ])
    expect(selectCartItems({ cart: state })).toHaveLength(1)
    expect(countOf(state)).toBe(1)
    expect(subtotalOf(state)).toBe(129.99)
  })

  it('adds the requested quantity and clamps it to the available stock', () => {
    const state = cartReducer(initialCartState, addItem({ product: headphones, quantity: 3 }))
    expect(state.items[0].quantity).toBe(3)
    expect(lineSubtotal(state.items[0])).toBe(389.97)

    const clamped = cartReducer(initialCartState, addItem({ product: headphones, quantity: 99 }))
    expect(clamped.items[0].quantity).toBe(24)
  })

  it('accumulates quantities for an existing item without exceeding stock', () => {
    let state = cartReducer(initialCartState, addItem({ product: headphones, quantity: 23 }))
    state = cartReducer(state, addItem({ product: headphones, quantity: 5 }))

    expect(state.items).toHaveLength(1)
    expect(state.items[0].quantity).toBe(24)
  })

  it('ignores out-of-stock products', () => {
    const state = cartReducer(initialCartState, addItem({ product: keyboard }))

    expect(state.items).toEqual([])
  })

  it('clamps quantity updates and removes the item at zero or below', () => {
    let state = cartReducer(initialCartState, addItem({ product: headphones, quantity: 5 }))

    state = cartReducer(state, setQuantity({ productId: headphones.id, quantity: 100 }))
    expect(state.items[0].quantity).toBe(24)

    state = cartReducer(state, setQuantity({ productId: headphones.id, quantity: 2 }))
    expect(state.items[0].quantity).toBe(2)

    state = cartReducer(state, setQuantity({ productId: headphones.id, quantity: 0 }))
    expect(state.items).toEqual([])
  })

  it('ignores quantity updates for products that are not in the cart', () => {
    const state = cartReducer(
      initialCartState,
      setQuantity({ productId: 999, quantity: 2 }),
    )

    expect(state.items).toEqual([])
  })

  it('removes a single item and clears the whole cart', () => {
    const secondItem = {
      productId: 7,
      name: 'Canvas Tote Bag',
      price: 32,
      imageUrl: null,
      stock: 5,
      quantity: 1,
    }
    let state = cartReducer(initialCartState, addItem({ product: headphones }))
    state = { items: [...state.items, secondItem] }

    state = cartReducer(state, removeItem(headphones.id))
    expect(state.items.map((item) => item.productId)).toEqual([7])

    state = cartReducer(state, clearCart())
    expect(state.items).toEqual([])
  })

  it('hydrates the cart from a stored list', () => {
    const stored: CartItem[] = [
      {
        productId: 2,
        name: 'Smartwatch',
        price: 199.5,
        imageUrl: 'https://example.com/watch.jpg',
        stock: 18,
        quantity: 2,
      },
    ]

    const state = cartReducer(initialCartState, hydrateCart(stored))

    expect(state.items).toEqual(stored)
  })

  it('clears the cart when the user logs out', () => {
    const state = cartReducer(initialCartState, addItem({ product: headphones }))

    const next = cartReducer(state, logout.fulfilled(undefined, 'req-1', undefined))

    expect(next.items).toEqual([])
  })

  it('calculates count and subtotal without floating point noise', () => {
    const state: CartState = {
      items: [
        {
          productId: headphones.id,
          name: headphones.name,
          price: 0.1,
          imageUrl: headphones.imageUrl,
          stock: headphones.stock,
          quantity: 3,
        },
      ],
    }

    expect(countOf(state)).toBe(3)
    expect(subtotalOf(state)).toBe(0.3)
  })
})
