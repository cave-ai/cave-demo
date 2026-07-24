---
name: Cave
description: Ember-lit technical editorial slides using Cave's charcoal, bone, and orange landing-page identity.
mode: dark
---

# Cave

## Palette

| Role          | Value     | Notes                                      |
| ------------- | --------- | ------------------------------------------ |
| bg            | `#0a0705` | charcoal page background                   |
| surface       | `#17100b` | soot panels and inset surfaces             |
| text          | `#f1dec0` | bone primary copy                          |
| muted         | `#d8c4a4` | ash secondary copy and metadata            |
| accent        | `#f19a4b` | ember logo, eyebrows, rules, key ideas     |
| accent-bright | `#ffc678` | highlighted words and active emphasis      |
| accent-deep   | `#b95d2e` | ochre borders, quiet accents, depth        |
| stone         | `#715b45` | subdued dividers and structural decoration |
| ink           | `#1b0d06` | dark copy on ember or bone surfaces        |

## Typography

- Display font: `"Pxlvetica", "Source Code Pro", ui-monospace, monospace` — weight 400; tight, pixel-sharp headlines matching the landing page.
- Body font: `"Source Sans 3", ui-sans-serif, system-ui, sans-serif` — weight 400 for prose and 600 for emphasis.
- Mono font: `"Source Code Pro", "SF Mono", ui-monospace, Menlo, monospace` — diagrams, labels, and technical notation.
- Type-scale overrides:
  - Hero title: 152 px with 0.92 line-height and `-0.045em` tracking.
  - Page heading: 72 px with 1.02 line-height.
  - Body text: 38 px with 1.5 line-height.
  - Caption / eyebrow: 24 px.

## Layout

- Canvas: fixed 1920 × 1080.
- Content padding: 132 px from the horizontal edges; 112 px from the vertical edges.
- Alignment: left-aligned editorial composition with a strong vertical reading axis.
- Grid: use a 12-column mental grid, but show structure through fine ember/stone rules instead of visible card chrome.
- Keep silhouettes square-edged. Use 1 px rules, clipped corner details, and open negative space rather than rounded cards.
- A soft ember halo or sparse grain may sit behind a focal idea; never let texture compete with copy.

## Fixed components

These are paste-ready. Copy them verbatim into a slide that uses this theme.

### Cave mark

```tsx
const CaveMark = ({ size = 48 }: { size?: number }) => (
  <svg
    aria-hidden="true"
    height={size}
    viewBox="0 0 48 48"
    width={size}
  >
    <path
      d="M8 38 12 18 18 7l5 9 5-12 9 15 3 19H28l-4-9-4 9Z"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3"
    />
    <path d="m19 38 5-10 5 10" fill="currentColor" />
  </svg>
);
```

### Title

```tsx
const Title = ({ children }: { children: React.ReactNode }) => (
  <h1
    style={{
      color: "#f1dec0",
      fontFamily:
        '"Pxlvetica", "Source Code Pro", ui-monospace, monospace',
      fontSize: 152,
      fontWeight: 400,
      letterSpacing: "-0.045em",
      lineHeight: 0.92,
      margin: 0,
      maxWidth: 1500,
      textShadow: "0 3px 0 #3b1c0e, 0 10px 34px #000",
    }}
  >
    {children}
  </h1>
);
```

### Footer

Pull the page number from `useSlidePageNumber()` — never hardcode `pageNum` / `total` props.

```tsx
import { useSlidePageNumber } from "@open-slide/core";

const Footer = () => {
  const { current, total } = useSlidePageNumber();
  return (
    <div
      style={{
        alignItems: "center",
        bottom: 50,
        color: "#d8c4a4",
        display: "flex",
        fontFamily:
          '"Pxlvetica", "Source Code Pro", ui-monospace, monospace',
        fontSize: 21,
        justifyContent: "space-between",
        left: 70,
        letterSpacing: "0.14em",
        position: "absolute",
        right: 70,
        textTransform: "uppercase",
      }}
    >
      <span style={{ alignItems: "center", color: "#f19a4b", display: "flex", gap: 12 }}>
        <CaveMark size={28} />
        Cave
      </span>
      <span>
        {String(current).padStart(2, "0")} / {String(total).padStart(2, "0")}
      </span>
    </div>
  );
};
```

### Eyebrow / accents

```tsx
const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <div
    style={{
      alignItems: "center",
      color: "#f19a4b",
      display: "flex",
      fontFamily:
        '"Pxlvetica", "Source Code Pro", ui-monospace, monospace',
      fontSize: 24,
      gap: 16,
      letterSpacing: "0.18em",
      textTransform: "uppercase",
    }}
  >
    <span style={{ background: "#f19a4b", display: "block", height: 2, width: 54 }} />
    {children}
  </div>
);
```

## Motion

- Philosophy: subtle. Cave should feel atmospheric but controlled: short dissolves and a 6 px rise, never theatrical movement.
- Use the same 180–220 ms rhythm across the deck. Reserve stepped reveals for arguments whose order matters.

```css
@keyframes caveFadeUp {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```

## Aesthetic

Cave is cave-lit technical editorial: near-black charcoal and soot establish depth, bone copy stays warm and readable, and ember orange behaves like torchlight—small, directional, and meaningful. The exact outlined Cave mark is the primary brand signature. Headlines are pixel-sharp and compact; body copy is calm and human. Prefer sparse diagrams, rules, coordinates, and layered planes over conventional SaaS cards. Avoid purple legacy accents, glossy gradients, pill-heavy UI, rounded marketing tiles, stock photography, decorative emoji, or orange used as a full-page wash more than once per deck.

## Example usage

```tsx
const Cover: Page = () => (
  <div
    style={{
      background:
        "radial-gradient(circle at 82% 28%, rgba(241,154,75,.14), transparent 32%), #0a0705",
      color: "#f1dec0",
      display: "flex",
      flexDirection: "column",
      height: "100%",
      justifyContent: "center",
      padding: "0 132px",
      position: "relative",
      width: "100%",
    }}
  >
    <div style={{ color: "#f19a4b", marginBottom: 42 }}>
      <CaveMark size={76} />
    </div>
    <Eyebrow>Collaboration, reframed</Eyebrow>
    <div style={{ marginTop: 34 }}>
      <Title>Move the human work up the stack.</Title>
    </div>
    <Footer />
  </div>
);
```
