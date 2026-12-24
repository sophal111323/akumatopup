CREATE TABLE "CustomerProfile" (
  "customerId" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "username" TEXT NOT NULL UNIQUE,
  "avatar" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "Order_customer_history_idx" ON "Order" ("spinCustomerId", "createdAt", "id");
