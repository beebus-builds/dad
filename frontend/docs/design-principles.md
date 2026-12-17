# Shram Jagaran CMS — Design Principles

The design contract for this platform. Every UI change is measured against these
principles. When a principle and a shortcut disagree, the principle wins — add
the exception to this doc instead of silently breaking it.

Source of truth for tokens: `src/app/globals.css` (values, light + dark) and
`tailwind.config.ts` (mappings). Primitives live in `src/components/ui/`.

---

## 1. The people come first

The site exists for three kinds of people, in this order:

1. **Union members** — Nepali-speaking, mostly on budget Android phones over
   3G/4G. They register, file complaints, pay dues, and read news.
2. **Branch staff** — admins at branch/district/province level. Non-technical,
   mixed desktop and phone, data entry all day.
3. **Leadership** — the adhyaksha and national office. They need answers at a
   glance: membership counts, complaint backlog, dues collected.

Every design decision is judged against those three realities. If a choice
helps a designer but slows a member on 3G, it loses.

## 2. Nepali-first, always

Nepali (Devanagari) is the primary language of the product, not a translation.

- Write the Nepali copy first (`src/messages/ne.json`); English is secondary.
- The font stack resolves per-glyph: Inter for Latin, Noto Sans Devanagari for
  Devanagari (`next/font`, subsets + `display: swap` — keep it that way).
- Devanagari needs air: line-height ≥ 1.5 and no cramped tracking. Long-form
  Nepali content uses `.prose-editorial` / `.font-devanagari`, which encode
  this. Never hand-tune letter-spacing on Nepali text.
- `html lang` must reflect the active locale. Devanagari is LTR — do not set
  `dir="rtl"` anywhere.
- Numbers may stay Latin numerals (standard in Nepali official documents).
  Dates follow union convention: Bikram Sambat where the context is traditional
  (membership, receipts), AD where it is legal/administrative.

## 3. Brand: the institutional palette, used with meaning

The palette is the union's story — **deep burgundy** (the Nepal flag's crimson,
the movement), **charcoal** (institutional authority), **warm ivory** (paper,
approachability), **muted gold** (the premium moment). These are semantic, not
decorative:

| Token | Meaning | Used for |
|---|---|---|
| `primary` / `brand` / `union-red` | the movement, flag crimson | primary actions, links, focus rings, brand moments |
| `secondary` | charcoal — authority | secondary buttons, dark bands, footer, sidebar |
| `gold` | the premium moment | membership CTA (the `union` button), stat labels, brand ribbons |
| `govt-blue` / `info` | institution — the state we hold to account | informational accents, charts, timeline events |
| `success` | done, verified, paid | confirmations, active status (forest green) |
| `warning` | attention, due soon | pending items, expiring memberships (bronze amber) |
| `destructive` | irreversible | delete actions — always behind a confirmation (muted red) |

The page ground is warm ivory, cards are white, borders are warm grey — the
"paper" feel of an institution, never a stark white void. Gold is an accent,
never a body-text color on light surfaces (contrast).

Rules:

- **Tokens only.** No raw hex/rgb in components. The only accepted exceptions
  are the `theme-color` meta tags, the print receipt document, and the member
  ID card's fixed brand background (all in place today — keep them isolated).
- Every token must work in **light and dark** mode. If your change looks right
  only in one mode, it is not done.
- Status colors carry meaning across the app: a "pending" amber in the
  complaints desk means the same amber in dues and member applications.

## 4. Typography and rhythm

- UI text: `text-sm`/`text-base` with Inter; editorial paragraphs:
  `1.0625rem` with relaxed leading (see `.prose-editorial`).
- Headings: `tracking-tight`, Nepali headings via `.font-devanagari`.
- Use `.text-balance` for headings and `.text-pretty` for paragraphs — both
  utilities exist; prefer them over manual max-widths.
- Type scale is the Tailwind default scale. If you need a size that is not on
  the scale, stop and reuse an existing one instead.

## 5. Layout and depth

- Page width: `container` (centered, max 1440px, padding 1.25/2/2.5rem by
  breakpoint).
- Corner radius comes from the `--radius` scale (`rounded-lg/md/sm`); cards are
  `rounded-2xl`.
