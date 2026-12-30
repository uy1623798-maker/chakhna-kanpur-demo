ALTER TABLE "Customer" ADD COLUMN "googleSub" TEXT; CREATE UNIQUE INDEX "Customer_googleSub_key" ON "Customer"("googleSub");
