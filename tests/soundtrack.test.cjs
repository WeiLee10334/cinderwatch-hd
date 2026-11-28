const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function samplePlayer() {
  const world = { atob, Uint8Array };
  vm.createContext(world);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/79-samples.js'), 'utf8'), world);
  const decodes = new Map(), sources = [];
  const gain = () => ({
    gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} },
    connect() {}, disconnect() {}
  });
  const context = {
    currentTime: 12,
    createGain: gain,
    decodeAudioData(bytes) {
      const name = Buffer.from(bytes).toString();
      return new Promise((resolve, reject) => decodes.set(name, { resolve, reject }));
    },
    createBufferSource() {
      const source = {
        connect() {}, disconnect() {},
        start(time) { this.startTime = time; }, stop(time) { this.stopTime = time; }
      };
      sources.push(source);
      return source;
    }
  };
  const bank = Object.fromEntries(['music/frost', 'music/fen', 'music/ember', 'fx/briar', 'fx/prism']
    .map(key => [key, Buffer.from(key).toString('base64')]));
  return { api: world.createBattlefieldSamples(context, bank, gain()), decodes, sources };
}

test('loads the selected biome lazily, crossfades once and discards out-of-order decodes', async () => {
  const { api, decodes, sources } = samplePlayer();
  const frost = api.setBiome('frost');
  assert.deepEqual([...decodes.keys()], ['music/frost']);
  decodes.get('music/frost').resolve({ id:'frost' });
  await frost;
  assert.equal(sources.length,1);
  assert.equal(sources[0].loop,true);
  assert.equal(sources[0].startTime,12);
  await api.setBiome('frost');
  const fen = api.setBiome('fen'), ember = api.setBiome('ember');
  decodes.get('music/ember').resolve({ id:'ember' });
  await ember;
  decodes.get('music/fen').resolve({ id:'fen' });
  await fen;
  assert.deepEqual(sources.map(source => source.buffer.id), ['frost','ember']);
  assert.ok(sources[0].stopTime > sources[1].startTime);
  assert.equal(sources[1].stopTime,undefined);
  await api.setBiome(null);
  assert.ok(sources[1].stopTime);
});

test('a pending track cannot start after match end; undecodable samples leave other audio available', async () => {
  const { api, decodes, sources } = samplePlayer();
  const frost = api.setBiome('frost');
  await api.setBiome(null);
  decodes.get('music/frost').resolve({ id:'frost' });
  await frost;
  assert.equal(sources.length,0);
  const fx = api.prepareEffects();
  assert.equal(api.effect('prism'),undefined);
  decodes.get('fx/briar').reject(new Error('unsupported format'));
  decodes.get('fx/prism').resolve({ id:'prism' });
  await fx;
  assert.equal(api.effect('briar'),undefined);
  assert.equal(api.effect('prism').id,'prism');
  const fen = api.setBiome('fen');
  decodes.get('music/fen').reject(new Error('decode failed'));
  await fen;
  assert.equal(sources.length,0);
});
