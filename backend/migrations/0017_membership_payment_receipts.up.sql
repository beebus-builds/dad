-- Assign a durable receipt number to every recorded membership payment.
CREATE SEQUENCE IF NOT EXISTS membership_payment_receipt_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE membership_payments
    ADD COLUMN IF NOT EXISTS receipt_number VARCHAR(40);

UPDATE membership_payments
SET receipt_number = 'SJ-RCP-' || TO_CHAR(paid_at, 'YYYY') || '-' ||
    LPAD(NEXTVAL('membership_payment_receipt_seq')::TEXT, 6, '0')
WHERE receipt_number IS NULL;

ALTER TABLE membership_payments
    ALTER COLUMN receipt_number SET DEFAULT (
        'SJ-RCP-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' ||
        LPAD(NEXTVAL('membership_payment_receipt_seq')::TEXT, 6, '0')
    );

CREATE UNIQUE INDEX IF NOT EXISTS idx_membership_payments_receipt_number
    ON membership_payments(receipt_number);
