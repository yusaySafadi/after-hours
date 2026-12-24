---
status: accepted, amended 2026-12-24
---

# No UI kit for now

We considered shadcn/ui (Tailwind plus Radix) and decided against a UI kit for now. The walking skeleton is two buttons, a badge and a footer, so a kit would bring Tailwind, Radix and copied component files to replace almost nothing. Its defaults would also fight the Night sky look (ADR 0008) and need restyling anyway. The bigger risk is the build CSP (ADR 0007): it allows styles only from same-origin files, and some headless libraries inject `<style>` tags at runtime. A static GitHub Pages site cannot use nonces to allow them.

## Consequences

Components are hand-written in plain CSS. When a ticket needs a widget that is hard to make accessible by hand, we add that single headless primitive rather than a whole kit, and only after it passes the gate below.

## Amendment: measured, 2026-12-24

We audited React Aria Components, Base UI, Radix and native HTML against our components and the build CSP. The decision stands: no library today.

### What we measured

Sizes are minified, gzipped and tree-shaken, with React external (esbuild 0.28.2, so treat them as within about 10 percent of a Vite build). Versions tested: `react-aria-components` 1.23.0 (with `react-aria` 3.54.0), `@base-ui/react` 1.10.0, and the Radix packages `@radix-ui/react-tooltip` 1.5.1, `@radix-ui/react-collapsible` 1.2.6, `@radix-ui/react-toggle-group` 1.2.6, `@radix-ui/react-dialog` 1.3.6 and `@radix-ui/react-select` 2.5.1, all on React 19.3.1. The CSP results below hold for these versions only.

| Primitive | React Aria Components 1.23.0 | Base UI 1.10.0 | Radix |
|---|---|---|---|
| Tooltip | 14.0 kB | 33.9 kB | 21.8 kB |
| Disclosure or Collapsible | 7.2 kB | 7.8 kB | 5.5 kB |
| Toggle group | 16.7 kB | 9.3 kB | 9.1 kB |
| Dialog | 23.2 kB | 24.8 kB | 17.9 kB |
| Select | 59.0 kB | 54.7 kB | 36.2 kB |

Our two bundles together are about 119 kB of the 150 kB budget (ADR 0011), so one library tooltip would use most of what is left.

Each primitive was rendered in Chromium under the exact build CSP:

- **React Aria Components:** any pressable (Button, ToggleButton, Disclosure trigger) injects a `<style>` element on first mount (`usePress`). It expects a nonce, which we cannot serve. Blocked.
- **Radix:** Tooltip, Collapsible and Toggle group are clean. Dialog (through `react-remove-scroll` and `react-style-singleton`) and Select (a literal `<style>` in its viewport) violate the policy. This answers the "we believe" in the first version of this record.
- **Base UI:** Tooltip, Collapsible and Dialog are clean. Select, ScrollArea and PasswordField inject styles unless wrapped in `CSPProvider disableStyleElements`, which we tested clean.

All three support React 19.

### Native first

Use the platform before any library: `<details>` for disclosures, `<select>` for choices, `<dialog>` for a modal sheet, history or hash routes for a phone list-to-detail flow, and a small hand-written tooltip for the heatmap (cells already carry full labels). We keep the hand-written heatmap grid (no library has a two-dimensional grid that fits) and the intro carousel (none of the three ships one).

### The gate for adding a primitive

All four must hold, checked in this order:

1. A Playwright test under the strict build CSP mounts the primitive and exercises it in every state that can add styles (opened, closed, scrolled, on a touch device), and records zero policy violations. The existing no-violation tests only import an export and show the results, so passing them is not enough, and neither is reading the source.
2. It fits the budget with at least 3 kB to spare.
3. It fixes a keyboard or touch behaviour we have a failing test for and cannot fix in about 50 lines.
4. It injects no `<style>`, or ships a switch that turns injection off.

If one is ever needed, try in this order: Radix per-package primitives (Tooltip, Collapsible, Toggle group), then Base UI with `CSPProvider disableStyleElements`, then the `@react-aria/*` hooks packages rather than React Aria Components.

### Arguments against this decision

- Accessibility gaps build up with every hand-made widget, and libraries are tested on screen readers and platforms that one maintainer cannot match. Our heatmap and intro already have small gaps, and we have not run a real screen reader yet.
- Mobile edge cases (iOS pointer quirks, scroll lock, long press) are where hand-written code fails. If the phone layout grows sheets or drag gestures, we would rebuild part of what these libraries already solve.
- Single primitives are not expensive. An animated disclosure from Radix costs 5.5 kB; native `<details>` gives up easy height animation.
- The CSP findings are tied to today's versions. Upstream may add a way to turn injection off.

### Revisit when

- a real screen-reader or device test finds a problem that takes more than about 50 lines to fix,
- an overlay we cannot build on `<dialog>` is planned (popover filter, menu, combobox),
- the bundles reach 140 kB gzipped,
- React Aria removes its style injection, or Radix moves its scroll lock to CSSOM styles,
- the site moves to a host that can serve a CSP header with nonces, or
- the phone layout needs drag gestures or long press.
