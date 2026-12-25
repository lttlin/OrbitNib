# OrbitNib

[简体中文](README.zh-CN.md)  ·  [When does the pen retrace its steps? ↗](https://lttlin.github.io/OrbitNib/)

![Two-axis harmonograph](docs/preview.png)

A 5∶3 knot loosens into ribbons as the pen loses energy.

## When does the pen retrace its steps?

1. Choose Knot and set decay to zero.
2. Compare 5∶3 with 10∶6. Watch the simplified ratio.
3. Increase decay and compare how tightly the curves wind inward.

## Change the symmetry

With both frequencies at one and decay at zero, slide phase from 0° to 90°.

The pen follows x = sin(at + φ) and y = sin(bt), scaled by the same exponential envelope. Play with the phase while the ratio stays still.

### Why do the lines spiral inward?

Each coordinate is a sine wave multiplied by a decaying amplitude. Zero decay keeps the amplitude fixed. The preview draws 18 cycles with decay, or one base cycle without it.

## Run and test

Open \`index.html\` directly in a browser. With Node.js 22 or newer, run \`npm test\` for the core logic and \`npm run build\` for a static copy in \`dist/\`. No package installation is needed.

Inspiration · [d3/d3](https://github.com/d3/d3). The implementation and sample data here are independent.

[Walkthrough](https://lttlin.github.io/tools/orbitnib/) · [MIT](LICENSE)
