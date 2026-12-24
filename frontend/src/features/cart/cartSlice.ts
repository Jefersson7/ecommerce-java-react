import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { ProductSummary } from '../../api/catalog'
import { logout } from '../auth/authSlice'

export interface CartItem {
  productId: number
  name: string
  price: number
  imageUrl: string | null
  stock: number
  quantity: number
}

export interface CartState {
  items: CartItem[]
}

export const initialCartState: CartState = {
  items: [],
}

type CartProduct = Pick<ProductSummary, 'id' | 'name' | 'price' | 'imageUrl' | 'stock'>

interface AddItemPayload {
  product: CartProduct
  quantity?: number
}

function clampQuantity(quantity: number, stock: number): number {
  const normalized = Number.isFinite(quantity) ? Math.floor(quantity) : 1
  return Math.min(stock, Math.max(1, normalized))
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100
}

export function lineSubtotal(item: CartItem): number {
  return roundCurrency(item.price * item.quantity)
}

const cartSlice = createSlice({
  name: 'cart',
  initialState: initialCartState,
  reducers: {
    addItem(state, action: PayloadAction<AddItemPayload>) {
      const { product, quantity = 1 } = action.payload
      if (product.stock <= 0) {
        return
      }
      const existing = state.items.find((item) => item.productId === product.id)
      if (existing) {
        existing.name = product.name
        existing.price = product.price
        existing.imageUrl = product.imageUrl
        existing.stock = product.stock
        existing.quantity = Math.min(
          product.stock,
          existing.quantity + Math.max(1, Math.floor(quantity)),
        )
        return
      }
      state.items.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
        stock: product.stock,
        quantity: clampQuantity(quantity, product.stock),
      })
    },
    setQuantity(state, action: PayloadAction<{ productId: number; quantity: number }>) {
      const item = state.items.find((candidate) => candidate.productId === action.payload.productId)
      if (!item) {
        return
      }
      if (action.payload.quantity <= 0) {
        state.items = state.items.filter((candidate) => candidate.productId !== item.productId)
        return
      }
      item.quantity = clampQuantity(action.payload.quantity, item.stock)
    },
    removeItem(state, action: PayloadAction<number>) {
      state.items = state.items.filter((item) => item.productId !== action.payload)
    },
    clearCart(state) {
      state.items = []
    },
    hydrateCart(state, action: PayloadAction<CartItem[]>) {
      state.items = action.payload
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logout.fulfilled, (state) => {
      state.items = []
    })
  },
})

export const { addItem, setQuantity, removeItem, clearCart, hydrateCart } = cartSlice.actions
export default cartSlice.reducer

interface CartRootState {
  cart: CartState
}

export const selectCartItems = (state: CartRootState) => state.cart.items

export const selectCartCount = (state: CartRootState) =>
  state.cart.items.reduce((total, item) => total + item.quantity, 0)

export const selectCartSubtotal = (state: CartRootState) =>
  roundCurrency(state.cart.items.reduce((total, item) => total + item.price * item.quantity, 0))
