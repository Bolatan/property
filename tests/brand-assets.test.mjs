import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const png = name => readFileSync(new URL('../public/' + name, import.meta.url));

test('shared navigation and footer use the same new transparent OiK logo', () => {
  for (const path of ['components/site-header.tsx', 'components/site-footer.tsx']) {
    const component = read(path);
    assert.match(component, /src="\/oik-logo\.png"/);
    assert.doesNotMatch(component, /oik-logo\.jpg|oik-nav-remove-white/);
  }
  const logo = png('oik-logo.png');
  assert.equal(logo.readUInt32BE(16), 720);
  assert.equal(logo[25], 6, 'RGBA PNG preserves transparent background');
});

test('browser and Apple icons have expected dimensions and metadata', () => {
  const layout = read('app/layout.tsx');
  for (const [name, size] of [['favicon-32.png', 32], ['apple-touch-icon.png', 180], ['oik-icon-192.png', 192]]) {
    const data = png(name);
    assert.equal(data.readUInt32BE(16), size);
    assert.equal(data.readUInt32BE(20), size);
    assert.ok(layout.includes('/' + name));
  }
  const ico = png('favicon.ico');
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 3);
  assert.match(layout, /\/favicon\.ico/);
});
