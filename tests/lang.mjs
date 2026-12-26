import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import lang from '../lang.js'
const { detectLanguage, messages } = lang

test('automatic selection uses the first supported browser preference', () => {
  assert.equal(detectLanguage(['fr-FR', 'es-MX', 'ja-JP'], 'en'), 'es')
  assert.equal(detectLanguage(['ja-JP', 'zh-TW'], 'en-US'), 'ja')
  assert.equal(detectLanguage(['invalid!tag', 'ko_KR']), 'ko')
  assert.equal(detectLanguage(['en-GB', 'es']), 'en')
  assert.equal(detectLanguage([], 'ja'), 'ja')
  assert.equal(detectLanguage(undefined, 'es-419'), 'es')
  assert.equal(detectLanguage(['fr', 'de'], 'it'), 'en')
  assert.equal(detectLanguage(), 'en')
})

test('Chinese script overrides region and traditional regions include Macao', () => {
  for (const tag of ['zh', 'zh-CN', 'zh_SG', 'zh-Hans-TW', 'ZH-hans-hk', 'zh-Hans-MO']) {
    assert.equal(detectLanguage([tag]), 'zh-Hans', tag)
  }
  for (const tag of ['zh-TW', 'zh-HK', 'zh-mo', 'zh_Hant_CN', 'zh-Hant-SG', 'zh-Hant']) {
    assert.equal(detectLanguage([tag]), 'zh-Hant', tag)
  }
})

test('the native picker, visible labels, accessibility text and results cover all six languages', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const select = html.match(/<select id="lang"[^>]*>([\s\S]*?)<\/select>/)[1]
  const options = [...select.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1])
  assert.deepEqual(options, ['auto', 'en', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'es'])
  assert.deepEqual(Object.keys(messages), options.slice(1))
  const keys = [
    ...Array.from(html.matchAll(/data-text="([^"]+)"/g), (m) => m[1]),
    'language', 'play', 'pause', 'curve', 'ready', 'paused', 'playing', 'complete',
    'editable', 'empty', 'error', 'saveCurrent', 'save', 'partial', 'full',
    'pin', 'pinCopy', 'pinned', 'pinEmpty', 'pinLimit', 'base', 'visibility', 'restore',
    'remove', 'removed', 'restored', 'updated', 'basesOnly',
  ]
  for (const [locale, text] of Object.entries(messages)) {
    for (const key of keys) assert.ok(text[key]?.trim(), locale + ' ' + key)
    assert.match(text.cycles(1), /^1\D/)
    assert.match(text.cycles(18), /^18\D/)
  }
  assert.equal(messages.en.cycles(1), '1 cycle')
  assert.equal(messages.es.cycles(18), '18 ciclos')
})
