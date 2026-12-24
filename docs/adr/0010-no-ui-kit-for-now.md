---
status: accepted
---

# No UI kit for now

We considered shadcn/ui (Tailwind plus Radix) and decided against a UI kit for now. The walking skeleton is two buttons, a badge and a footer, so a kit would bring Tailwind, Radix and copied component files to replace almost nothing. Its defaults would also fight the Night sky look (ADR 0008) and need restyling anyway. The bigger risk is the build CSP (ADR 0007): it allows styles only from same-origin files, and some Radix pieces inject `<style>` tags at runtime (we believe the dialog scroll lock does, not yet tested here). A static GitHub Pages site cannot use nonces to allow them.

## Consequences

Components are hand-written in plain CSS. When a ticket needs a widget that is hard to make accessible by hand, such as a dialog, tabs, a combobox or a tooltip, we add that single headless primitive (Radix or React Aria) rather than a whole kit, and only after it passes the Playwright tests against the strict build CSP.
