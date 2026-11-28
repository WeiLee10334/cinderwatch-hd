const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('touch resize notifications reuse targets, and real size changes release them', async () => {
  const root = path.resolve(__dirname, '..');
  const moduleBytes = fs.readFileSync(path.join(root, 'vendor', 'three.module.min.js'));
  const THREE = await import('data:text/javascript;base64,' + moduleBytes.toString('base64'));
  const screen = { innerWidth: 390, innerHeight: 844, devicePixelRatio: 3, matchMedia: () => ({ matches: true }) };
  const canvas = {}, hud = {};
  const context = vm.createContext({
    THREE, HASH: {}, SH: { uTexA: { value: null } }, window: screen,
    document: { getElementById: name => name === 'hud' ? hud : null }
  });
  vm.runInContext(fs.readFileSync(path.join(root, 'src', '20-post.js'), 'utf8'), context);
  const display = vm.runInContext('R', context);
  display.canvas = canvas;
  let canvasResizes = 0;
  display.renderer = { setSize(width, height) { canvas.width = width; canvas.height = height; canvasResizes++; } };
  context.resizeRenderer();
  const targets = Object.values(display.rt);
  let disposed = 0;
  for (const target of targets) target.addEventListener('dispose', () => disposed++);
  assert.equal(display.dpr, 2);
  assert.equal(hud.width, 780);
  assert.equal(targets.length, 7);
  for (let i = 0; i < 4; i++) context.resizeRenderer();
  assert.deepEqual(Object.values(display.rt), targets);
  assert.equal(canvasResizes, 1);
  assert.equal(disposed, 0);
  screen.innerWidth = 844;
  screen.innerHeight = 390;
  context.resizeRenderer();
  assert.equal(disposed, targets.length);
  assert.equal(canvasResizes, 2);
  assert.equal(hud.width, 1688);
  assert.equal(display.rt.scene.height, 780);
});
