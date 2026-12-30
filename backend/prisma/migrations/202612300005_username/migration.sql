ALTER TABLE "Customer" ALTER COLUMN "email" DROP NOT NULL, ADD COLUMN "username" TEXT, ADD COLUMN "passwordHash" TEXT;
CREATE UNIQUE INDEX "Customer_username_key" ON "Customer"("username");
