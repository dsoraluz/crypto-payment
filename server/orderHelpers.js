import { adminREST, adminGQL } from './admin.js';

// Convert numeric ID -> GID
const gidOrder = (id) => (String(id).startsWith('gid://') ? id : `gid://shopify/Order/${id}`);

/** Add tags to an order (preserves existing) */
export async function addOrderTags(orderId, tags) {
  const data = await adminGQL(
    `mutation TagsAdd($id: ID!, $tags: [String!]!) {
       tagsAdd(id: $id, tags: $tags) { node { id } userErrors { field message } }
     }`,
    { id: gidOrder(orderId), tags }
  );
  const errs = data.tagsAdd.userErrors;
  if (errs?.length) throw new Error(`tagsAdd: ${JSON.stringify(errs)}`);
}

/** Mark order paid (manual) with an optional internal note shown on timeline */
export async function markOrderPaid(orderId, note) {
  const data = await adminGQL(
    `mutation MarkPaid($id: ID!, $note: String) {
       orderMarkAsPaid(id: $id, note: $note) {
         order { id displayFinancialStatus }
         userErrors { field message }
       }
     }`,
    { id: gidOrder(orderId), note }
  );
  const errs = data.orderMarkAsPaid.userErrors;
  if (errs?.length) throw new Error(`orderMarkAsPaid: ${JSON.stringify(errs)}`);
}

/** Attach transaction details to the order as note attributes (REST) */
export async function attachCryptoDetails(orderId, details) {
  // merges using note_attributes; REST requires full replacement, so we fetch existing first
  const { order } = await adminREST(`orders/${orderId}.json`);
  const existing = order.note_attributes || [];

  const newAttrs = [
    ...existing.filter(a => !['crypto_txid','crypto_symbol','crypto_amount','crypto_usd'].includes(a.name)),
    { name: 'crypto_txid',   value: details.txid ?? '' },
    { name: 'crypto_symbol', value: details.symbol ?? '' },
    { name: 'crypto_amount', value: String(details.amountCoin ?? '') },
    { name: 'crypto_usd',    value: String(details.usdAtQuote ?? '') },
  ];

  await adminREST(`orders/${orderId}.json`, {
    method: 'PUT',
    body: JSON.stringify({ order: { id: orderId, note_attributes: newAttrs } }),
  });
}

/** Optional: add a timeline comment visible to staff */
export async function addTimelineComment(orderId, comment) {
  const data = await adminGQL(
    `mutation TimelineComment($id: ID!, $event: String!) {
       orderTimelineCommentCreate(id: $id, message: $event) {
         event { id }
         userErrors { field message }
       }
     }`,
    { id: gidOrder(orderId), event: comment }
  );
  const errs = data.orderTimelineCommentCreate.userErrors;
  if (errs?.length) throw new Error(`timelineComment: ${JSON.stringify(errs)}`);
}
