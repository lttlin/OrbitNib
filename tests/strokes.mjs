import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'

const { StrokeStack, createTrace, artwork, exportSvg } = core
const knot = { x: 5, y: 3, phase: 68, loss: 9 }
const bloom = { x: 7, y: 8, phase: 90, loss: 4 }
const ribbon = { x: 3, y: 2, phase: 12, loss: 17 }

function stroke(params, progress) {
  return { ...params, progress, d: createTrace(params).at(progress).d }
}

function inspectSvg(svg) {
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 880 610">/)
  assert.match(svg, /<rect width="880" height="610" fill="#0b2125"\/>/)
  assert.match(svg, /<\/svg>$/)
  assert.doesNotMatch(svg, /<circle|<text|<script|<animate|id="pen"| d=""|aria-|NaN|undefined/)
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  const colors = [...svg.matchAll(/<linearGradient id="([^"]+)"/g)].map((m) => m[1])
  const paths = [...svg.matchAll(/<path [^>]+\/>/g)].map(([path]) => ({
    id: path.match(/ id="([^"]+)"/)[1],
    ink: path.match(/stroke="url\(#([^)]+)\)"/)[1],
    width: Number(path.match(/stroke-width="([^"]+)"/)[1]),
    d: path.match(/ d="([^"]+)"/)[1],
  }))
  assert.equal(ids.length, new Set(ids).size)
  assert.deepEqual(colors, paths.map((p) => p.ink))
  return paths
}

test('pinning freezes the exact segment and settings, including a fractional endpoint', () => {
  const stack = new StrokeStack()
  const pen = stroke(knot, 12.3)
  stack.pin(pen)
  const [base] = stack.layers
  Object.assign(pen, stroke(bloom, 89))
  assert.ok(base.d === createTrace(knot).at(12.3).d)
  assert.equal(base.progress, 12.3)
  assert.equal(base.phase, 68)
  assert.equal(base.loss, 9)
  assert.equal(base.visible, true)
  assert.equal(stack.pinState(pen), 'pin')
  assert.equal(stack.pinState(stroke(knot, 12.3)), 'pinned')
  stack.pin(stroke(knot, 12.3))
  assert.equal(stack.layers.length, 1)
})

test('restore recalls all dials and progress, keeps hidden bases hidden and can be undone', () => {
  const stack = new StrokeStack()
  stack.pin(stroke(knot, 12.5))
  const [base] = stack.layers
  base.visible = false
  const other = stroke(bloom, 0)
  const restored = stack.restore(base, other)
  assert.deepEqual(restored, { ...knot, progress: 12.5 })
  assert.ok(stroke(restored, restored.progress).d === base.d)
  assert.equal(stack.visible.length, 0)
  assert.equal(stack.lastAction.type, 'restored')
  stack.restore(base, stroke(restored, restored.progress))
  assert.deepEqual(stack.undo(), other)
  assert.equal(stack.undo(), undefined)
  assert.equal(stack.layers[0], base)
})

test('visible SVG matches the preview, in paint order, without a pen or unused definitions', () => {
  const stack = new StrokeStack()
  stack.pin(stroke(knot, 12.5))
  stack.pin(stroke(ribbon, 25))
  stack.layers[1].visible = false
  const pen = stroke({ ...bloom, loss: 0 }, 37.5)
  const svg = exportSvg('visible', stack, pen)
  assert.ok(svg.includes(artwork([...stack.visible, pen])))
  const paths = inspectSvg(svg)
  assert.deepEqual(paths.map(({ id, ink, width }) => [id, ink, width]), [
    ['base-1', 'ink-base-1', 1.38],
    ['line', 'ink', 2.8],
  ])
  assert.doesNotMatch(svg, /base-2/)
  assert.ok(paths[0].d === stack.layers[0].d)
  assert.ok(paths[0].d.endsWith('L552.81 88.99'))
  assert.ok(paths[1].d.endsWith('L174.83 305.00'))
  assert.deepEqual(paths.map((p) => p.d.split('L').length - 1), [1980, 330])
  assert.equal(stack.layers.length, 2)
})

