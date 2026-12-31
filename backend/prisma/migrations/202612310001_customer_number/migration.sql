ALTER TABLE public."Customer" ADD COLUMN "customerNumber" SERIAL NOT NULL;
CREATE UNIQUE INDEX "Customer_customerNumber_key" ON public."Customer" ("customerNumber");
