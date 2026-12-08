-- Link each approved application to exactly one member and generate unique membership numbers.
CREATE SEQUENCE IF NOT EXISTS membership_number_seq START WITH 1 INCREMENT BY 1;

-- Continue after any existing generated-style numbers instead of restarting at 1.
SELECT setval(
    'membership_number_seq',
    COALESCE((
        SELECT MAX((regexp_match(membership_number, '^SJ-[0-9]{4}-([0-9]+)

ALTER TABLE member_applications
    ADD COLUMN IF NOT EXISTS member_id UUID REFERENCES members(id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_member_applications_member_id
    ON member_applications(member_id)
    WHERE member_id IS NOT NULL;
))[1]::BIGINT)
        FROM members
    ), 0) + 1,
    FALSE
);

ALTER TABLE member_applications
    ADD COLUMN IF NOT EXISTS member_id UUID REFERENCES members(id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_member_applications_member_id
    ON member_applications(member_id)
    WHERE member_id IS NOT NULL;
