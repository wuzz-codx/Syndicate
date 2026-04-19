// @ts-nocheck — Deno Edge Function: imports are resolved at runtime by Deno, not tsc
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const PAYMONGO_WEBHOOK_SECRET = Deno.env.get('PAYMONGO_WEBHOOK_SECRET') ?? ''
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

async function verifyPayMongoSignature(body: string, signature: string): Promise<boolean> {
  const encoder = new TextEncoder()
  const keyData = encoder.encode(PAYMONGO_WEBHOOK_SECRET)
  const msgData = encoder.encode(body)
  const cryptoKey = await crypto.subtle.importKey(
    'raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  )
  const sigBuffer = await crypto.subtle.sign('HMAC', cryptoKey, msgData)
  const computed = Array.from(new Uint8Array(sigBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
  return computed === signature
}

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  const body = await req.text()
  const sigHeader = req.headers.get('paymongo-signature')

  if (PAYMONGO_WEBHOOK_SECRET && sigHeader) {
    const [, hashPart] = sigHeader.split(',')
    const hash = hashPart?.split('=')[1] ?? ''
    const valid = await verifyPayMongoSignature(body, hash)
    if (!valid) {
      return new Response('Invalid signature', { status: 401 })
    }
  }

  let event: { data: { attributes: { type: string; data: { attributes: { reference_number: string } } } } }
  try {
    event = JSON.parse(body)
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  const eventType = event?.data?.attributes?.type
  const ref = event?.data?.attributes?.data?.attributes?.reference_number

  if (eventType === 'checkout_session.payment.paid' && ref) {
    // Find order by payment_ref
    const { data: order } = await supabase
      .from('orders')
      .select('id, status')
      .eq('payment_ref', ref)
      .single()

    if (order && order.status === 'pending') {
      // Update order status
      await supabase
        .from('orders')
        .update({ status: 'processing' })
        .eq('id', order.id)

      // Decrement stock for each order item
      const { data: items } = await supabase
        .from('order_items')
        .select('variant_id, qty')
        .eq('order_id', order.id)

      for (const item of items ?? []) {
        const { data: variant } = await supabase
          .from('product_variants')
          .select('stock_qty')
          .eq('id', item.variant_id)
          .single()

        if (variant) {
          const newQty = Math.max(0, variant.stock_qty - item.qty)
          await supabase
            .from('product_variants')
            .update({ stock_qty: newQty })
            .eq('id', item.variant_id)

          await supabase.from('stock_logs').insert({
            variant_id: item.variant_id,
            change_qty: -item.qty,
            reason: `Sale — Order ${ref}`,
            order_id: order.id,
          })
        }
      }
    }
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { 'Content-Type': 'application/json' },
    status: 200,
  })
})
