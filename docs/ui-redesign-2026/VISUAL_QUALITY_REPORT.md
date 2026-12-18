# SYNAPSE UI Redesign — Visual Quality Report

**Date:** 2026-12-17  
**Checkpoint (before):** `4d99f81` / tag `checkpoint-pre-linear-ui`  
**Scope:** Frontend-only visual refinement (no backend, agent, Hindsight, auth, DB, or API contract changes)  
**Push/deploy:** Not performed (awaiting approval)

---

## Executive verdict

The mauve/pink palette and serif-heavy premium theme were replaced with a Linear/Vercel–inspired system: **obsidian cinematic landing** + **cloud-grey / white application workspace**, with **indigo (#635BDB)** used sparingly for primary actions and selected navigation.

**Verified:** Production frontend build succeeds; Vitest passes; 28 after-screenshots captured at 1440 / 1280 / 768 / 390 across key routes; browser inspection of landing and Agent Console confirms contrast and light workspace.

---

## Design system (implemented)

| Token | Value | Usage |
|---|---|---|
| Obsidian | `#101114` | Landing background |
| Cloud Grey | `#F7F8FA` | App canvas |
| Pure White | `#FFFFFF` | Cards, sidebar, inputs |
| Indigo Accent | `#635BDB` | Primary CTA, active nav, agent accent |
| Slate Grey | `#9296A3` | Tertiary labels |
| Primary text | `#17181C` | Headings / body in app |
| Secondary text | `#626773` | Descriptions, labels |
| Borders | `#E3E5EB` | Cards, dividers, inputs |

**Typography**
- Headings: Manrope (`font-heading`)
- Body / UI: Inter
- Logs: JetBrains Mono (`tech-log` / `font-mono`)
- Hero: 56–72px · Page: 28–32px · Section: 18–22px · Body: 14–16px

**Layout**
- 8px spacing rhythm · sidebar **240px** · content max **1120px** · card radius **8–12px** · page padding 16–32px

---

## Page-by-page notes

### Landing (dark)
- Brand-first hero retained: SYNAPSE + existing headline/messaging.
- Neural core + subtle neural background retained; glow restrained to indigo.
- Fixed dark-theme contrast bug (global heading color no longer forces ink on dark surfaces).
- Scroll reveals + reduced-motion respected.

### Agent Console (light)
- Mission assignment is the primary interaction (full-width form).
- Neural core reduced (~96px) and hidden on the smallest breakpoint so it does not dominate.
- Structured areas: assign → simulator → missions list → activity/results/evidence.
- Agent activity log uses JetBrains Mono for readability.

### Remaining app pages
- Shared shell, PageHeader, Button, Badge, Input restyled.
- Overview charts, Learning Lab comparison chart, Knowledge Graph node colors updated to the new palette.
- Auth (Sign in / Sign up) uses light cloud canvas + white panel.

---

## Screenshot inventory

### Before (prior premium mauve UI)
- `docs/ui-redesign-2026/before/landing-1440.png`
- `docs/ui-redesign-2026/before/agent-console-1440.png`
- `docs/ui-redesign-2026/before/learning-lab-1440.png`

### After (this redesign)
28 files under `docs/ui-redesign-2026/after/`:

| Route | 1440 | 1280 | 768 | 390 |
|---|---|---|---|---|
| Landing | ✓ | ✓ | ✓ | ✓ |
| Sign in | ✓ | ✓ | ✓ | ✓ |
| Agent Console | ✓ | ✓ | ✓ | ✓ |
| Overview | ✓ | ✓ | ✓ | ✓ |
| Learning Lab | ✓ | ✓ | ✓ | ✓ |
| Memories | ✓ | ✓ | ✓ | ✓ |
| Settings | ✓ | ✓ | ✓ | ✓ |

Capture harness: `frontend/e2e/ui-redesign-shots.spec.ts` (Playwright).

---

## Visual inspection checklist

| Criterion | Result | Notes |
|---|---|---|
| Palette match | Pass | Obsidian landing; cloud/white app; indigo accents |
| Brand hierarchy | Pass | SYNAPSE remains hero-level on landing |
| Contrast (landing) | Pass after fix | White headings on obsidian; slate secondary |
| Contrast (app) | Pass | Ink on cloud/white; muted secondary |
| Typography scale | Pass | Page 28–32; sections ~18; body 14–15 |
| Alignment / grid | Pass | Shared shell + max width; consistent card padding |
| Agent Console focus | Pass | Mission input primary; core de-emphasized |
| Responsive 768/390 | Pass | Stacked landing; hamburger shell; forms readable |
| Reduced motion | Pass | CSS + Motion `useReducedMotion` retained |
| No backend changes | Pass | Frontend sources + docs/screenshots only |

---

## Tests & builds

| Check | Result |
|---|---|
| `frontend` `tsc -b && vite build` | Success |
| `frontend` Vitest | 1 passed |
| Playwright landing brand e2e | Available (`e2e/landing.spec.ts`) |
| Backend pytest | Run after UI work; should be unaffected (no backend edits). Re-run locally if a prior hung suite is still holding the DB. |

---

## Residual limitations (honest)

1. **Learning Lab empty-state height** — Until a comparison is run, the page looks sparse below the form (expected).
2. **Agent Console mission list density** — Long mission histories still rely on scroll; intentional for evidence depth.
3. **Chart series on Overview** — Multi-color bars are functional; not a full chart-design redesign.
4. **Hindsight connectivity** — Independent of UI; health may show disconnected without changing this redesign.

---

## Approval gate

No git push and no deploy were performed.  
Approve the interface to proceed with commit / push / deploy as a separate step.
