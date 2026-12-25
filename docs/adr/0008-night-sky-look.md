# The look is Night sky, and glow only marks what the screen is about

We compared three looks on the same two screens with made-up data: Night sky (deep indigo, one soft pink accent, thin geometric numbers), Quiet ledger (light, serif, document-like) and Poster (flat magenta, giant cropped type). The owner chose Night sky because it fits a reflective look back at one's own nights. Quiet ledger felt too formal to spend time in, and Poster too loud, with a star view that was hard to read. Two parts of Quiet ledger are kept: the written-out formula and the ranked table, which belong in the desktop panel that explains each number.

Glow is used only to mark the things the current screen is about, such as the conversations that began with "hey". Nothing glows as decoration, and only one set of things glows at a time. This keeps the atmosphere without the "glow on everything" anti-pattern.

The interface may borrow general messaging patterns such as chat bubbles, but never Grindr's name styling, logo, colours or layout. It must not look official, and After Hours stays independent of the platforms it reads.

## Consequences

The neon signage look of the first prototype is retired. The three prototypes stay in `spike/src/prototype-look/` as a reference and move to a throwaway branch once the repo exists.

## Amendment: surface tints, 2026-12-24

Depth stays flat: no shadows and no gradients on interface elements. Two surface tints are added so panels can be colour fields instead of outlined boxes: a panel tint (`#1c1838`, the heatmap, the conversation detail, open forms and selected rows) and a raised tint (`#2a2450`, hover, tooltips, pressed toggles and bar tracks). The dim text colour is lightened from `#8c86ad` to `#a8a2c8` so it keeps at least 4.5:1 on both tints. Pink stays the only accent and now also marks the one peak or hovered bar; every other bar is a muted violet.

## Amendment: heatmap contrast, 2026-12-25

The heatmap steps are mixes of pink into the sky colour at 0, 20, 40, 60, 80 and 100%. On the panel tint the three lowest steps measure 1.11, 1.35 and 2.32 to 1, below the 3:1 that WCAG 1.4.11 asks of graphics. Raising them would need at least a 50% mix for the first coloured step and an outline for the empty one, which flattens the quiet hours the look depends on. We keep the steps. The "Show as a table" view under the heatmap is the equivalent: it gives every count as text, reachable by keyboard and read by screen readers, so no number depends on telling two tints apart. The heatmap may not drop that view while these steps stay below 3:1.
