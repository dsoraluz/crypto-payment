// app/routes/admin._index.jsx
import { json, redirect } from "@remix-run/node";
import { useLoaderData, Form, useNavigation } from "@remix-run/react";
import { findAwaitingOrders } from "../../server/awaitingQueries.js";
import { confirmCryptoPayment } from "../../server/confirmService.js";
import { requireBasicAuth } from "../utils/basicAuth.server.js";

export const loader = async ({ request }) => {
  await requireBasicAuth(request);
  const orders = await findAwaitingOrders(100);
  return json({ orders });
};

export const action = async ({ request }) => {
  await requireBasicAuth(request);
  const form = await request.formData();
  const orderId = Number(form.get("orderId"));
  const symbol = String(form.get("symbol") || "BTC").toUpperCase();
  const txid = String(form.get("txid") || "");
  const amountCoin = form.get("amountCoin") ? Number(form.get("amountCoin")) : undefined;
  const usdAtQuote = form.get("usdAtQuote") ? Number(form.get("usdAtQuote")) : undefined;

  if (!orderId || !symbol || !txid) {
    return json({ ok: false, error: "orderId, symbol, and txid are required" }, { status: 400 });
  }

  await confirmCryptoPayment({ orderId, symbol, txid, amountCoin, usdAtQuote });
  return redirect("/admin?ok=1");
};

export default function Admin() {
  const { orders } = useLoaderData();
  const nav = useNavigation();
  const busy = nav.state !== "idle";

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", padding: 24, maxWidth: 1100 }}>
      <h2>Unconfirmed Crypto Orders</h2>
      <p style={{ color: "#555" }}>
        Showing orders tagged <code>awaiting_confirmations</code> &amp; <em>pending</em>.
      </p>

      {orders.length === 0 ? (
        <p>No orders waiting for confirmation 🎉</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
          <thead>
            <tr>
              <th style={th}>Order</th>
              <th style={th}>Created</th>
              <th style={th}>Total</th>
              <th style={th}>Symbol</th>
              <th style={th}>TXID</th>
              <th style={th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => {
              const symbol = (o.note.crypto_symbol || "").toUpperCase();
              const txid = o.note.crypto_txid || "";
              return (
                <tr key={o.id} style={{ borderTop: "1px solid #eee" }}>
                  <td style={td}>
                    <a href={`https://${process.env.SHOPIFY_STORE}/admin/orders/${o.id}`} target="_blank" rel="noreferrer">
                      {o.name}
                    </a>
                  </td>
                  <td style={td}>{new Date(o.createdAt).toLocaleString()}</td>
                  <td style={td}>{o.total}</td>
                  <td style={td}>{symbol || "-"}</td>
                  <td style={{ ...td, maxWidth: 280, overflow: "hidden", textOverflow: "ellipsis" }} title={txid}>
                    {txid || "-"}
                  </td>
                  <td style={td}>
                    <Form method="post" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <select name="symbol" defaultValue={symbol || "BTC"}>
                        <option>BTC</option>
                        <option>ETH</option>
                        <option>LTC</option>
                      </select>
                      <input
                        name="txid"
                        placeholder="TXID"
                        defaultValue={txid}
                        style={{ width: 280 }}
                        required
                      />
                      <input name="amountCoin" placeholder="Amount (coin)" defaultValue={o.note.crypto_amount || ""} />
                      <input name="usdAtQuote" placeholder="USD at quote" defaultValue={o.note.crypto_usd || ""} />
                      <button type="submit" disabled={busy}>
                        {busy ? "Confirming…" : "Confirm"}
                      </button>
                    </Form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

const th = { textAlign: "left", padding: "8px 6px", fontWeight: 600, fontSize: 13, color: "#333" };
const td = { padding: "8px 6px", fontSize: 13, verticalAlign: "top" };
