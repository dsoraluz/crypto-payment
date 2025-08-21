// server/awaitingQueries.js
import { adminGQL } from './admin.js';

export async function findAwaitingOrders(limit = 50) {
  const q = `tag:'awaiting_confirmations' financial_status:pending`;
  const data = await adminGQL(
    `query Await($q: String!, $first: Int!) {
       orders(query: $q, first: $first, sortKey: CREATED_AT, reverse: true) {
         nodes {
           id
           legacyResourceId
           name
           createdAt
           currentTotalPriceSet { shopMoney { amount currencyCode } }
           tags
           noteAttributes { name value }
         }
       }
     }`,
    { q, first: limit }
  );
  return data.orders.nodes.map(n => ({
    gid: n.id,
    id: n.legacyResourceId,
    name: n.name,
    createdAt: n.createdAt,
    total: `${n.currentTotalPriceSet.shopMoney.amount} ${n.currentTotalPriceSet.shopMoney.currencyCode}`,
    note: Object.fromEntries(n.noteAttributes.map(a => [a.name, a.value])),
    tags: n.tags,
  }));
}
