# AR Ski Goggles — UI design system

Source of truth: Figma file `X2XCulxQD5ExjGTJtFdE64` ("AR Ski Goggles Design").
Tokens come from the file's variables and local styles; components come from the `component` section (node `214:995`).

No build step: plain ES modules + CSS, the same as the WebXR app at the repo root.

```
ui/
  ds.css                  ← single entry: link this one file
  tokens/tokens.css       ← every Figma variable as a CSS custom property
  styles/text.css         ← Figma text styles   → .text-heading-1 … .text-caption-strong
  styles/effects.css      ← Figma effect styles → --shadow-*, --inner-shadow-*, --blur-*, .shadow-* …
  styles/icon.css         ← .icon .icon--<name> (mask, colour = currentColor)
  styles/base.css         ← tiny reset for .ds-* components
  icons/*.svg             ← 15 icons exported from Figma (214:797)
  components/<name>.js    ← export function <Name>(props) → HTMLElement
  components/<name>.css   ← styles for .ds-<name>, tokens only
  gallery.html            ← every component in its Figma variant layout (?only=<slug> for one)
  gallery/sections/<slug>.js
```

## Tokens

| Figma collection | CSS names | Example |
|---|---|---|
| Color (semantic, mode AR) | `--color-bg-*`, `--color-text-*`, `--color-status-*` | `--color-bg-container`, `--color-text-on-selected` |
| Color Primitive | `--<hue>-<step>`, `--base-white/black`, `--white-alpha-N`, `--black-alpha-N`, `--ink`, `--ink-alpha-80` | `--blue-600`, `--white-alpha-20` |
| AR HUD | `--hud-*` | `--hud-cyan`, `--hud-amber` |
| Size | `--space-*`, `--radius-*`, `--blur-100`, `--depth-*`, `--stroke-*`, `--icon-small/medium/large` | `--space-300`, `--radius-full` |
| Typography | `--font-family-base`, `--font-weight-*`, `--font-size-*`, `--line-height-*` | `--font-size-heading-3` |

Names are exactly each variable's WEB code syntax in Figma (fixed in Figma on 2026-12-03; AR HUD variables got `--hud-*`).

## Rules for components

1. **Tokens only.** Every colour, spacing, radius, font, shadow and blur in component CSS is a `var(--…)` from `tokens.css` / `effects.css`. The only literals allowed are the fixed component dimensions that Figma itself hard-codes (e.g. `min-height: 60px`, `width: 520px`), and `0`.
2. **Typography = text style classes.** Use `.text-body`, `.text-heading-3`, `.text-caption-strong`… on the text element; don't redeclare font properties in component CSS. Colour comes from the component CSS.
3. **Variants = `data-*` attributes**, named after the Figma variant property in lower case: `data-state="focused"`, `data-size="small"`, `data-level="high"`. Sizes may use a BEM modifier class (`ds-button--small`).
4. **Focus is shown by inverting the fill** (`--color-bg-selected` + `--color-text-on-selected`), never a border.
5. **Compose existing components** instead of re-implementing them: `Button`, `IconButton`, `Icon`, `InfoChip`, `TextStack`, `StatusDot` (tones: available · warning · caution (hud/orange) · danger · offline), `TranscriptLine`.
6. **Icons** come only from `ui/icons/` through `Icon({ name, size })`. Colour follows `currentColor`.
7. Class names: `.ds-<component>`, elements `.ds-<component>__<part>`.
8. Each component's JS has a JSDoc header giving the Figma node id and the props.

## Notes

- Font: Inter 3.19 (static, via jsDelivr/fontsource), which is the version Figma renders. Google Fonts' Inter 4 sets slightly narrower.
- Status Bar values use `main/Heading 3` (it replaced the external SDS "Heading" style, matching all 37 storyboard instances).
- Severity → dot colour lives in `SEVERITY_TONE` (`components/severity-selector.js`) and is shared by Severity Selector and Report Card.
- `Attachment` / `Actions` (photo + quote, two-button row) are exported from `voice-note.js` and reused by Report Card.
