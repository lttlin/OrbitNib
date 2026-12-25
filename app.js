'use strict'

const $ = (id) => document.getElementById(id)
const settings = ['x', 'y', 'phase', 'loss']
const presets = {
  a: [5, 3, 68, 9],
  b: [7, 8, 90, 4],
  c: [3, 2, 12, 17],
}
const preferenceKey = 'orbitnib.language.v1'
const drawing = $('art').querySelector('svg')
let text, percentFormat, degreeFormat
let trace, ratio
let progress = 100
let frame = null
let exportFailed = false

function setText(element, value) {
  if (element.textContent !== value) element.textContent = value
}

function readPreference() {
  try {
    const saved = localStorage.getItem(preferenceKey)
    if (Object.hasOwn(messages, saved)) return saved
  } catch {
    // Storage can be unavailable on file URLs or in private browsing.
  }
  return 'auto'
}

function translate() {
  const choice = $('lang').value
  const lang = choice === 'auto'
    ? detectLanguage(navigator.languages, navigator.language)
    : choice
  text = messages[lang]
  percentFormat = new Intl.NumberFormat(lang, {
    style: 'percent',
    maximumFractionDigits: 1,
  })
  degreeFormat = new Intl.NumberFormat(lang, {
    style: 'unit',
    unit: 'degree',
    unitDisplay: 'long',
  })
  document.documentElement.lang = lang
  document.title = 'OrbitNib · ' + text.machine
  document.querySelector('meta[name="description"]').content = text.intro
  $('lang').setAttribute('aria-label', text.language)
  document.querySelectorAll('[data-text]').forEach((element) => {
    setText(element, text[element.dataset.text])
  })
  $('progress').title = text.keys
  if (trace) {
    updateLabels()
    updatePlayback()
  }
}

function updateLabels() {
  $('phase').setAttribute('aria-valuetext', degreeFormat.format($('phase').value))
  setText($('status'), ratio + '  /  ' + text.cycles(trace.cycles))
}

function updatePlayback() {
  const percent = percentFormat.format(progress / 100)
  setText($('progressValue'), percent)
  $('progress').setAttribute('aria-valuetext', percent)
  drawing.setAttribute('aria-label', [text.curve, ratio, percent].join(' · '))

  const playing = frame !== null
  const state = playbackState(progress, playing)
  $('state').dataset.state = state
  setText($('state'), text[state])
  setText($('redraw').querySelector('span'), playing ? text.pause : text.play)
  $('redraw').classList.toggle('playing', playing)
  $('reset').setAttribute('aria-disabled', !playing && progress === 0)
  $('finish').setAttribute('aria-disabled', progress === 100)
  $('saveCurrent').disabled = progress === 0
  setText($('exportNote'), exportFailed ? text.error : progress ? text.editable : text.empty)
}

function paint(percent) {
  progress = percent
  $('progress').value = percent
  const { d, tip } = trace.at(percent)
  $('line').setAttribute('d', d)
  $('pen').setAttribute('cx', tip[0])
  $('pen').setAttribute('cy', tip[1])
  $('pen').setAttribute('visibility', percent === 100 ? 'hidden' : 'visible')
  updatePlayback()
}

function stop() {
  if (frame !== null) cancelAnimationFrame(frame)
  frame = null
}

function pause() {
  if (frame === null) return
  stop()
  updatePlayback()
}

function seek(percent) {
  stop()
  exportFailed = false
  paint(percent)
}

function togglePlayback() {
  if (frame !== null) return pause()
  const start = progress === 100 ? 0 : progress
  const started = performance.now()
  function tick(now) {
    const next = playbackProgress(start, now - started, trace.cycles)
    frame = next === 100 ? null : requestAnimationFrame(tick)
    if (next !== progress) paint(next)
  }
  exportFailed = false
  frame = requestAnimationFrame(tick)
  paint(start)
}

function redraw() {
  const params = {}
  for (const id of settings) {
    params[id] = Number($(id).value)
    setText($(id + 'Value'), $(id).value + (id === 'phase' ? '°' : ''))
  }
  for (const [id, values] of Object.entries(presets)) {
    const matches = settings.every((key, i) => params[key] === values[i])
    $(id).setAttribute('aria-pressed', matches)
  }
  trace = createTrace(params)
  const g = gcd(params.x, params.y)
  ratio = params.x / g + ' ∶ ' + params.y / g
  $('line').setAttribute('stroke-width', params.loss ? 1.38 : 2.8)
  updateLabels()
  seek(progress)
}

function saveSvg(current) {
  if (current && !progress) return
  try {
    // Snapshot just the artwork; never modify or pause the live preview.
    const svg = drawing.cloneNode(true)
    svg.querySelector('#pen').remove()
    svg.removeAttribute('role')
    svg.removeAttribute('aria-label')
    if (!current) svg.querySelector('#line').setAttribute('d', trace.path)
    const data = new XMLSerializer().serializeToString(svg)
    const url = URL.createObjectURL(new Blob([data], { type: 'image/svg+xml' }))
    const link = document.createElement('a')
    link.href = url
    link.download = current ? 'orbit-nib-' + progress + 'pct.svg' : 'orbit-nib.svg'
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    link.click()
    exportFailed = false
  } catch {
    exportFailed = true
  }
  updatePlayback()
}

$('lang').value = readPreference()
$('lang').addEventListener('change', () => {
  const choice = $('lang').value
  try {
    if (choice === 'auto') localStorage.removeItem(preferenceKey)
    else localStorage.setItem(preferenceKey, choice)
  } catch {
    // The select retains the user's choice for this page.
  }
  translate()
})
window.addEventListener('languagechange', () => {
  if ($('lang').value === 'auto') translate()
})

for (const id of settings) $(id).addEventListener('input', redraw)
for (const [id, values] of Object.entries(presets)) {
  $(id).onclick = () => {
    settings.forEach((key, i) => ($(key).value = values[i]))
    redraw()
  }
}
$('progress').onpointerdown = pause
$('progress').oninput = () => seek(Number($('progress').value))
$('redraw').onclick = togglePlayback
// Keep the boundary buttons in the tab order so activation retains focus.
$('reset').onclick = () => {
  if (frame !== null || progress !== 0) seek(0)
}
$('finish').onclick = () => {
  if (progress !== 100) seek(100)
}
$('saveCurrent').onclick = () => saveSvg(true)
$('save').onclick = () => saveSvg(false)

document.addEventListener('keydown', (event) => {
  // Leave native keys on buttons, the language picker and the other dials alone.
  const target = event.target === document ? document.activeElement : event.target
  if (target !== document.body && !target.closest('.timeline')) return
  if (event.defaultPrevented || event.isComposing) return
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  if (event.key === ' ') {
    if (target.closest('button')) return
    event.preventDefault()
    if (!event.repeat) togglePlayback()
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    seek(event.key === 'Home' ? 0 : 100)
  }
})

const motion = matchMedia('(prefers-reduced-motion: reduce)')
motion.addEventListener('change', () => {
  if (motion.matches) pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})

translate()
redraw()
