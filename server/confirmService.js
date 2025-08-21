import {
  addOrderTags,
  markOrderPaid,
  attachCryptoDetails,
  addTimelineComment,
} from './orderHelpers.js';

export async function confirmCryptoPayment({ orderId, symbol, txid, amountCoin, usdAtQuote }) {
  await addOrderTags(orderId, ['paid_via_crypto', `crypto_${symbol}`, 'confirmed_onchain']);
  await attachCryptoDetails(orderId, { txid, symbol, amountCoin, usdAtQuote });
  await markOrderPaid(orderId, `Crypto ${symbol} confirmed. TX: ${txid}`);
  await addTimelineComment(orderId, `Crypto ${symbol} payment confirmed\nTX: ${txid}`);
}
