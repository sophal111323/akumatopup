ALTER TABLE "Order" ADD COLUMN "spinCustomerId" TEXT;
UPDATE "Order" AS o SET "spinCustomerId" = w."customerId"
FROM "WalletSpinPayment" AS w WHERE o.id = w."orderId";
CREATE INDEX "Order_spinCustomerId_status_idx" ON "Order"("spinCustomerId", "status");
