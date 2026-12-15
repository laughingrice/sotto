/** Recorded strings, automatic selection and offline resume on a real score. */
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { selectPartInstrument, expandPartSounds } from './parts-controls.mjs';
const arg = name => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1]; };
const path = arg('--score') || 'public/scores/samples/double-concerto.sotto';
const bytes = await readFile(path), score = JSON.parse(bytes[0] === 31 ? gunzipSync(bytes).toString() : bytes.toString());
const expected = score.voices.map(voice => ({ voice, instrument: /viola/i.test(voice.name) ? 'viola' : /cello|continuo/i.test(voice.name) ? 'cello' : /bass/i.test(voice.name) ? 'contrabass' : 'violin' }));
const labels = { violin: 'Violin', viola: 'Viola', cello: 'Cello', contrabass: 'Bass · upright' };
const browser = await chromium.launch({ headless: true, ...(arg('--chrome') ? { executablePath: arg('--chrome') } : {}) });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.setDefaultTimeout(20000);
const errors = []; page.on('pageerror', error => errors.push(error.message));
await page.addInitScript(() => {
  localStorage.setItem('sotto.countIn', 'false');
  window.hits = []; const urls = new WeakMap(), decoded = new WeakMap();
  const arrayBuffer = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function (...args) { const bytes = await arrayBuffer.apply(this, args); urls.set(bytes, this.url); return bytes; };
  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (bytes, ...args) {
    const url = urls.get(bytes); return decode.call(this, bytes, ...args).then(buffer => { decoded.set(buffer, url); return buffer; });
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    const url = decoded.get(this.buffer); if (url) window.hits.push({ url, rate: this.playbackRate.value });
    return start.apply(this, args);
  };
});
const button = name => page.getByRole('button', { name, exact: true });
const ready = () => page.waitForFunction(() => [...document.querySelectorAll('.voice-instrument select')].every(select => !select.disabled));
async function checkSelections() {
  await button('Parts and practice').click(); await expandPartSounds(page); await ready();
  for (const { voice, instrument } of expected) {
    const select = page.getByRole('combobox', { name: voice.name + ' instrument', exact: true });
    assert.equal(await select.inputValue(), 'auto');
    assert.ok((await select.locator('option:checked').innerText()).includes(labels[instrument]), voice.name);
  }
  await button('Close parts').click();
}
async function checkPlayback() {
  await page.evaluate(() => { window.hits = []; });
  await button('Play score').click(); await button('Pause playback').waitFor();
  // Includes the orchestral accompaniment and later entrances in the opening.
  await page.waitForTimeout(7500);
  await button('Pause playback').click();
  const hits = await page.evaluate(() => window.hits);
  for (const instrument of new Set(expected.map(item => item.instrument))) {
    assert.ok(hits.some(hit => hit.url.includes('/' + instrument + '/')), instrument + ' recordings actually scheduled');
  }
  assert.ok(hits.every(hit => !hit.url.includes('/guitar/')), 'No unintended guitar fallback');
}
await mkdir('test-results', { recursive: true });
try {
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:4177/sotto/');
  await page.getByRole('heading', { name: 'Étude Op. 60 No. 1', exact: true }).waitFor();
  await page.locator('[data-score-input]').setInputFiles({ name: 'string-ensemble.sotto', mimeType: 'application/octet-stream', buffer: bytes });
  await page.getByRole('heading', { name: score.title, exact: true }).waitFor();
  await checkSelections(); await checkPlayback();
  const target = expected.find(item => item.instrument === 'contrabass') ?? expected.find(item => item.instrument === 'cello') ?? expected[0];
  await selectPartInstrument(page, target.voice.name, 'piano'); await ready();
  await button('Parts and practice').click(); await expandPartSounds(page);
  assert.equal(await page.getByRole('combobox', { name: target.voice.name + ' instrument', exact: true }).inputValue(), 'piano');
  await button('Close parts').click();
  await selectPartInstrument(page, target.voice.name, 'auto'); await ready();
  await page.screenshot({ path: 'test-results/string-instruments.png' });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true); await page.reload();
  await page.getByRole('heading', { name: score.title, exact: true }).waitFor();
  await checkSelections(); await button('Restart').click(); await checkPlayback();
  assert.deepEqual(errors, []);
  console.log('PASS:', score.title, 'automatic instruments, real recorded playback, manual override/Auto, cached banks and offline resume');
} catch (error) { await page.screenshot({ path: 'test-results/string-instruments-failure.png' }); throw error; }
finally { await browser.close(); }
