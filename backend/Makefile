SHELL := /bin/bash
APP  := shram-jagaran-api

.PHONY: help deps run build test lint migrate seed fmt clean

help:
	@echo "Targets:"
	@echo "  deps      Download go modules"
	@echo "  run       Run the API server (go run cmd/api/main.go)"
	@echo "  build     Build the binary to bin/$(APP)"
	@echo "  test      Run unit tests"
	@echo "  lint      Run golangci-lint"
	@echo "  fmt       Run gofmt"
	@echo "  migrate   Apply pending SQL migrations (explicit, tracked)"
	@echo "  seed      Deprecated (seed data is included in migrations)"
	@echo "  clean     Remove build artifacts"

deps:
	go mod download
	go mod tidy

run:
	@if [ ! -f .env ]; then cp .env.example .env; fi
	go run ./cmd/api

build:
	@mkdir -p bin
	go build -o bin/$(APP) ./cmd/api

test:
	go test ./...

lint:
	@command -v golangci-lint >/dev/null 2>&1 || go install github.com/golangci/golangci-lint/cmd/golangci-lint@latest
	golangci-lint run ./...

fmt:
	gofmt -s -w .

migrate:
	go run ./cmd/migrate

seed:
	@echo "Seed data is included in the numbered migrations; use make migrate."

clean:
	rm -rf bin tmp
