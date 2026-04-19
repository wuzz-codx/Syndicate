import axios from 'axios'

const PAYMONGO_SECRET_KEY = import.meta.env.VITE_PAYMONGO_PUBLIC_KEY as string

const paymongoApi = axios.create({
  baseURL: 'https://api.paymongo.com/v1',
  headers: {
    Authorization: `Basic ${btoa(PAYMONGO_SECRET_KEY + ':')}`,
    'Content-Type': 'application/json',
  },
})

export interface LineItem {
  name: string
  amount: number // in centavos
  currency: string
  quantity: number
}

export async function createCheckoutSession(
  lineItems: LineItem[],
  referenceNumber: string,
  successUrl: string,
  cancelUrl: string,
) {
  const response = await paymongoApi.post('/checkout_sessions', {
    data: {
      attributes: {
        billing: null,
        send_email_receipt: true,
        show_description: true,
        show_line_items: true,
        line_items: lineItems,
        payment_method_types: ['gcash', 'paymaya', 'card'],
        reference_number: referenceNumber,
        cancel_url: cancelUrl,
        success_url: successUrl,
        description: 'Syndicate Supply Co. Order',
      },
    },
  })

  return response.data.data as {
    id: string
    attributes: { checkout_url: string; reference_number: string }
  }
}
