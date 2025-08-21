import express from 'express';
import { convertUsdToCoin } from './dynamicPricing.js';
import { runConfirmSweep } from './confirmWorker.js';
import { confirmCryptoPayment } from './confirmService.js';
import { saveCheckoutMap, getByCheckoutId, removeByCheckoutId, getByPaymentId } from './db.js';
import { findOrderIdByCheckoutId } from './orderLookup.js';
import { npCreatePayment, npIsConfirmed } from './nowpaymentsClient.js';
import crypto from 'crypto';

const app = express();
app.use(express.json());

// GET /api/price?usd=123.45&symbol=BTC|ETH|LTC
app.get('/api/price', async (req, res) => {
  try {
    const usd = Number(req.query.usd);
    const symbol = (req.query.symbol || 'BTC').toUpperCase();
    if (!usd) return res.status(400).json({ error: 'Missing usd query param' });
    const amount = await convertUsdToCoin(usd, symbol);
    res.json({ usd, symbol, amount });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// --- Admin API helper (uses permanent Admin token) ---
const STORE = process.env.SHOPIFY_STORE; // e.g. "seven-tech.myshopify.com"
const ADMIN_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN; // from Admin > Develop apps

async function shopifyAdmin(path, init = {}) {
  const url = `https://${STORE}/admin/api/2024-07/${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      'X-Shopify-Access-Token': ADMIN_TOKEN,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`Admin API ${res.status} ${await res.text()}`);
  return res.json();
}

// Example usage:
// await shopifyAdmin('orders.json'); // GET orders
// await shopifyAdmin('graphql.json', { method: 'POST', body: JSON.stringify({ query }) });

// --- (Optional) Webhook receiver (verify HMAC) ---

app.post('/webhooks', express.raw({ type: 'application/json' }), (req, res) => {
  try {
    const hmac = req.get('X-Shopify-Hmac-Sha256') || '';
    const digest = crypto
      .createHmac('sha256', process.env.SHOPIFY_API_SECRET)
      .update(req.body)
      .digest('base64');

    if (crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(digest))) {
      const topic = req.get('X-Shopify-Topic');
      const shop  = req.get('X-Shopify-Shop-Domain');
      const payload = JSON.parse(req.body.toString());

      // handle topics you care about, e.g. app/uninstalled, orders/create, etc.
      console.log('Webhook', { topic, shop });
      res.sendStatus(200);
    } else {
      res.sendStatus(401);
    }
  } catch (e) {
    console.error('Webhook error', e);
    res.sendStatus(400);
  }
});


// ----- confirm crypto payment (manual) -----
/**
 * Body example:
 * {
 *   "orderId": 1234567890,
 *   "symbol": "BTC",
 *   "txid": "abc123...",
 *   "amountCoin": 0.00078,
 *   "usdAtQuote": 39.97
 * }
 */

// app.post('/api/crypto/confirm', async (req, res) => {
//   try {
//     const { orderId, symbol, txid, amountCoin, usdAtQuote } = req.body || {};
//     if (!orderId || !symbol || !txid) {
//       return res.status(400).json({ error: 'orderId, symbol, txid are required' });
//     }

//     // 1) tag the order
//     await addOrderTags(orderId, ['paid_via_crypto', `crypto_${symbol.toUpperCase()}`]);

//     // 2) attach details for staff
//     await attachCryptoDetails(orderId, { txid, symbol, amountCoin, usdAtQuote });

//     // 3) mark paid (manual)
//     await markOrderPaid(orderId, `Crypto ${symbol} confirmed. TX: ${txid}`);

//     // 4) optional timeline message
//     await addTimelineComment(orderId, `Crypto ${symbol} payment confirmed\nTX: ${txid}`);

//     res.json({ ok: true });
//   } catch (e) {
//     console.error('confirm error', e);
//     res.status(400).json({ error: e.message });
//   }
// });

app.post('/api/crypto/confirm', async (req, res) => {
  try {
    const { orderId, symbol, txid, amountCoin, usdAtQuote } = req.body || {};
    if (!orderId || !symbol || !txid) {
      return res.status(400).json({ error: 'orderId, symbol, txid required' });
    }
    await confirmCryptoPayment({ orderId, symbol: symbol.toUpperCase(), txid, amountCoin, usdAtQuote });
    res.json({ ok: true });
  } catch (e) {
    console.error('confirm error', e);
    res.status(400).json({ error: e.message });
  }
});

// NOW PAYMENTS BELOW

app.post('/api/np/create', express.json(), async (req, res) => {
  try {
    const { orderId, checkoutId, symbol, usdTotal } = req.body || {};
    if (!orderId || !checkoutId || !symbol || !usdTotal) {
      return res.status(400).json({ error: 'checkoutId, symbol, usdTotal required' });
    }

    const ipnUrl = `https://${process.env.SHOPIFY_STORE}/orders/${orderId}` || `${process.env.PUBLIC_URL || ''}/webhooks/nowpayments`;

    const p = await npCreatePayment({
      orderId: checkoutId,               // temp: use checkoutId for NP order_id
      priceAmount: usdTotal,
      payCurrency: symbol.toUpperCase(),
      ipnCallbackUrl: ipnUrl,
      successUrl: `https://${process.env.SHOPIFY_STORE}`,
    });

    saveCheckoutMap(checkoutId, String(p.payment_id), symbol);

    res.json({
      ok: true,
      paymentId: p.payment_id,
      payAddress: p.pay_address,
      payAmount: p.pay_amount,
      status: p.payment_status,
    });
  } catch (e) {
    console.error('np/create error', e);
    res.status(400).json({ error: e.message });
  }
});

function verifyNP(req) {
  const secret = process.env.NOWPAYMENTS_IPN_SECRET || '';
  const their = req.get('x-nowpayments-sig') || '';
  const raw = JSON.stringify(req.body || {});
  const ours = crypto.createHmac('sha512', secret).update(raw).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(their), Buffer.from(ours));
}

