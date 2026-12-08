# Science Sims UI Style Guide

This guide defines the shared design language for all interactive simulations. Use `base.css` as the first stylesheet on every page, then add a small per-project CSS for layout specifics.

---

## 1) Design Tokens

- Dark theme by default, light via `[data-theme="light"]`.
- Colors come from CSS variables. Do not hard-code hex values in features.
- Accent is a gradient defined by `--accent-1` and `--accent-2` in base.css.
- Spacing scale: 8, 12, 16, 24, 32 px as `--space-*`.
- Radii: `--radius-1/2/3`. Shadow: `--shadow-1`, `--shadow-inset`.
- Typography: Inter/system stack. Sizes `--h1`, `--h2`, `--text`, `--text-sm`.

If you need a variant, introduce a **new token** in your project CSS and map it to these roots, rather than introducing raw values.

**Note on CSS Variables:** In rare cases where CSS variables don't resolve correctly (browser/specificity issues), use explicit hex values as fallback: `color: #e5e7eb` instead of `color: var(--text)`.

---

## 2) Page Skeleton

```html
<body>
  <header class="header container">
    <h1 class="header__title">Simulation Title</h1>
    <p class="header__subtitle">One-line context.</p>
  </header>

  <main class="container grid-2">
    <section class="panel">
      <h2 class="panel__title">Controls</h2>
      <form class="form">
        <div class="control">
          <div class="control__row">
            <label class="control__label" for="speed">Speed</label>
            <span class="control__value" id="speedValue">12.0 km/s</span>
          </div>
          <input id="speed" type="range" />
        </div>
        <!-- more controls -->
        <div class="row mt-2">
          <button class="btn btn--primary" type="button">Run</button>
          <button class="btn btn--secondary" type="button">Reset</button>
        </div>
      </form>
    </section>

    <section class="viz panel">
      <h2 class="panel__title">Visualization</h2>
      <canvas id="viewport"></canvas>
    </section>
  </main>

  <footer class="footer container">© Your Lab</footer>
</body>
```

**Note:** Panel titles (`.panel__title`) are optional. For simpler layouts where context is clear, omit them:
```html
<section class="panel">
  <form class="form">
    <!-- controls directly without title -->
  </form>
</section>
```

---

## 3) Control Groups

For organizing related controls (e.g., "Launch Parameters", "View Settings"), use `.control-group`:

```html
<form class="form">
  <div class="control-group">
    <h3 class="control-group__label">Launch Parameters</h3>
    <div class="control">...</div>
    <div class="control">...</div>
  </div>

  <div class="control-group">
    <h3 class="control-group__label">View Controls</h3>
    <div class="control">...</div>
  </div>
</form>
```

---

## 4) Technical Notes

**CSS Reset Caution:**
⚠️ Avoid `color: inherit` in the CSS reset for buttons/inputs. It can cause unexpected inheritance issues where elements pick up colors from parent containers. Let components define their own colors explicitly.

Good:
```css
button, input, select { font: inherit; }
```

Avoid:
```css
button, input, select { font: inherit; color: inherit; }
```

---

## 5) Project-Specific CSS

Each simulation should have its own minimal `styles.css` containing **only** simulation-specific styles:
- Canvas-specific backgrounds
- Custom visualization styling
- Unique layout adjustments

All shared components (buttons, sliders, panels, control groups) should use `base.css` classes.

