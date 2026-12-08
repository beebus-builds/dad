package migrator

import (
	"context"
	"fmt"
	"io/fs"
	"sort"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/shramjagaran/cms-backend/migrations"
	"golang.org/x/crypto/bcrypt"
)

// ensureVersionTable creates the schema_migrations ledger if missing.
func ensureVersionTable(ctx context.Context, pool *pgxpool.Pool) error {
	_, err := pool.Exec(ctx, `CREATE TABLE IF NOT EXISTS schema_migrations (
		version TEXT PRIMARY KEY,
		applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
	)`)
	return err
}

func appliedVersions(ctx context.Context, pool *pgxpool.Pool) (map[string]bool, error) {
	rows, err := pool.Query(ctx, `SELECT version FROM schema_migrations`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	done := map[string]bool{}
	for rows.Next() {
		var v string
		if err := rows.Scan(&v); err != nil {
			return nil, err
		}
		done[v] = true
	}
	return done, rows.Err()
}

// MigrateAll applies every *.up.sql exactly once, in filename order,
// recording each in schema_migrations. Idempotent and safe on restart.
func MigrateAll(ctx context.Context, pool *pgxpool.Pool) error {
	if err := ensureVersionTable(ctx, pool); err != nil {
		return fmt.Errorf("version table: %w", err)
	}
	done, err := appliedVersions(ctx, pool)
	if err != nil {
		return fmt.Errorf("read applied: %w", err)
	}
	entries, err := migrations.FS.ReadDir(".")
	if err != nil {
		return fmt.Errorf("read migrations dir: %w", err)
	}
	var files []fs.DirEntry
	for _, e := range entries {
		if !e.IsDir() && strings.HasSuffix(e.Name(), ".up.sql") {
			files = append(files, e)
		}
	}
	sort.Slice(files, func(i, j int) bool { return files[i].Name() < files[j].Name() })
	for _, f := range files {
		version := strings.TrimSuffix(f.Name(), ".up.sql")
		if done[version] {
			continue
		}
		sql, err := migrations.FS.ReadFile(f.Name())
		if err != nil {
			return fmt.Errorf("read %s: %w", f.Name(), err)
		}
		tx, err := pool.Begin(ctx)
		if err != nil {
			return fmt.Errorf("begin %s: %w", f.Name(), err)
		}
		if _, err := tx.Exec(ctx, string(sql)); err != nil {
			_ = tx.Rollback(ctx)
			return fmt.Errorf("execute %s: %w", f.Name(), err)
		}
		if _, err := tx.Exec(ctx, `INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT DO NOTHING`, version); err != nil {
			_ = tx.Rollback(ctx)
			return fmt.Errorf("record %s: %w", f.Name(), err)
		}
		if err := tx.Commit(ctx); err != nil {
			return fmt.Errorf("commit %s: %w", f.Name(), err)
		}
	}
	return nil
}

// RunSchema applies table-creating migrations (0001).
// Deprecated: use MigrateAll.
func RunSchema(ctx context.Context, pool *pgxpool.Pool) error {
	return MigrateAll(ctx, pool)
}

// RunSeed applies seed data and remaining migrations (0002+).
// Deprecated: use MigrateAll (no-op, kept for compatibility).
func RunSeed(ctx context.Context, pool *pgxpool.Pool) error {
	return nil
}

type AdminSeed struct {
	Email    string
	Password string
	Phone    string
	FullName string
}

func SeedAdmin(ctx context.Context, pool *pgxpool.Pool, s AdminSeed) error {
	if strings.TrimSpace(s.Email) == "" || strings.TrimSpace(s.Password) == "" {
		return fmt.Errorf("ADMIN_EMAIL and ADMIN_PASSWORD are required to bootstrap the first administrator")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin administrator bootstrap: %w", err)
	}
	defer tx.Rollback(ctx)

	// Serialize concurrent first starts so two instances cannot bootstrap
	// separate SUPER_ADMIN accounts at the same time.
	if _, err := tx.Exec(ctx, \`SELECT pg_advisory_xact_lock(741928310)\`); err != nil {
		return fmt.Errorf("lock administrator bootstrap: %w", err)
	}

	var hasAdmin bool
	if err := tx.QueryRow(ctx,
		\`SELECT EXISTS (
			SELECT 1 FROM users
			WHERE role = 'SUPER_ADMIN' AND deleted_at IS NULL
		)\`,
	).Scan(&hasAdmin); err != nil {
		return fmt.Errorf("check existing administrator: %w", err)
	}
	if hasAdmin {
		return tx.Commit(ctx)
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(s.Password), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("hash password: %w", err)
	}

	tag, err := tx.Exec(ctx,
		\`INSERT INTO users (email, password_hash, full_name, phone, role, is_active)
		 VALUES ($1, $2, $3, NULLIF($4, ''), 'SUPER_ADMIN', true)
		 ON CONFLICT (email) DO NOTHING\`,
		strings.TrimSpace(s.Email), string(hash), strings.TrimSpace(s.FullName), strings.TrimSpace(s.Phone),
	)
	if err != nil {
		return fmt.Errorf("create initial administrator: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return fmt.Errorf("ADMIN_EMAIL %q already belongs to an account; create or promote the initial SUPER_ADMIN explicitly", s.Email)
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit administrator bootstrap: %w", err)
	}
	return nil
}