- **Elevation means something:** `shadow-soft` = resting surfaces,
  `shadow-card` = cards, `shadow-float` = hover states and overlays. Never
  invent new shadow values.
- Texture is used sparingly and with intention: `hero-surface` for public
  heroes, `dashboard-canvas` for the admin workspace, `glass-panel` for
  floating layers. The Dhaka-pattern motif (`decorative-pattern.tsx`) is the
  brand's textile voice — use it on public pages, never inside the dashboard.

## 6. Components before composition

Build with the primitives in `src/components/ui/` (button, card, input,
select, dialog, sheet, table, tabs, skeleton, toaster…). If a primitive is
missing, add it there — cva variants, token colors, focus-visible ring — then
use it everywhere.

Button variant semantics (enforced by `buttonVariants`):

- `default` — the primary action on the screen. One per view.
- `union` — the muted-gold membership CTA: join, donate, support. The brand's
  premium moment; use sparingly, one per view.
- `destructive` — irreversible actions, always with a confirmation step.
- `outline` / `ghost` / `link` — tertiary and secondary actions.
- Sizes: `default` h-11 (44px touch target), `sm` h-9 for dense tables,
  `icon` h-10 w-10 **with a translated `aria-label`**.

Forms: every field has a real `<Label>` (never placeholder-only), an inline
error message in Nepali, and the input grows to fit content. Loading states use
`skeleton`, not spinners, for content regions.

## 7. Accessibility is a feature, not a cleanup

- Target **WCAG 2.1 AA**. The gate: `npm run e2e:a11y` (axe-core) must pass
  with no critical/serious violations before deploy.
- Focus is always visible: the global `:focus-visible` ring applies to every
  interactive element — never `outline-none` without a replacement.
- Touch targets ≥ 44×44px on mobile.
- Icon-only controls get translated `aria-label`s (see `public-header.tsx` for
  the pattern: labels come from `messages`, never hardcoded strings).
- Images: meaningful `alt` text; decorative images get `alt=""` (logos in
  buttons, avatar fallbacks).
- Body text contrast never drops below 4.5:1 — `muted-foreground` is the floor,
  not a starting point for "dimming" things.

## 8. Motion with restraint

- 200–300ms, ease-out. Hover lift at most 4px (`btn-hover`, `card-hover`).
- `prefers-reduced-motion` is honored globally — never bypass it, never add
  animation that carries information by itself.
- No parallax, no scroll-jacking, no auto-playing carousels on the public
  site. Members on old phones deserve instant, calm pages.

## 9. Performance is a design principle

On 3G, a slow page *is* a broken page.

- `next/image` with explicit dimensions; `priority` only on the LCP image.
- Fonts stay subset via `next/font` — never add a font manually.
- No new dependency for a visual effect without a bundle-size discussion.
- Budgets: LCP < 2.5s and CLS < 0.1 on a throttled 3G profile. Verify with
  Lighthouse before celebrating any public-page change.

## 10. Tone of voice

- Plain, respectful Nepali — the language of a union office, not a law firm
  and not a startup. Leadership content may use formal address (सादर).
- Errors say two things: what happened, and what to do next. In Nepali.
- Empty states invite action ("पहिलो सदस्य थप्नुहोस्") with a button — never a
  dead end.
- Receipts, ID cards, and official documents are printed artifacts: they carry
  the union name, logo, and a computer-generated footer (see the print rules
  in `globals.css` and `membership-payments.tsx`).

## 11. Print is a first-class surface

Member ID cards print at CR-787 size via the `@media print` block in
`globals.css` (`.member-id-card`). Receipts open a print window with their own
minimal stylesheet. If you touch either, print-preview it on paper first —
screens lie.

---

## The checklist (every UI change)

1. Tokens and `ui/` primitives only — no raw values, no one-off components.
2. Correct in light **and** dark mode.
3. Correct at 375px width **and** on desktop.
4. Focus ring visible; icon controls labeled; images have intentional `alt`.
5. Nepali copy written first; error/empty states in Nepali.
6. `npm run typecheck && npm run lint && npm run build` pass.
7. `npm run e2e:a11y` passes.
8. Public pages: Lighthouse mobile check before pushing.

When in doubt, look at the best-built screens and copy their patterns:
`public-header.tsx` (navigation + a11y), the dashboard member detail page
(data density), `member-id-card.tsx` (print craft).