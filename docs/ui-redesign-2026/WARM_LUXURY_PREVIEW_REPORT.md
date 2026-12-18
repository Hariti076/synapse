# SYNAPSE Warm Luxury — Landing + Agent Console Preview

**Date:** 2026-12-18  
**Checkpoint:** `checkpoint-pre-warm-luxury` @ `c475e65`  
**Scope:** Landing Page + Agent Console only (plus shared tokens/shell required for Console)  
**Status:** STOPPED for visual approval — remaining routes not redesigned yet  
**Push/deploy:** Not performed

---

## Palette applied

| Token | Hex | Usage |
|---|---|---|
| Warm Ivory | `#F8F5EF` | Dominant background |
| Champagne Beige | `#E6DCCD` | Secondary surfaces |
| Muted Taupe | `#B7A18C` | Soft chrome / secondary |
| Deep Burgundy | `#762E40` | Primary actions, sidebar, neural core |
| Espresso | `#292421` | Readable typography |
| Supporting White | `#FFFCF8` | Cards / inputs |

Previous teal / pink / pastel / indigo branding removed from the design system.

---

## Typography

| Context | Face |
|---|---|
| Landing display / wordmark | Playfair Display |
| App headings | Manrope |
| Body / nav / forms | Inter |
| Technical logs | JetBrains Mono |

---

## What was redesigned

1. **Landing** — editorial ivory hero, asymmetrical layout, Playfair wordmark + headline, burgundy CTAs, burgundy neural core, scroll-triggered workflow storytelling  
2. **Agent Console** — ivory workspace, mission input primary, structured activity/evidence/approval/learning, burgundy neural state viz  
3. **AppShell** — deep burgundy sidebar with ivory nav (required for Console workspace look)  
4. **Shared primitives** — Button, Badge, Input, Spinner, NeuralCore, NeuralBackground, design tokens, global CSS, fonts  

**Not redesigned yet (awaiting approval):** Overview, Memory Vault, Incidents, Preflight, Graph, Handover, Learning Lab layout, Settings, Sign In/Sign Up (they inherit new tokens only; Learning Lab chart colors were minimally updated so TypeScript build passes).

---

## Screenshots

Folder: `docs/ui-redesign-2026/warm-luxury-preview/`

| Page | 1440 | 1280 | 768 | 390 |
|---|---|---|---|---|
| Landing | ✓ | ✓ | ✓ | ✓ |
| Agent Console | ✓ | ✓ | ✓ | ✓ |

---

## Verification (this preview stage)

| Check | Result |
|---|---|
| Frontend production build | Success |
| Vitest | 1 passed |
| Playwright preview harness | 4 passed (8 screenshots) |
| Backend pytest | 27 passed |
| Backend health (reused) | `ok`, Hindsight + Groq configured |
| Mock / fake agent data | None introduced |

---

## Local URLs

- Landing: http://127.0.0.1:5173/
- Agent Console: http://127.0.0.1:5173/app
- API health: http://127.0.0.1:8000/api/settings/health

---

## Approval gate

Please review the Landing and Agent Console screenshots (especially `landing-1440.png` and `agent-console-1440.png`).

Reply with approval or change requests.  
**Only after your approval** will Warm Luxury be extended to the remaining routes.
