CREATE TABLE "WalletSpinPayment" (
  "orderId" TEXT PRIMARY KEY REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "customerId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "amountCents" INTEGER NOT NULL CHECK ("amountCents" > 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WalletSpinPayment_customerId_requestId_key" UNIQUE ("customerId", "requestId")
);
