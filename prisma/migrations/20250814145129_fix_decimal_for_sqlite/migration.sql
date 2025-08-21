-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "shopifyOrderId" BIGINT NOT NULL,
    "npInvoiceId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "fiatAmount" DECIMAL NOT NULL,
    "fiatCurrency" TEXT NOT NULL,
    "cryptoAmount" TEXT,
    "cryptoCurrency" TEXT,
    "payAddress" TEXT,
    "invoiceUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_npInvoiceId_key" ON "Invoice"("npInvoiceId");
