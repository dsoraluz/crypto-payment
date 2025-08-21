import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';

const DATA_DIR = process.env.DATA_DIR || './data';
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'crypto.db');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

// Minimal schema: map checkoutId -> np_payment_id + symbol
db.exec(`
CREATE TABLE IF NOT EXISTS np_checkout_map (
  checkout_id TEXT PRIMARY KEY,
  payment_id  TEXT NOT NULL,
  symbol      TEXT NOT NULL,
  created_at  INTEGER NOT NULL DEFAULT (strftime('%s','now'))
);
`);

export function saveCheckoutMap(checkoutId, paymentId, symbol) {
  const stmt = db.prepare(`
    INSERT INTO np_checkout_map (checkout_id, payment_id, symbol)
    VALUES (?, ?, ?)
    ON CONFLICT(checkout_id) DO UPDATE SET payment_id=excluded.payment_id, symbol=excluded.symbol
  `);
  stmt.run(checkoutId, String(paymentId), String(symbol).toUpperCase());
}

export function getByCheckoutId(checkoutId) {
  return db.prepare(`SELECT * FROM np_checkout_map WHERE checkout_id = ?`).get(checkoutId) || null;
}

export function getByPaymentId(paymentId) {
  return db.prepare(`SELECT * FROM np_checkout_map WHERE payment_id = ?`).get(String(paymentId)) || null;
}

export function removeByCheckoutId(checkoutId) {
  db.prepare(`DELETE FROM np_checkout_map WHERE checkout_id = ?`).run(checkoutId);
}
