import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useCartStore } from '@/store/cart'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { createCheckoutSession } from '@/lib/paymongo'
import { formatCurrency, generateOrderRef } from '@/lib/utils'
import type { Order } from '@/types/database'

const schema = z.object({
  contactName: z.string().min(2, 'Enter your full name'),
  contactPhone: z.string().min(10, 'Enter a valid phone number'),
  address: z.string().min(5, 'Enter your street address'),
  city: z.string().min(2, 'Enter your city'),
  province: z.string().min(2, 'Enter your province'),
  zip: z.string().min(4, 'Enter your ZIP code'),
  notes: z.string().optional(),
})
type FormData = z.infer<typeof schema>

export default function CheckoutPage() {
  const { user, profile } = useAuth()
  const { items, subtotal, clearCart } = useCartStore()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)

  const sub = subtotal()
  const shipping = sub >= 1500 ? 0 : 150
  const orderTotal = sub + shipping

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      contactName: profile?.full_name ?? '',
      contactPhone: profile?.phone ?? '',
      address: profile?.address ?? '',
    },
  })

  async function onSubmit(data: FormData) {
    if (!user) { navigate('/login'); return }
    setServerError(null)

    try {
      const ref = generateOrderRef()

      // 1. Create order in DB (status: pending, no payment ref yet)
      const orderInsert: Omit<Order, 'id' | 'created_at' | 'updated_at'> = {
        customer_id: user.id,
        status: 'pending',
        subtotal: sub,
        shipping_fee: shipping,
        total: orderTotal,
        payment_ref: ref,
        payment_method: 'gcash',
        shipping_address: data.address,
        shipping_city: data.city,
        shipping_province: data.province,
        shipping_zip: data.zip,
        contact_name: data.contactName,
        contact_phone: data.contactPhone,
        notes: data.notes ?? null,
      }

      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert(orderInsert)
        .select()
        .single()

      if (orderError || !order) throw new Error(orderError?.message ?? 'Failed to create order')

      // 2. Insert order items
      const orderItems = items.map(item => ({
        order_id: order.id,
        variant_id: item.variantId,
        product_id: item.productId,
        product_name: item.productName,
        variant_label: item.variantLabel,
        qty: item.qty,
        unit_price: item.unitPrice,
        subtotal: item.unitPrice * item.qty,
      }))

      const { error: itemsError } = await supabase.from('order_items').insert(orderItems)
      if (itemsError) throw new Error(itemsError.message)

      // 3. Create PayMongo checkout session
      const lineItems = items.map(item => ({
        name: `${item.productName} (${item.variantLabel})`,
        amount: Math.round(item.unitPrice * 100), // centavos
        currency: 'PHP',
        quantity: item.qty,
      }))

      if (shipping > 0) {
        lineItems.push({ name: 'Shipping Fee', amount: shipping * 100, currency: 'PHP', quantity: 1 })
      }

      const session = await createCheckoutSession(
        lineItems,
        ref,
        `${window.location.origin}/checkout/success?order=${order.id}`,
        `${window.location.origin}/cart`,
      )

      clearCart()
      window.location.href = session.attributes.checkout_url
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Checkout failed')
    }
  }

  if (items.length === 0) {
    navigate('/cart')
    return null
  }

  const inputClass = 'w-full bg-neutral-800 border border-neutral-700 rounded-lg px-4 py-2.5 text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition text-sm'
  const labelClass = 'block text-sm font-medium text-neutral-300 mb-1.5'

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-2xl font-bold text-white mb-8">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="lg:col-span-3 space-y-5">
          {serverError && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg p-3">
              {serverError}
            </div>
          )}

          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6">
            <h2 className="text-white font-semibold mb-4">Contact Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Full Name</label>
                <input {...register('contactName')} className={inputClass} placeholder="Juan dela Cruz" />
                {errors.contactName && <p className="text-red-400 text-xs mt-1">{errors.contactName.message}</p>}
              </div>
              <div>
                <label className={labelClass}>Phone Number</label>
                <input {...register('contactPhone')} className={inputClass} placeholder="09xxxxxxxxx" />
                {errors.contactPhone && <p className="text-red-400 text-xs mt-1">{errors.contactPhone.message}</p>}
              </div>
            </div>
          </div>

          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6">
            <h2 className="text-white font-semibold mb-4">Shipping Address</h2>
            <div className="space-y-4">
              <div>
                <label className={labelClass}>Street Address</label>
                <input {...register('address')} className={inputClass} placeholder="123 Rizal St., Barangay…" />
                {errors.address && <p className="text-red-400 text-xs mt-1">{errors.address.message}</p>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>City / Municipality</label>
                  <input {...register('city')} className={inputClass} placeholder="Makati" />
                  {errors.city && <p className="text-red-400 text-xs mt-1">{errors.city.message}</p>}
                </div>
                <div>
                  <label className={labelClass}>Province</label>
                  <input {...register('province')} className={inputClass} placeholder="Metro Manila" />
                  {errors.province && <p className="text-red-400 text-xs mt-1">{errors.province.message}</p>}
                </div>
                <div>
                  <label className={labelClass}>ZIP Code</label>
                  <input {...register('zip')} className={inputClass} placeholder="1200" />
                  {errors.zip && <p className="text-red-400 text-xs mt-1">{errors.zip.message}</p>}
                </div>
              </div>
              <div>
                <label className={labelClass}>Order Notes (optional)</label>
                <textarea
                  {...register('notes')}
                  rows={3}
                  className={inputClass}
                  placeholder="Any special instructions…"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-500/50 text-white font-semibold py-3 rounded-xl transition"
          >
            {isSubmitting ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : null}
            {isSubmitting ? 'Redirecting to GCash…' : `Pay ${formatCurrency(orderTotal)} via GCash`}
          </button>
        </form>

        {/* Summary */}
        <div className="lg:col-span-2">
          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
            <h2 className="text-white font-semibold mb-4">Order Summary</h2>
            <div className="space-y-3">
              {items.map(item => (
                <div key={item.variantId} className="flex gap-3">
                  <div className="w-12 h-12 bg-neutral-800 rounded-lg overflow-hidden shrink-0">
                    {item.imageUrl && <img src={item.imageUrl} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm truncate">{item.productName}</p>
                    <p className="text-neutral-400 text-xs">{item.variantLabel} × {item.qty}</p>
                  </div>
                  <p className="text-white text-sm font-medium shrink-0">{formatCurrency(item.unitPrice * item.qty)}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-neutral-800 mt-4 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-neutral-300">
                <span>Subtotal</span><span>{formatCurrency(sub)}</span>
              </div>
              <div className="flex justify-between text-neutral-300">
                <span>Shipping</span>
                <span className={shipping === 0 ? 'text-green-400' : ''}>{shipping === 0 ? 'FREE' : formatCurrency(shipping)}</span>
              </div>
              <div className="flex justify-between text-white font-semibold pt-2 border-t border-neutral-800">
                <span>Total</span>
                <span className="text-orange-400">{formatCurrency(orderTotal)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
