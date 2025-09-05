# Crypto Payment – Shopify Checkout UI Extension

## Overview
**Crypto Payment** is a custom Shopify Checkout UI extension designed to add **cryptocurrency payment support** (BTC, ETH, LTC) at checkout. The extension integrates with the [NOWPayments API](https://nowpayments.io) to generate invoices, display payment addresses, and refresh invoice details during checkout.  

This project was scaffolded with **Shopify CLI v3.83.3** and developed as a **Checkout UI Extension**.  
While the extension was built, it was **never successfully deployed and tested** due to store access limitations and configuration challenges.  

---

## Features (Intended)
- Adds a **custom payment method** at checkout labeled *Cryptocurrency*.  
- Allows buyers to choose a coin (BTC, ETH, LTC).  
- Fetches payment addresses and amounts from the NOWPayments API.  
- Displays:
  - Invoice status  
  - Payment amount  
  - Wallet address  
  - QR code for mobile wallet payments  
- Auto-refresh every 5 minutes until payment is confirmed.  
- Copy-to-clipboard support for address and amounts.  

---

## Project Structure
```
crypto-payment/
├── extensions/
│   └── crypto-payment-method/
│       ├── src/
│       │   └── Checkout.jsx        # Main extension React component
│       ├── shopify.extension.toml  # Extension config
│       └── package.json
├── prisma/
│   └── schema.prisma               # Data models for invoice storage
├── app/
│   ├── routes/                     # Backend API routes (Remix)
│   └── utils/nowpaymentsClient.js  # API client for NOWPayments
├── .env                            # Environment variables
└── README.md
```

---

## Dependencies
- Node.js v20.x  
- Shopify CLI v3.83.3  
- Prisma ORM (SQLite for local dev)  
- Ethers.js (for Ethereum `wei` conversions)  
- NOWPayments API  

---

## Environment Variables (`.env`)
```bash
# Shopify
SHOPIFY_API_KEY=xxxx
SHOPIFY_API_SECRET=xxxx
SHOPIFY_SCOPES=write_customers,write_orders
SHOPIFY_STORE=your-store.myshopify.com

# NOWPayments
NOWPAYMENTS_API_KEY=xxxx
NOWPAYMENTS_IPN_SECRET=xxxx
NOWPAYMENTS_REQUIRED_STATUS=confirmed,finished

# Development
PORT=3000
PUBLIC_URL=https://your-tunnel-url.com
```

---

## Prisma Data Model (Invoice Tracking)
```prisma
model Invoice {
  id             String   @id @default(cuid())
  shop           String
  shopifyOrderId BigInt
  npInvoiceId    String   @unique
  status         String   // pending | confirmed | finished | expired | failed
  fiatAmount     Float
  fiatCurrency   String   // e.g., USD
  cryptoAmount   String?
  cryptoCurrency String?
  payAddress     String?
  invoiceUrl     String?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
}
```

---

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Generate Extension
If starting fresh:
```bash
shopify app generate extension
```

### 3. Build
```bash
shopify app build
```

### 4. Run Locally
```bash
shopify app dev
```

### 5. Deploy (Never Fully Tested)
```bash
shopify app deploy
```

---

## Known Issues / Blockers
- **Checkout UI Extension Access**: The original dev store was not a **Shopify Plus** store. Checkout UI extensions require Plus. This prevented live testing.  
- **Store Ownership**: As a collaborator, the project lead could not convert the dev store to a “transfer-disabled” store, which blocked app preview.  
- **Unresolved Imports**: Early builds failed due to unavailable hooks (`usePayment`, `usePaymentMethod`). Adjustments were made but untested.  
- **App Installation**: Extension did not appear under *Apps in Checkout Editor* due to incomplete deploy.  

---

## Next Steps
1. Reconnect this project to a **Shopify Plus dev store** with transfer-disabled enabled.  
2. Run `shopify app deploy` and test inside Checkout Editor.  
3. Verify NOWPayments integration with real API keys.  
4. Add invoice persistence via Prisma + hosted DB (Postgres/MySQL recommended).  
5. Harden error handling for payment status refresh.  

---

## Status
⚠️ **This project is incomplete.**  
The codebase exists and builds locally, but **the extension was never installed or tested inside a live Shopify Plus checkout environment**. Further development requires the correct store setup.  
