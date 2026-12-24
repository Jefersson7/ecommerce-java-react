import type { CartItem } from './cartSlice'

export const CART_STORAGE_KEY = 'ecommerce.cart.v1'

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const item = value as Record<string, unknown>
  return (
    typeof item.productId === 'number' &&
    typeof item.name === 'string' &&
    typeof item.price === 'number' &&
    Number.isFinite(item.price) &&
    item.price >= 0 &&
    (item.imageUrl === null || typeof item.imageUrl === 'string') &&
    typeof item.stock === 'number' &&
    Number.isInteger(item.stock) &&
    item.stock > 0 &&
    typeof item.quantity === 'number' &&
    Number.isInteger(item.quantity) &&
    item.quantity >= 1 &&
    item.quantity <= item.stock
  )
}

export function loadCartItems(storage: Storage = window.localStorage): CartItem[] {
  try {
    const raw = storage.getItem(CART_STORAGE_KEY)
    if (!raw) {
      return []
    }
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed.filter(isCartItem).map((item) => ({ ...item }))
  } catch {
    return []
  }
}

export function saveCartItems(items: CartItem[], storage: Storage = window.localStorage): void {
  try {
    storage.setItem(CART_STORAGE_KEY, JSON.stringify(items))
  } catch {
    // Storage can be unavailable (private mode) or full; the in-memory cart still works.
  }
}
