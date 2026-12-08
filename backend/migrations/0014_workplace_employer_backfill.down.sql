DELETE FROM workplace_members wm
USING workplaces w
WHERE wm.workplace_id = w.id
  AND w.notes = 'Imported from existing member employer data';

DELETE FROM workplaces
WHERE notes = 'Imported from existing member employer data';
