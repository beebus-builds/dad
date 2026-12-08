-- Workplace directory and member relationships.
CREATE TABLE IF NOT EXISTS workplaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    industry VARCHAR(150),
    registration_number VARCHAR(100),
    branch_id UUID NOT NULL REFERENCES branches(id),
    address TEXT,
    contact_name VARCHAR(200),
    contact_email VARCHAR(150),
    contact_phone VARCHAR(30),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    CONSTRAINT workplaces_status_check CHECK (status IN ('ACTIVE','INACTIVE'))
);
CREATE INDEX IF NOT EXISTS idx_workplaces_branch ON workplaces(branch_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_workplaces_name ON workplaces USING gin(to_tsvector('simple', name)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS workplace_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workplace_id UUID NOT NULL REFERENCES workplaces(id),
    member_id UUID NOT NULL REFERENCES members(id),
    role VARCHAR(30) NOT NULL DEFAULT 'WORKER',
    is_primary BOOLEAN NOT NULL DEFAULT TRUE,
    started_at DATE,
    ended_at DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT workplace_members_role_check CHECK (role IN ('WORKER','REPRESENTATIVE')),
    CONSTRAINT workplace_members_dates_check CHECK (ended_at IS NULL OR started_at IS NULL OR ended_at >= started_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_workplace_members_active_unique
    ON workplace_members(workplace_id, member_id) WHERE ended_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_workplace_members_primary
    ON workplace_members(member_id) WHERE is_primary = TRUE AND ended_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_workplace_members_workplace
    ON workplace_members(workplace_id, role) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_workplace_members_member
    ON workplace_members(member_id) WHERE ended_at IS NULL;
