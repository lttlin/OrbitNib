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

if (typeof module !== 'undefined')
  module.exports = { gcd, createTrace, playbackState, playbackProgress }
