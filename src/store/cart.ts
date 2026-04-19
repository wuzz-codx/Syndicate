import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CartItem {
  variantId: string
  productId: string
  productName: string
  variantLabel: string
  imageUrl: string | null
  unitPrice: number
  qty: number
  maxStock: number
}

interface CartState {
  items: CartItem[]
  addItem: (item: Omit<CartItem, 'qty'>) => void
  removeItem: (variantId: string) => void
  updateQty: (variantId: string, qty: number) => void
  clearCart: () => void
  total: () => number
  subtotal: () => number
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem(item) {
        set(state => {
          const existing = state.items.find(i => i.variantId === item.variantId)
          if (existing) {
            return {
              items: state.items.map(i =>
                i.variantId === item.variantId
                  ? { ...i, qty: Math.min(i.qty + 1, i.maxStock) }
                  : i
              ),
            }
          }
          return { items: [...state.items, { ...item, qty: 1 }] }
        })
      },

      removeItem(variantId) {
        set(state => ({ items: state.items.filter(i => i.variantId !== variantId) }))
      },

      updateQty(variantId, qty) {
        if (qty < 1) {
          get().removeItem(variantId)
          return
        }
        set(state => ({
          items: state.items.map(i =>
            i.variantId === variantId
              ? { ...i, qty: Math.min(qty, i.maxStock) }
              : i
          ),
        }))
      },

      clearCart() {
        set({ items: [] })
      },

      subtotal() {
        return get().items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0)
      },

      total() {
        const subtotal = get().subtotal()
        const shipping = subtotal >= 1500 ? 0 : 150 // free shipping over ₱1500
        return subtotal + shipping
      },
    }),
    {
      name: 'syndicate-cart',
      partialize: state => ({ items: state.items }),
    }
  )
)
