import { findAwaitingOrders } from './awaitingQueries.js';
import { npGetPayment, npIsConfirmed } from './nowpaymentsClient.js';
import { confirmCryptoPayment } from './confirmService.js';

export async function runConfirmSweep() {
  const orders = await findAwaitingOrders(50);
  for (const o of orders) {
    const paymentId = o.note.np_payment_id;
    if (!paymentId) continue;

    const p = await npGetPayment(paymentId);
    const status = String(p.payment_status || '').toLowerCase();
    if (npIsConfirmed(status)) {
      await confirmCryptoPayment({
        orderId: o.id,
        symbol: (p.pay_currency || o.note.crypto_symbol || 'BTC').toUpperCase(),
        txid: p.payin_hash || p.transaction_id || '',
        amountCoin: p.actually_paid || p.pay_amount,
        usdAtQuote: p.price_amount,
      });
    }
  }
}
