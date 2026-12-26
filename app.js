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
const stack = new StrokeStack()
let text, percentFormat, degreeFormat
let trace, ratio, params
let currentPath = ''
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
  $('pin').title = text.pinHelp
  $('update').title = text.updateHelp
  updateLayerLabels()
  if (trace) {
    updateLabels()
    updatePlayback()
  }
}

function updateLabels() {
  $('phase').setAttribute('aria-valuetext', degreeFormat.format($('phase').value))
  setText($('status'), ratio + '  /  ' + text.cycles(trace.cycles))
}

function currentStroke() {
  return { ...params, d: currentPath, progress }
}

function renderPaper() {
  $('paper').innerHTML = artwork([...stack.visible, currentStroke()])
}

function summary(stroke) {
  return stroke.x + '∶' + stroke.y + ' · ' + percentFormat.format(stroke.progress / 100)
}

function updateLayerLabels() {
  for (const [i, layer] of stack.layers.entries()) {
    const row = $('layerList').children[i]
    const details = [
      text.base + ' ' + (i + 1), summary(layer),
      text.phase + ' ' + degreeFormat.format(layer.phase), text.decay + ' ' + layer.loss,
    ].join(' · ')
    setText(row.querySelector('.summary'), summary(layer))
    setText(row.querySelector('.settings'), layer.phase + '° · ' + text.decay + ' ' + layer.loss)
    setText(row.querySelector('.restore'), text.restore)
    for (const action of ['visibility', 'restore', 'remove']) {
      const control = row.querySelector('.' + action)
      const label = text[action] + ' · ' + details
      control.setAttribute('aria-label', label)
      control.title = label
    }
  }
  const action = stack.lastAction
  const editing = action?.type === 'restored'
  $('history').hidden = !action
  $('update').hidden = !editing
  const number = editing ? ' ' + (stack.layers.indexOf(action.layer) + 1) : ''
  setText($('layerAction'), action ? text[action.type] + number : '')

  const layered = stack.layers.length > 0
  $('saveVisible').hidden = $('only').hidden = !layered
  $('save').classList.toggle('main', !layered)
  const single = document.querySelector('.single')
  single.classList.toggle('compact', layered)
  single.setAttribute('aria-label', text.only)
  setText($('saveCurrent').querySelector('span'), layered ? text.partial : text.saveCurrent)
  setText($('save').querySelector('span'), layered ? text.full : text.save)
}

function applyStroke(stroke) {
  for (const id of settings) $(id).value = stroke[id]
  progress = stroke.progress
  redraw()
}

function renderLayers() {
  $('layerList').replaceChildren()
  for (const layer of stack.layers) {
    const row = $('layerRow').content.firstElementChild.cloneNode(true)
    row.dataset.slot = layer.slot
    row.style.setProperty('--tint', inks[layer.slot][1])
    const visibility = row.querySelector('.visibility')
    visibility.checked = layer.visible
    visibility.onchange = () => {
      layer.visible = visibility.checked
      exportFailed = false
      renderPaper()
      updatePlayback()
    }
    row.querySelector('.restore').onclick = () => {
      applyStroke(stack.restore(layer, currentStroke()))
      updateLayerLabels()
    }
    row.querySelector('.remove').onclick = () => {
      stack.remove(layer)
      renderLayers()
      $('undo').focus()
    }
    $('layerList').append(row)
  }
  exportFailed = false
  renderPaper()
  updateLayerLabels()
  updatePlayback()
}

function updatePlayback() {
  const percent = percentFormat.format(progress / 100)
  setText($('progressValue'), percent)
  $('progress').setAttribute('aria-valuetext', percent)
  const visible = stack.visible
  const description = visible.map((layer) => text.base + ' ' + summary(layer))
  description.push(text.curve, ratio, percent)
  drawing.setAttribute('aria-label', description.join(' · '))

  const playing = frame !== null
  const state = playbackState(progress, playing)
  $('state').dataset.state = state
  setText($('state'), text[state])
  setText($('redraw').querySelector('span'), playing ? text.pause : text.play)
  $('redraw').classList.toggle('playing', playing)
  $('reset').setAttribute('aria-disabled', !playing && progress === 0)
  $('finish').setAttribute('aria-disabled', progress === 100)
  const pin = stack.pinState(currentStroke())
  $('pin').setAttribute('aria-disabled', pin !== 'pin')
  const copy = pin === 'pin' && stack.lastAction?.type === 'restored'
  setText($('pin').querySelector('span'), copy ? text.pinCopy : text[pin])
  if (!$('update').hidden)
    $('update').setAttribute('aria-disabled', !stack.canUpdate(currentStroke()))
  const count = visible.length + (progress > 0 ? 1 : 0)
  setText($('visibleCount'), '(' + count + ')')
  $('saveVisible').disabled = count === 0
  $('saveCurrent').disabled = progress === 0
  const empty = visible.length ? text.basesOnly : text.empty
  setText($('exportNote'), exportFailed ? text.error : progress ? text.editable : empty)
}

function paint(percent) {
  progress = percent
  $('progress').value = percent
  const { d, tip } = trace.at(percent)
  currentPath = d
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
  params = {}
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
  if (!$('line')) renderPaper()
  $('line').setAttribute('stroke-width', strokeWidth(params.loss))
  updateLabels()
  seek(progress)
}

function saveSvg(mode) {
  try {
    const data = exportSvg(mode, stack, currentStroke(), trace.path)
    if (!data) return
    const url = URL.createObjectURL(new Blob([data], { type: 'image/svg+xml' }))
    const link = document.createElement('a')
    link.href = url
    link.download = {
      current: 'orbit-nib-' + progress + 'pct.svg',
      full: 'orbit-nib.svg',
      visible: 'orbit-nib-layers.svg',
    }[mode]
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
$('pin').onclick = () => {
  if (stack.pinState(currentStroke()) !== 'pin') return
  pause()
  const previous = stack.pin(currentStroke())
  if (previous) applyStroke(previous)
  renderLayers()
}
$('update').onclick = () => {
  const previous = stack.update(currentStroke())
  if (!previous) return
  applyStroke(previous)
  renderLayers()
  $('undo').focus()
}
$('undo').onclick = () => {
  const previous = stack.undo()
  if (previous) applyStroke(previous)
  renderLayers()
  $('pin').focus()
}
$('saveVisible').onclick = () => saveSvg('visible')
$('saveCurrent').onclick = () => saveSvg('current')
$('save').onclick = () => saveSvg('full')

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
