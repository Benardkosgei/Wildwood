ALTER TABLE "Order" ADD COLUMN "couponCode" TEXT;
CREATE TABLE "CustomerSupportTicket" (
  "id" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "response" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomerSupportTicket_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CustomerSupportTicket_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "CustomerSupportTicket_customerId_createdAt_idx" ON "CustomerSupportTicket"("customerId", "createdAt");
CREATE INDEX "CustomerSupportTicket_status_updatedAt_idx" ON "CustomerSupportTicket"("status", "updatedAt");
