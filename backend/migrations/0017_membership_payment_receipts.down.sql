DROP INDEX IF EXISTS idx_membership_payments_receipt_number;
ALTER TABLE membership_payments DROP COLUMN IF EXISTS receipt_number;
DROP SEQUENCE IF EXISTS membership_payment_receipt_seq;
