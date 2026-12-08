ALTER TABLE membership_payments
    ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id),
    ADD COLUMN IF NOT EXISTS notes TEXT;

CREATE INDEX IF NOT EXISTS idx_membership_payments_member_paid
    ON membership_payments(member_id, paid_at DESC);
