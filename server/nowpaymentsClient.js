import fetch from 'node-fetch';

const BASE = 'https://api.nowpayments.io/v1';
const KEY  = process.env.NOWPAYMENTS_API_KEY;

function headers() {
  return {
    'x-api-key': KEY,
    'Content-Type': 'application/json',
  };
}

export async function npCreatePayment({
  orderId,                 // your Shopify order id (legacy id), we store in order_id
  priceAmount,             // USD amount as number/string
  priceCurrency = 'USD',
  payCurrency,             // 'BTC' | 'ETH' | 'LTC' etc.
  ipnCallbackUrl,          // your public URL, e.g. https://<ngrok>/webhooks/nowpayments
  successUrl,              // where to send the buyer after paying (Shopify "thank you" is fine)
  cancelUrl,               // optional
}) {
  const body = {
    price_amount:   Number(priceAmount),
    price_currency: priceCurrency,
    pay_currency:   payCurrency,
    order_id:       String(orderId),
    ipn_callback_url: ipnCallbackUrl,
    success_url:    successUrl,
    cancel_url:     cancelUrl,
  };

  const r = await fetch(`${BASE}/payment`, { method: 'POST', headers: headers(), body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(`npCreatePayment ${r.status}: ${JSON.stringify(j)}`);
  return j; // contains payment_id, pay_address, pay_amount, etc.
}

export async function npGetPayment(paymentId) {
  const r = await fetch(`${BASE}/payment/${paymentId}`, { headers: headers() });
  const j = await r.json();
  if (!r.ok) throw new Error(`npGetPayment ${r.status}: ${JSON.stringify(j)}`);
  return j; // status, actually_paid, pay_currency, etc.
}

// Treat these statuses as "confirmed enough"
const REQUIRED = (process.env.NOWPAYMENTS_REQUIRED_STATUS || 'confirmed,finished')
  .split(',')
  .map(s => s.trim().toLowerCase());

export function npIsConfirmed(status) {
  return REQUIRED.includes(String(status).toLowerCase());
}
