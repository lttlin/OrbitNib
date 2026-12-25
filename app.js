'use strict'
const $ = (id) => document.getElementById(id)
const val = (id) => Number($(id).value)
let cn = navigator.language.toLowerCase().startsWith('zh')
const tr = (en, zh) => (cn ? zh : en)
function update() {
  document.documentElement.lang = tr('en', 'zh')
  $('lang').textContent = tr('中文', 'EN')
  document
    .querySelectorAll('input[type=range]')
    .forEach((el) => ($(el.id + 'Value').textContent = el.value))
  render()
}
function init() {
  $('lang').onclick = () => {
    cn = !cn
    update()
  }
  document.querySelector('main').addEventListener('input', (event) => {
    if (event.target.type !== 'file') update()
  })
  update()
}
function download(name, data, type) {
  const url = URL.createObjectURL(
    data instanceof Blob ? data : new Blob([data], { type }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

function svgFile(node, name) {
  download(
    name + '.svg',
    new XMLSerializer().serializeToString(node),
    'image/svg+xml',
  )
}

function render() {
  const a = val('x'),
    b = val('y'),
    p = (val('phase') * Math.PI) / 180,
    l = val('loss'),
    loops = l ? 18 : 1,
    points = []
  for (let i = 0; i <= loops * 880; i++) {
    const t = (i * Math.PI * 2) / 880,
      r = Math.exp((-t * l) / 580)
    points.push(
      (440 + 375 * r * Math.sin(a * t + p)).toFixed(2) +
        ' ' +
        (305 + 269 * r * Math.sin(b * t)).toFixed(2),
    )
  }
  $('art').innerHTML =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 610"><defs><linearGradient id="ink" x2="1" y2="1"><stop stop-color="#fff3b0"/><stop offset=".5" stop-color="#58eace"/><stop offset="1" stop-color="#66a8ff"/></linearGradient></defs><rect width="880" height="610" fill="#0b2125"/><path id="line" pathLength="1" fill="none" stroke="url(#ink)" stroke-width="' +
    (l ? 1.38 : 2.8) +
    '" d="M' +
    points.join('L') +
    '"/></svg>'
  const g = gcd(a, b)
  $('status').textContent =
    a / g + ' ∶ ' + b / g + '   /   ' + loops + tr(' cycles', ' 圈')
}
for (const [id, v] of Object.entries({
  a: [5, 3, 68, 9],
  b: [7, 8, 90, 4],
  c: [3, 2, 12, 17],
}))
  $(id).onclick = () => {
    ;['x', 'y', 'phase', 'loss'].forEach((k, i) => ($(k).value = v[i]))
    update()
  }
$('redraw').onclick = () => {
  $('line')
    .getAnimations()
    .forEach((a) => a.cancel())
  render()
}
$('save').onclick = () => svgFile($('art').firstChild, 'orbit-nib')

init()
