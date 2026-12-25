import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'
const { gcd, createTrace, playbackState, playbackProgress } = core

const knot = { x: 5, y: 3, phase: 68, loss: 9 }

test('OrbitNib · gcd reduces a retraced frequency ratio', () => {
  assert.equal(gcd(6, 9), 3)
  assert.equal(gcd(15, 7), 1)
  assert.equal(gcd(10, 6), 2)
  assert.equal(gcd(15, 15), 15)
})

test('zero decay traces one base cycle with the original coordinates', () => {
  const trace = createTrace({ x: 1, y: 1, phase: 90, loss: 0 })
  assert.equal(trace.cycles, 1)
  assert.deepEqual(trace.at(0), { d: '', tip: ['815.00', '305.00'] })
  assert.deepEqual(trace.at(25).tip, ['440.00', '574.00'])
  assert.deepEqual(trace.at(50).tip, ['65.00', '305.00'])
  assert.deepEqual(trace.at(75).tip, ['440.00', '36.00'])
  assert.deepEqual(trace.at(100).tip, trace.at(0).tip)
  assert.equal(trace.path.split('L').length, 881)
  assert.equal(trace.at(100).d, trace.path)
  assert.equal(trace.at(-1).d, '')
  assert.equal(trace.at(101).d, trace.path)
})

test('the full knot keeps all original samples, including the decay envelope', () => {
  const trace = createTrace(knot)
  const samples = trace.path.slice(1).split('L')
  assert.equal(trace.cycles, 18)
  assert.equal(samples.length, 15841)
  for (let i = 0; i < samples.length; i++) {
    const t = (i * Math.PI * 2) / 880
    const r = Math.exp((-t * 9) / 580)
    const x = 440 + 375 * r * Math.sin(5 * t + (68 * Math.PI) / 180)
    const y = 305 + 269 * r * Math.sin(3 * t)
    assert.equal(samples[i], x.toFixed(2) + ' ' + y.toFixed(2))
  }
  const halfway = trace.at(50)
  assert.equal(halfway.d, 'M' + samples.slice(0, 7921).join('L'))
  assert.equal(halfway.tip.join(' '), samples[7920])
})

test('fractional progress uses the formula at the requested time, even before sample 1', () => {
  for (const loss of [0, 30]) {
    const trace = createTrace({ x: 15, y: 14, phase: 180, loss })
    for (const percent of [0.1, 4.2, 39.7, 99.9]) {
      const t = 2 * Math.PI * trace.cycles * percent / 100
      const r = Math.exp(-loss * t / 580)
      const expected = [
        (440 - 375 * r * Math.sin(15 * t)).toFixed(2),
        (305 + 269 * r * Math.sin(14 * t)).toFixed(2),
      ]
      const { d, tip } = trace.at(percent)
      const samples = d.split('L')
      assert.deepEqual(tip, expected)
      assert.equal(samples.pop(), expected.join(' '))
      assert.equal(samples.length, Math.ceil(880 * trace.cycles * percent / 100))
      assert.ok(trace.path.startsWith(samples.join('L')))
    }
  }
})

test('changing or reversing progress leaves the full path and earlier snapshots intact', () => {
  const trace = createTrace(knot)
  const part = trace.at(17.2)
  const full = trace.path
  for (const percent of [100, 0, 89.1, 10, 0, 100]) trace.at(percent)
  assert.equal(trace.at(100).d, full)
  assert.deepEqual(trace.at(17.2), part)
  assert.notEqual(part.d, createTrace({ ...knot, x: 6 }).at(17.2).d)
})

test('playback follows elapsed time, resumes from the slider and stops at 100%', () => {
  assert.equal(playbackProgress(0, 9000, 18), 50)
  assert.equal(playbackProgress(50, 4500, 18), 75)
  assert.equal(playbackProgress(0, 2500, 1), 50)
  assert.equal(playbackProgress(10.3, -5, 1), 10.3)
  assert.equal(playbackProgress(99.9, 2500, 1), 100)
  assert.equal(playbackState(0, false), 'ready')
  assert.equal(playbackState(0, true), 'playing')
  assert.equal(playbackState(42, false), 'paused')
  assert.equal(playbackState(42, true), 'playing')
  assert.equal(playbackState(100, false), 'complete')
})

test('doubling both frequencies retraces the same knot twice with no decay', () => {
  const once = createTrace({ ...knot, loss: 0 })
  const twice = createTrace({ ...knot, x: 10, y: 6, loss: 0 })
  for (const time of [0, 12.4, 25, 50, 87.8, 100]) {
    assert.deepEqual(twice.at(time / 2).tip, once.at(time).tip)
    assert.deepEqual(twice.at(50 + time / 2).tip, once.at(time).tip)
  }
  const decaying = createTrace({ ...knot, x: 10, y: 6 })
  assert.notDeepEqual(decaying.at(0).tip, decaying.at(50).tip)
})
