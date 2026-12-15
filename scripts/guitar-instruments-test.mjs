import { chromium } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { selectPartInstrument, expandPartSounds } from './parts-controls.mjs';
const i = process.argv.indexOf('--chrome');
const browser = await chromium.launch({ headless: true, executablePath: i < 0 ? process.env.CHROME_PATH : process.argv[i + 1] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const bytes = await readFile(new URL('../public/scores/prototypes/guitar.sotto', import.meta.url));
const score = JSON.parse(gunzipSync(bytes)), voice = score.voices[0];
for (const note of score.notes) note.midi = 40;
const testBytes = Buffer.from(JSON.stringify(score));
const errors = []; page.on('pageerror', error => errors.push(error.message));
await page.addInitScript(() => {
  localStorage.setItem('sotto.countIn', 'false');
  window.shapers = []; window.filters = [];
  for (const [method, collection] of [['createWaveShaper', 'shapers'], ['createBiquadFilter', 'filters']]) {
    const create = BaseAudioContext.prototype[method];
    BaseAudioContext.prototype[method] = function (...args) { const node = create.apply(this, args); window[collection].push(node); return node; };
  }
  window.hits = []; const urls = new WeakMap(), decoded = new WeakMap();
  const arrayBuffer = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function (...args) { const bytes = await arrayBuffer.apply(this, args); urls.set(bytes, this.url); return bytes; };
  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (bytes, ...args) {
    const url = urls.get(bytes); return decode.call(this, bytes, ...args).then(buffer => { decoded.set(buffer, url); return buffer; });
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    const url = decoded.get(this.buffer); if (url) window.hits.push(url);
    return start.apply(this, args);
  };
});
const button = name => page.getByRole('button', { name, exact: true });
const ready = () => page.waitForFunction(() => [...document.querySelectorAll('.voice-instrument select')].every(select => !select.disabled));
async function play(instrument) {
  await selectPartInstrument(page, voice.name, instrument); await ready();
  await button('Restart').click(); await page.evaluate(() => { window.hits = []; });
  await button('Play score').click(); await button('Pause playback').waitFor();
  await page.waitForFunction(id => window.hits.some(url => url.includes('/' + id + '/')), instrument);
  assert.ok((await page.evaluate(() => window.hits)).every(url => url.includes('/' + instrument + '/')));
  if (instrument === 'guitar-electric-warm') {
    await page.waitForFunction(() => window.hits.some(url => /-1\.mp3/.test(url)) && window.hits.some(url => /-2\.mp3/.test(url)));
    assert.ok(await page.evaluate(() => window.shapers.some(node => node.oversample === '2x' && node.curve?.length === 4096)));
    assert.ok(await page.evaluate(() => window.filters.some(node => node.type === 'lowpass')));
    assert.ok(await page.evaluate(() => window.filters.some(node => node.type === 'highpass')));
  }
  await button('Pause playback').click();
}
await mkdir('test-results', { recursive: true });
try {
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:4177/sotto/');
  await page.getByRole('heading', { name: 'Étude Op. 60 No. 1', exact: true }).waitFor();
  await page.locator('[data-score-input]').setInputFiles({ name: 'guitar.sotto', mimeType: 'application/octet-stream', buffer: testBytes });
  await page.getByRole('heading', { name: score.title, exact: true }).waitFor();
  await button('Sound and metronome settings').click();
  const globalNames = await page.getByRole('combobox', { name: 'Playback instrument', exact: true }).locator('option').allTextContents();
  assert.equal(globalNames.length, 14);
  assert.deepEqual(globalNames, [...globalNames].sort((a, b) => a.localeCompare(b, 'en')));
  await button('Close sound settings').click();
  await button('Parts and practice').click(); await expandPartSounds(page);
  const partNames = await page.getByRole('combobox', { name: voice.name + ' instrument', exact: true }).locator('option').allTextContents();
  assert.deepEqual(partNames.slice(1), globalNames);
  await page.screenshot({ path: 'test-results/guitar-instrument-menu.png' }); await button('Close parts').click();
  for (const id of ['guitar', 'guitar-acoustic', 'guitar-electric', 'guitar-electric-warm']) await play(id);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true); await page.reload();
  await page.getByRole('heading', { name: score.title, exact: true }).waitFor();
  await play('guitar-acoustic'); await play('guitar-electric'); await play('guitar-electric-warm');
  assert.deepEqual(errors, []);
  console.log('PASS: alphabetical family/variation menus, nylon/steel/electric recordings, separate timbres, per-part changes, offline fresh decoding.');
} catch (error) { await page.screenshot({ path: 'test-results/guitar-instruments-failure.png' }); throw error; }
finally { await browser.close(); }
