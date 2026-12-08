package main

import (
	"context"
	"fmt"
	"log"

	"github.com/shramjagaran/cms-backend/internal/config"
	"github.com/shramjagaran/cms-backend/internal/infrastructure/db"
	"github.com/shramjagaran/cms-backend/internal/infrastructure/migrator"
)

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("load config: %w", err)
	}

	ctx := context.Background()
	pool, err := db.NewPool(ctx, cfg.Database)
	if err != nil {
		return fmt.Errorf("connect database: %w", err)
	}
	defer pool.Close()

	if err := migrator.MigrateAll(ctx, pool); err != nil {
		return fmt.Errorf("apply migrations: %w", err)
	}

	log.Println("Database migrations are up to date.")
	return nil
}
