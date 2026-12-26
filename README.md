# OrbitNib

[简体中文](README.zh-CN.md)  ·  [When does the pen retrace its steps? ↗](https://lttlin.github.io/OrbitNib/)

![Two-axis harmonograph](docs/preview.png)

<details>
<summary>View the worked example</summary>

![A turquoise curve drawn over a pinned pink knot, with both strokes visible](docs/practice.png)

</details>

A 5∶3 knot loosens into ribbons as the pen loses energy. Double-click `index.html` to try it offline. No installation or server is needed.

## Follow the pen

1. The page opens on the full curve. Choose **Play** to start at the beginning, then **Pause** to inspect the tip. Play resumes from there. Once the curve is complete, Play starts a new pass.
2. Drag **Drawing progress** to any point. With the slider focused, the arrow keys move by 0.1 percentage points, Space plays or pauses, Home returns to the start and End shows the whole curve. The **To start** and **Show all** buttons also stop playback.
3. Try **Bloom** or adjust a dial. The drawing pauses at the same percentage so you can compare shapes. At 0% the pen returns to the start and checked bases stay visible.
4. Choose **Save current path as SVG** to capture the drawn segment, or **Save full curve as SVG** at any time. With bases pinned, these two options appear under **Current stroke only · SVG**.

Playback starts only on request. Hiding the page or turning on reduced motion pauses it. With reduced motion enabled, you can still step through the drawing or explicitly choose Play.

## Draw over a pinned stroke

1. Choose **Knot**, set progress to **12.5%** and choose **Pin stroke as a base**. This pauses playback and freezes exactly that segment. The pen stays at 12.5%, so the two strokes initially overlap.
2. Choose **Bloom**, set decay to **0** and progress to **37.5%**. The pink knot stays fixed while the new curve changes. Use the checkbox next to **5∶3 · 12.5%** to compare the two views. You can keep up to three bases plus the current stroke. An empty stroke or one already pinned cannot be pinned again.
3. Choose **Restore** on the knot to bring its settings and progress back to the pen. Change the phase and choose **Update** to replace that base, or **Pin as a new base** to keep both versions if a slot is free. Either choice returns the pen to the bloom.
4. **Undo** before updating returns to the bloom without saving the edit. **Undo** after updating restores the old base. The × button removes a base and also offers an undo.

**Save visible strokes as SVG** writes `orbit-nib-layers.svg`. The count shows how many paths will be saved. Checked bases appear in pin order, followed by the current segment. To export just the checked bases, move progress to 0%. If no paths are visible, this export is disabled.

For a single stroke, **Up to here** saves `orbit-nib-37.5pct.svg` in this example. **Full stroke** saves `orbit-nib.svg` even at 0%. All three exports preserve the dark background and editable gradient paths without the pen tip or controls. Pinning and editing last only until the page is reloaded.

## When does the pen retrace its steps?

1. Choose **Knot**, set decay to zero and move to 50%.
2. Compare 5∶3 with 10∶6. Both simplify to 5∶3 in the footer. At 10∶6 the pen has already completed one pass halfway through the base cycle.
3. Increase decay and compare how tightly the curves wind inward.

## Change the symmetry

With both frequencies at one and decay at zero, slide phase from 0° to 90°.

The pen follows x = sin(at + φ) and y = sin(bt), scaled by the same exponential envelope. Play with the phase while the ratio stays still.

### Why do the lines spiral inward?

Each coordinate is scaled by exp(−t × decay / 580). The preview draws 18 base cycles with decay, or one without it. Progress follows elapsed oscillator time. At 50% with decay, the pen has traced nine cycles. Each cycle has 880 steps, and the pen position between steps is calculated directly from the equations.

## Language and privacy

The language menu supports English, 简体中文, 繁體中文, 日本語, 한국어 and Español. **Auto** follows your browser’s preferred languages and falls back to English. Selecting a language preserves the drawing and playback. Only the manual choice is stored locally under `orbitnib.language.v1`. Auto removes it. If storage is unavailable, the choice still works on the open page.

Drawing and SVG creation happen entirely in the browser. Nothing is uploaded.

## Run and test

Open `index.html` directly in a browser. With Node.js 22 or newer, run `npm test` for the curve, playback, stroke editing, SVG and language tests and `npm run build` for a standalone static copy in `dist/`. No package installation is needed.

Inspiration · [d3/d3](https://github.com/d3/d3). The implementation and sample data here are independent.

[Walkthrough](https://lttlin.github.io/tools/orbitnib/) · [MIT](LICENSE)
