DROP INDEX IF EXISTS idx_member_applications_member_id;
ALTER TABLE member_applications DROP COLUMN IF EXISTS member_id;
DROP SEQUENCE IF EXISTS membership_number_seq;