test('both single-pen exports exclude every base and preserve the original gradient', () => {
  const stack = new StrokeStack()
  stack.pin(stroke(knot, 42))
  const pen = stroke(bloom, 37.5)
  const full = createTrace(bloom).path
  for (const mode of ['current', 'full']) {
    const svg = exportSvg(mode, stack, pen, full)
    const paths = inspectSvg(svg)
    assert.equal(paths.length, 1)
    assert.equal(paths[0].id, 'line')
    assert.ok(paths[0].d === (mode === 'current' ? pen.d : full))
    assert.match(svg, /#fff3b0.*#58eace.*#66a8ff/)
    assert.doesNotMatch(svg, /base-|#ff8298/)
  }
  assert.equal(pen.progress, 37.5)
})

test('zero progress cannot be pinned and never creates an empty path in SVG', () => {
  const stack = new StrokeStack()
  const empty = stroke(knot, 0)
  assert.equal(stack.pinState(empty), 'pinEmpty')
  stack.pin(empty)
  assert.equal(stack.layers.length, 0)
  assert.equal(exportSvg('visible', stack, empty), '')
  assert.equal(exportSvg('current', stack, empty), '')
  stack.pin(stroke(ribbon, 0.1))
  const svg = exportSvg('visible', stack, empty)
  assert.deepEqual(inspectSvg(svg).map((p) => p.id), ['base-1'])
  assert.equal(exportSvg('current', stack, empty), '')
  stack.layers[0].visible = false
  assert.equal(exportSvg('visible', stack, empty), '')
  const full = createTrace(knot).path
  const single = inspectSvg(exportSvg('full', stack, empty, full))
  assert.ok(single.length === 1 && single[0].d === full)
})

test('three bases keep distinct colors and order across removal, undo and slot reuse', () => {
  const stack = new StrokeStack()
  for (const params of [knot, bloom, ribbon]) stack.pin(stroke(params, 25))
  const fourth = stroke(knot, 50)
  assert.equal(stack.pinState(fourth), 'pinLimit')
  stack.pin(fourth)
  const original = exportSvg('visible', stack, fourth)
  assert.equal(inspectSvg(original).length, 4)
  const middle = stack.layers[1]
  middle.visible = false
  stack.remove(middle)
  assert.equal(stack.lastAction.type, 'removed')
  assert.deepEqual(stack.layers.map((l) => l.slot), [1, 3])
  stack.undo()
  assert.equal(stack.layers[1], middle)
  assert.equal(middle.visible, false)
  middle.visible = true
  assert.ok(exportSvg('visible', stack, fourth) === original)
  stack.remove(middle)
  stack.pin(fourth)
  assert.equal(stack.lastAction, null)
  const paths = inspectSvg(exportSvg('visible', stack, stroke(bloom, 0.1)))
  assert.deepEqual(paths.map((p) => p.id), ['base-1', 'base-3', 'base-2', 'line'])
})

test('editing a base returns the previous foreground, keeps its slot and can be undone', () => {
  const stack = new StrokeStack()
  for (const params of [knot, bloom, ribbon]) stack.pin(stroke(params, 12.5))
  const foreground = stroke({ ...bloom, loss: 0 }, 37.5)
  const original = exportSvg('visible', stack, foreground)
  const [base] = stack.layers
  stack.restore(base, foreground)
  assert.equal(stack.canUpdate(stroke(knot, 12.5)), false)
  assert.equal(stack.update(stroke(knot, 0)), undefined)
  assert.equal(stack.update(stroke(bloom, 12.5)), undefined)
  const edit = stroke({ ...knot, phase: 90, loss: 0 }, 62.3)
  assert.equal(stack.pinState(edit), 'pinLimit')
  assert.equal(stack.canUpdate(edit), true)
  const back = stack.update(edit)
  assert.ok(back.d === foreground.d)
  assert.equal(back.progress, 37.5)
  assert.equal(stack.lastAction.type, 'updated')
  assert.equal(stack.layers[0], base)
  assert.equal(base.phase, 90)
  const paths = inspectSvg(exportSvg('visible', stack, back))
  assert.equal(paths[0].ink, 'ink-base-1')
  assert.equal(paths[0].width, 2.8)
  assert.ok(paths[0].d === edit.d)
  assert.ok(paths[3].d === foreground.d)
  stack.undo()
  assert.ok(exportSvg('visible', stack, foreground) === original)
})

test('edits to a hidden base do not reveal it or change the foreground in the visible SVG', () => {
  const stack = new StrokeStack()
  stack.pin(stroke(knot, 33))
  const [base] = stack.layers
  base.visible = false
  const foreground = stroke(bloom, 44)
  const old = exportSvg('visible', stack, foreground)
  stack.restore(base, foreground)
  stack.update(stroke(ribbon, 18.3))
  assert.equal(stack.visible.length, 0)
  assert.ok(exportSvg('visible', stack, foreground) === old)
  base.visible = true
  stack.undo()
  assert.equal(base.visible, true)
  assert.equal(base.progress, 33)
})

test('save as a new base preserves both variants and returns the pen even after undoing a removal', () => {
  const stack = new StrokeStack()
  const foreground = stroke(bloom, 37.5)
  stack.pin(stroke(knot, 12.5))
  const [base] = stack.layers
  stack.restore(base, foreground)
  stack.remove(base)
  stack.undo()
  assert.equal(stack.lastAction.type, 'restored')
  const copy = stroke({ ...knot, phase: 45 }, 12.5)
  const back = stack.pin(copy)
  assert.ok(back.d === foreground.d)
  assert.deepEqual(stack.layers.map((layer) => layer.phase), [68, 45])
  assert.equal(stack.lastAction, null)
  assert.equal(inspectSvg(exportSvg('visible', stack, back)).length, 3)
})
