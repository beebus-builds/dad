DROP INDEX IF EXISTS idx_membership_payments_member_paid;
ALTER TABLE membership_payments
    DROP COLUMN IF EXISTS notes,
    DROP COLUMN IF EXISTS created_by;
