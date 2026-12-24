CREATE TABLE "WalletDeposit" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "customerId" TEXT NOT NULL,
  "paymentRef" TEXT NOT NULL UNIQUE,
  "amountCents" INTEGER NOT NULL CHECK ("amountCents" BETWEEN 1 AND 1000000),
  "status" TEXT NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING','PAID','EXPIRED','FAILED','REVIEW')),
  "checkoutUrl" TEXT NOT NULL,
  "qrString" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "paidAt" TIMESTAMP(3),
  CHECK (("status" = 'PAID') = ("paidAt" IS NOT NULL))
);
CREATE INDEX "WalletDeposit_customerId_createdAt_idx" ON "WalletDeposit"("customerId", "createdAt");
CREATE INDEX "WalletDeposit_customerId_status_idx" ON "WalletDeposit"("customerId", "status");
