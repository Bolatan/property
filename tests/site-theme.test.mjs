import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const css = read('app/globals.css');
const root = css.match(/:root\s*\{([^}]+)\}/)[1];
const inverse = css.match(/\.oik-dark-surface\s*\{([^}]+)\}/)[1];

function rgb(scope, token) {
  const match = scope.match(new RegExp('--' + token + ':\\s*(\\d+)\\s+(\\d+)%\\s+(\\d+)%'));
  assert.ok(match, token);
  const [, rawH, rawS, rawL] = match.map(Number);
  const h = rawH / 60, s = rawS / 100, l = rawL / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h % 2 - 1)), m = l - c / 2;
  const channels = [[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][Math.floor(h) % 6];
  return channels.map(v => v + m);
}
function luminance(rgb) {
  return rgb.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((sum,v,i) => sum + v * [.2126,.7152,.0722][i],0);
}
function contrast(a,b) {
  const l = [luminance(a),luminance(b)].sort((x,y) => y-x);
  return (l[0]+.05)/(l[1]+.05);
}
test('brand has white surfaces, near-black text and dark green primary', () => {
  assert.deepEqual(rgb(root,'background'), [1,1,1]);
  assert.deepEqual(rgb(root,'card'), [1,1,1]);
  assert.deepEqual(rgb(root,'foreground'), [.06,.06,.06]);
  const [r,g,b] = rgb(root,'primary');
  assert.ok(g > b && b > r && g < .35);
  assert.doesNotMatch(css, /--gold:|warm metallic/);
});
test('shared text, actions, inverse surfaces and form outlines retain contrast', () => {
  for (const [a,b] of [['foreground','background'],['card-foreground','card'],['muted-foreground','muted'],['muted-foreground','background'],['accent','background'],['accent-foreground','accent'],['primary-foreground','primary'],['secondary-foreground','secondary']]) {
    assert.ok(contrast(rgb(root,a),rgb(root,b)) >= 4.5, a + ' on ' + b);
  }
  assert.ok(contrast(rgb(root,'input'),rgb(root,'background')) >= 3);
  assert.ok(contrast(rgb(inverse,'accent'),rgb(root,'primary')) >= 4.5);
  assert.ok(contrast(rgb(inverse,'accent'),rgb(root,'foreground')) >= 4.5);
  assert.ok(contrast(rgb(inverse,'accent-foreground'),rgb(inverse,'accent')) >= 4.5);
});
test('dark surface accents explicitly scoped and contact form stays readable', () => {
  for (const path of ['app/page.tsx','components/hero-video-slider.tsx','components/home-sections.tsx','components/site-footer.tsx','app/properties/properties-client.tsx','app/team/page.tsx','app/blog/page.tsx','app/oil-palm-investment/page.tsx']) {
    assert.match(read(path), /oik-dark-surface/, path);
  }
  assert.match(css, /\.oik-home #contact\s*\{[^}]*color: hsl\(var\(--card-foreground\)\)/);
  assert.match(read('components/site-footer.tsx'), /bg-foreground text-primary-foreground/);
  assert.match(read('app/layout.tsx'), /themeColor: '#0a3e27'/);
  assert.doesNotMatch(read('components/property-card.tsx'), /bg-sky-/);
});
