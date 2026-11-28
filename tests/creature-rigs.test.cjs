const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('all creature rigs submit valid walking and combat poses, including boss attachments', async () => {
  const root = path.resolve(__dirname, '..');
  // Load the same vendored ES module as the static game, including on Node
  // versions that interpret .js as CommonJS without a package manifest.
  const vendor = fs.readFileSync(path.join(root, 'vendor', 'three.module.min.js'));
  const THREE = await import('data:text/javascript;base64,' + vendor.toString('base64'));
  const scene = new THREE.Scene();
  const context = vm.createContext({ THREE, R: { scene }, MAT: { inst: new THREE.MeshBasicMaterial() } });
  for (const file of ['00-util', '10-gfx', '32-props', '50-rig', '51-bestiary', '61-monsters']) {
    const name = path.join(root, 'src', file + '.js');
    vm.runInContext(fs.readFileSync(name, 'utf8'), context, { filename: name });
  }
  const api = vm.runInContext('initKits(); ({ MON, rigMonster, beginParts, endParts })', context);
  for (const mesh of scene.children) {
    for (const attribute of Object.values(mesh.geometry.attributes)) {
      assert.ok(attribute.array.every(Number.isFinite), 'geometry attributes must be finite');
    }
  }
  for (const [type, def] of Object.entries(api.MON)) {
    for (const cast of [0, 1]) {
      api.beginParts();
      const monster = {
        type, def, scale: def.scale, tint: def.tint,
        x: 0, y: 0, z: 0, yaw: .5, ph: 1.1, mv: 1,
        flash: .4, flinch: .2, atk: cast ? .47 : -1, cast
      };
      assert.doesNotThrow(() => api.rigMonster(monster), type + ' must find every rig attachment');
      api.endParts();
      const visible = scene.children.filter(mesh => mesh.visible && mesh.count > 0);
      assert.ok(visible.length > 0, type + ' must draw a body');
      for (const mesh of visible) {
        const active = mesh.instanceMatrix.array.subarray(0, mesh.count * 16);
        assert.ok(active.every(Number.isFinite), type + ' must submit finite transforms');
      }
    }
  }
});
