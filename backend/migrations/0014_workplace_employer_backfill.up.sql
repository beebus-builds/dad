-- Convert legacy members.employer text into normalized workplace records and
-- active member/workplace relationships. Existing employer text remains intact.
INSERT INTO workplaces (name, branch_id, notes)
SELECT source.name, source.branch_id, 'Imported from existing member employer data'
FROM (
    SELECT DISTINCT ON (m.branch_id, lower(btrim(m.employer)))
        btrim(m.employer) AS name,
        m.branch_id
    FROM members m
    WHERE m.deleted_at IS NULL
      AND NULLIF(btrim(m.employer), '') IS NOT NULL
    ORDER BY m.branch_id, lower(btrim(m.employer)), btrim(m.employer)
) source
WHERE NOT EXISTS (
    SELECT 1 FROM workplaces w
    WHERE w.deleted_at IS NULL
      AND w.branch_id = source.branch_id
      AND lower(btrim(w.name)) = lower(source.name)
);

INSERT INTO workplace_members (workplace_id, member_id, role, is_primary, started_at)
SELECT w.id, m.id, 'WORKER', TRUE, m.joined_at::date
FROM members m
JOIN workplaces w
  ON w.branch_id = m.branch_id
 AND lower(btrim(w.name)) = lower(btrim(m.employer))
WHERE m.deleted_at IS NULL
  AND NULLIF(btrim(m.employer), '') IS NOT NULL
  AND w.deleted_at IS NULL
ON CONFLICT (workplace_id, member_id) WHERE ended_at IS NULL DO NOTHING;