app.post('/webhooks/nowpayments', express.json(), async (req, res) => {
  try {
    if (!verifyNP(req)) return res.status(401).json({ error: 'bad signature' });

    const b = req.body || {};
    const paymentId = String(b.payment_id || '');
    const status    = String(b.payment_status || '');
    const symbol    = String(b.pay_currency || '').toUpperCase();
    const txid      = b.payin_hash || b.transaction_id || '';
    const coinAmt   = b.actually_paid || b.pay_amount;
    const usdQuote  = b.price_amount;

    // Resolve checkoutId -> orderId
    let checkoutId = String(b.order_id || ''); // what we set in /np/create
    if (!checkoutId && paymentId) {
      const row = getByPaymentId(paymentId);
      if (row) checkoutId = row.checkout_id;
    }

    let orderId = null;
    if (checkoutId) orderId = await findOrderIdByCheckoutId(checkoutId);

    if (orderId && npIsConfirmed(status)) {
      await confirmCryptoPayment({ orderId, symbol, txid, amountCoin: coinAmt, usdAtQuote: usdQuote });
      // clean up the mapping once we’ve confirmed
      removeByCheckoutId(checkoutId);
    } else if (orderId && status.toLowerCase() === 'confirming') {
      const { addOrderTags, attachCryptoDetails } = await import('./orderHelpers.js');
      await addOrderTags(orderId, ['awaiting_confirmations', `crypto_${symbol}`]);
      await attachCryptoDetails(orderId, { txid, symbol, amountCoin: coinAmt, usdAtQuote: usdQuote });
    }
    // If no order yet, keep the mapping; the worker will finish it later.

    res.json({ ok: true });
  } catch (e) {
    console.error('np ipn error', e);
    res.status(400).json({ error: e.message });
  }
});

// If you ever need a debug endpoint to view mappings:
app.get('/api/np/map/:checkoutId', (req, res) => {
  const row = getByCheckoutId(req.params.checkoutId);
  if (!row) return res.status(404).json({ error: 'not found' });
  res.json(row);
});

// ----- start -----
app.listen(process.env.PORT || 3000, () =>
  console.log(`🚀 Listening on ${process.env.PORT || 3000}`)
);

const EVERY_MS = Number(process.env.CONFIRM_SWEEP_MS || 5 * 60 * 1000); // default 5 min
setInterval(() => {
  runConfirmSweep().catch(err => console.error('confirm sweep error', err));
}, EVERY_MS);