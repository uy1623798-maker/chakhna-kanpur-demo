ALTER TABLE "Customer" ADD COLUMN "mobile" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "addresses" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
CREATE TABLE "CustomerOrder" (
 "id" UUID PRIMARY KEY,
 "customerId" UUID NOT NULL REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "summary" TEXT NOT NULL,
 "totalPaise" INTEGER NOT NULL CHECK ("totalPaise" >= 0),
 "status" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CustomerOrder_customerId_createdAt_idx" ON "CustomerOrder"("customerId","createdAt");
ALTER TABLE "CustomerOrder" ENABLE ROW LEVEL SECURITY;
