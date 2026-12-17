<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Design system

Before writing or changing any UI code, read `docs/design-principles.md`.
Short version: Nepali-first copy, semantic color tokens only (no raw hex),
`src/components/ui/` primitives before new components, light+dark, WCAG 2.1 AA
(`npm run e2e:a11y` must pass), 3G performance budgets, and the pre-push
checklist at the bottom of that doc.
