# Design: Wayfinding Lines

Every folder is a line with its own colour, like a transit map. The shell is a charcoal sign panel; the work happens on an off-white ground.

All values live as CSS custom properties at the top of `app/globals.css`. Use those, never raw colours.

## Colour

| Token | Value | Use |
|---|---|---|
| `--ink` | #16181d | Header, sidebar, phone tab bar, toast |
| `--ink-2` / `--ink-3` | #252932 / #323743 | Hover / selected on the shell |
| `--on-ink` / `--on-ink-muted` | #fff / #b8bcc6 | Text on the shell (muted is 9.4:1) |
| `--ground` | #f5f5f2 | Page background |
| `--surface` / `--surface-2` | #fff / #fafaf8 | Rows, panels / their hover |
| `--text` / `--muted` | #16181d / #5a5e67 | Body / secondary (6.3:1 on white) |
| `--border` / `--border-strong` | #dddcd5 / #b5b4ac | Dividers / inputs and chips |
| `--accent` | #2563eb | Primary button, focus ring, links. Only one accent. |
| `--danger`, `--ok`, `--warn` | #c0262d, #18794e, #9a6700 | States |

**Line colours:** 12 flat colours in `LINES` (`app/page.js`), picked by a hash of the folder name, so a folder has the same colour on every device. Shown only as a dot (`.line`) next to the folder name: sidebar, row tag, page heading, folder picker. Never as a side bar on a box, never as a fill behind text.

## Type

Poppins (weights 400, 600, 700), loaded with `next/font` as `--font-sign`. Scale 1.2: 12 / 14 / 16 / 20 / 24 / 28 (`--t1`…`--t6`). Weights 400, 600, 700. Tabular numerals everywhere (counts, clocks). Monospace only inside note code blocks.

## Shapes and depth

Radius 8px on controls, 10px on containers, 12px on floating panels. Boxes get a border **or** a shadow, never both: rows and lists are bordered and flat; only floating things (panels, toast, phone action menu, Add button) get `--shadow-float`. No blur, glass, gradients or glow.

## Layout

- Desktop: 60px charcoal header (brand, search with `/` shortcut, blue Add link, account button with sync status as text), 252px charcoal sidebar (views, then folders with dot, name, count; drag or Alt+Up/Down to reorder), main column max 1080px.
- Home: greeting h1 with time and date on one line, Frequently used tiles, Recently saved rows, world clocks; one framed Unsplash photo at 720px wide on screens over 1100px only.
- Phone (≤760px): sidebar hidden, folder chosen with a native select, bottom tab bar (Home, Links, To-do, Notes), blue Add button, row actions behind "more", panels become bottom sheets, inputs 16px so iOS doesn't zoom.

## States

Every control has hover, `:focus-visible` (2px accent outline), active and disabled. Loading: skeleton rows, spinning sync icon, "Signing in…" style labels. Empty states say what to do next and offer the button. Errors are `role="alert"` and in words. Destructive actions never ask "are you sure?": they happen and the toast offers Undo for 10 s (held while hovered or focused).

## Motion

Short and functional: panel and sheet entrance (220ms, ease-out), toast slide, button press scale, skeleton shimmer, photo fade. Under `prefers-reduced-motion` all movement and spinning stops (fades stay) and the photo slideshow starts paused.
