ALTER TABLE "CustomerOrder"
 ADD COLUMN "items" JSONB,
 ADD COLUMN "contact" TEXT,
 ADD COLUMN "phone" TEXT,
 ADD COLUMN "mode" TEXT,
 ADD COLUMN "address" TEXT,
 ADD COLUMN "notes" TEXT,
 ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX "CustomerOrder_status_createdAt_idx" ON "CustomerOrder"("status","createdAt");
CREATE TABLE "KitchenDesk" ("id" INTEGER PRIMARY KEY, "seen" TIMESTAMP(3) NOT NULL);
ALTER TABLE "KitchenDesk" ENABLE ROW LEVEL SECURITY;
