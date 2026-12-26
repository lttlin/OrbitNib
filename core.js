'use strict'

function gcd(a, b) {
  return b ? gcd(b, a % b) : a
}

function createTrace({ x, y, phase, loss }) {
  const cycles = loss ? 18 : 1
  const perCycle = 880
  const steps = perCycle * cycles
  const angle = (phase * Math.PI) / 180

  function point(step) {
    const t = (step * Math.PI * 2) / perCycle
    const r = Math.exp((-t * loss) / 580)
    return [
      (440 + 375 * r * Math.sin(x * t + angle)).toFixed(2),
      (305 + 269 * r * Math.sin(y * t)).toFixed(2),
    ]
  }

  // Index the original samples once. Progress measures oscillator time, not
  // distance along the line, which varies with both speed and decay.
  const ends = new Uint32Array(steps + 1)
  let path = ''
  for (let i = 0; i <= steps; i++) {
    path += (i ? 'L' : 'M') + point(i).join(' ')
    ends[i] = path.length
  }

  function at(percent) {
    const step = (steps * Math.max(0, Math.min(100, percent))) / 100
    const tip = point(step)
    if (step === 0) return { d: '', tip }
    const index = Math.floor(step)
    const prefix = path.slice(0, ends[index])
    // Evaluate the exact endpoint even between two stored samples.
    return { d: step === index ? prefix : prefix + 'L' + tip.join(' '), tip }
  }

  return { cycles, path, at }
}

function playbackState(percent, playing) {
  if (playing) return 'playing'
  if (percent === 100) return 'complete'
  return percent === 0 ? 'ready' : 'paused'
}

function playbackProgress(start, elapsedMs, cycles) {
  const duration = Math.max(5000, cycles * 1000)
  const percent = start + (100 * Math.max(0, elapsedMs)) / duration
  return Math.min(100, Math.round(percent * 10) / 10)
}

// Slot 0 is the live pen. A pinned stroke keeps its slot (and ink) when
// another stroke is hidden or removed. The array order is the paint order.
const inks = [
  ['#fff3b0', '#58eace', '#66a8ff'],
  ['#ffbc92', '#ff8298', '#df73c6'],
  ['#acbcff', '#b698ff', '#f2acff'],
  ['#fff0a1', '#ffc25c', '#ff8c55'],
]

function snapshot({ x, y, phase, loss, progress, d }) {
  return { x, y, phase, loss, progress, d }
}

class StrokeStack {
  layers = []
  lastAction = null

  get visible() {
    return this.layers.filter((layer) => layer.visible)
  }

  pinState(stroke) {
    if (!stroke.d || stroke.progress <= 0) return 'pinEmpty'
    const same = (layer) => layer.x === stroke.x && layer.y === stroke.y &&
      layer.phase === stroke.phase && layer.loss === stroke.loss && layer.progress === stroke.progress
    if (this.layers.some(same)) return 'pinned'
    if (this.layers.length >= inks.length - 1) return 'pinLimit'
    return 'pin'
  }

  pin(stroke) {
    if (this.pinState(stroke) !== 'pin') return
    const slot = inks.findIndex((_, i) => i > 0 && !this.layers.some((layer) => layer.slot === i))
    const previous = this.lastAction?.previous
    this.layers.push({ ...snapshot(stroke), slot, visible: true })
    this.lastAction = null
    return previous
  }

  // Restoring a copy leaves the reference intact and makes the previous
  // pen settings recoverable, including a pen still at the starting point.
  restore(layer, current) {
    const previous = this.lastAction?.type === 'restored'
      ? this.lastAction.previous : snapshot(current)
    this.lastAction = { type: 'restored', layer, previous }
    const { x, y, phase, loss, progress } = layer
    return { x, y, phase, loss, progress }
  }

  canUpdate(stroke) {
    if (this.lastAction?.type !== 'restored') return false
    const state = this.pinState(stroke)
    return state === 'pin' || state === 'pinLimit'
  }

  // Replace the geometry in place, without changing paint order or visibility.
  update(stroke) {
    if (!this.canUpdate(stroke)) return
    const { layer, previous } = this.lastAction
    this.lastAction = { type: 'updated', layer, original: snapshot(layer) }
    Object.assign(layer, snapshot(stroke))
    return previous
  }

  remove(layer) {
    const index = this.layers.indexOf(layer)
    if (index < 0) return
    this.layers.splice(index, 1)
    const editing = this.lastAction?.type === 'restored' ? this.lastAction : null
    this.lastAction = { type: 'removed', layer, index, editing }
  }

  undo() {
    const action = this.lastAction
    this.lastAction = null
    if (!action) return
    if (action.type === 'restored') return action.previous
    if (action.type === 'updated') Object.assign(action.layer, action.original)
    if (action.type === 'removed') {
      this.layers.splice(action.index, 0, action.layer)
      this.lastAction = action.editing
    }
  }
}

function strokeWidth(loss) {
  return loss ? 1.38 : 2.8
}

// Only internally sampled coordinates and fixed ink slots enter the markup.
// The preview adds a pen outside this group. Saved artwork has no guides.
function artwork(strokes) {
  const gradients = []
  const paths = []
  for (const { slot = 0, d, loss } of strokes) {
    const id = slot ? 'base-' + slot : 'line'
    const ink = slot ? 'ink-' + id : 'ink'
    const [start, middle, end] = inks[slot]
    gradients.push(
      `<linearGradient id="${ink}" gradientUnits="userSpaceOnUse" x1="65" y1="36" x2="815" y2="574">` +
      `<stop stop-color="${start}"/><stop offset=".5" stop-color="${middle}"/>` +
      `<stop offset="1" stop-color="${end}"/></linearGradient>`,
    )
    paths.push(
      `<path id="${id}" fill="none" stroke="url(#${ink})" stroke-width="${strokeWidth(loss)}"` +
      ` stroke-opacity="${slot ? 0.7 : 1}" d="${d}"/>`,
    )
  }
  return '<defs>' + gradients.join('') + '</defs>' +
    '<rect width="880" height="610" fill="#0b2125"/>' + paths.join('')
}

function exportSvg(mode, stack, stroke, fullPath) {
  const strokes = mode === 'visible' ? stack.visible : []
  if (mode === 'full') strokes.push({ ...stroke, d: fullPath })
  else if (stroke.progress) strokes.push(stroke)
  if (!strokes.length) return ''
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 610">' +
    artwork(strokes) + '</svg>'
}

if (typeof module !== 'undefined')
  module.exports = {
    gcd, createTrace, playbackState, playbackProgress,
    StrokeStack, artwork, exportSvg,
  }
