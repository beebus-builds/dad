-- Link each approved application to exactly one member and generate unique membership numbers.
CREATE SEQUENCE IF NOT EXISTS membership_number_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE member_applications
    ADD COLUMN IF NOT EXISTS member_id UUID REFERENCES members(id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_member_applications_member_id
    ON member_applications(member_id)
    WHERE member_id IS NOT NULL;
