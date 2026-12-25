// Galaxy Strike (asteroids) pixel-art look: hand-drawn sprites, themed HUD, and nothing changed about how it plays.
const { test, expect } = require('@playwright/test');

async function open(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
  await page.goto('/games/asteroids.html');
  await page.evaluate(() => document.fonts.ready);
  return errors;
}

test('asteroids look: pixel font, crisp canvas, pixel icons in the HUD, no emoji', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('body')).toHaveClass(/\bpx\b/);
  const r = await page.evaluate(() => getComputedStyle(document.getElementById('game')).imageRendering);
  expect(r).toMatch(/pixelated|crisp-edges/);
  expect(await page.locator('.dash').evaluate(el => getComputedStyle(el.querySelector('.dash-box')).fontFamily)).toContain('Press Start');
  const icons = await page.evaluate(() => [...document.querySelectorAll('[data-ic], .life-ic')].map(e => getComputedStyle(e).backgroundImage));
  expect(icons.length).toBeGreaterThan(6);
  for (const b of icons) expect(b).toContain('data:image/svg+xml');
  const txt = await page.evaluate(() => document.body.innerText);
  expect(txt).not.toMatch(/\p{Extended_Pictographic}/u);
  await expect(page.locator('#waveBanner')).toHaveClass(/title/);       // a new game opens with the title card
  await page.waitForTimeout(600);
  expect(errors).toEqual([]);
});

test('asteroids look: no round corners on the HUD, buttons and touch controls', async ({ page }) => {
  await open(page);
  const radii = await page.evaluate(() => [...document.querySelectorAll('.dash-box,.bar,.pause-btn,.btn-plate,.fire-btn,.modal,.btn-primary')]
    .map(e => getComputedStyle(e).borderTopLeftRadius));
  for (const r of radii) expect(r).toBe('0px');
});

test('asteroids look: the top-right 64px stays clear for the app close button', async ({ page }) => {
  await open(page);
  const hit = await page.evaluate(() => {
    const w = innerWidth, out = [];
    for (const el of document.querySelectorAll('.stage-box,.pause-btn,.dash-box,.fire-btn')) {
      const b = el.getBoundingClientRect();
      if (b.right > w - 64 && b.top < 64) out.push(el.id || el.className);
    }
    return out;
  });
  expect(hit).toEqual([]);
});

test('asteroids look: still plays: rocks spawn and are drawn, shooting uses ammo, the ship moves', async ({ page }) => {
  const errors = await open(page);
  await expect.poll(() => page.evaluate(() => window.__galaxy.info().score >= 0 && document.getElementById('ammoVal').textContent), { timeout: 3000 }).toBe('10');
  const x0 = (await page.evaluate(() => window.__galaxy.player())).x;
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(300); await page.keyboard.up('ArrowLeft');
  expect((await page.evaluate(() => window.__galaxy.player())).x).toBeLessThan(x0);
  await page.keyboard.press(' ');
  await expect(page.locator('#ammoVal')).toHaveText('9');
  // the canvas shows more than the flat background: shaded sprites and the nebula use many colours
  await page.waitForTimeout(1500);
  const colours = await page.evaluate(() => {
    const c = document.getElementById('game'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set();
    for (let i = 0; i < d.length; i += 4) s.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    return s.size;
  });
  expect(colours).toBeGreaterThan(12);
  expect(errors).toEqual([]);
});

test('asteroids look: boss, aliens and explosions draw without errors', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => { const p = window.__galaxy.player(); window.__galaxy.alien(p.x, innerHeight * 0.3, 0); window.__galaxy.toStage(5); window.__galaxy.bossNow(); });
  await expect.poll(() => page.evaluate(() => (window.__galaxy.boss() || {}).arrived), { timeout: 6000 }).toBe(true);
  await page.evaluate(() => window.__galaxy.hitBoss(1000));
  await page.waitForTimeout(600);
  expect(errors).toEqual([]);
});

test('asteroids look: five different stage backgrounds, and the hyperspace jump runs between stages', async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });          // reduced motion swaps the streaks for a plain fade
  const errors = await open(page);
  // the five commonest colours on screen, as one string
  const look = n => page.evaluate(async n => {
    window.__galaxy.toStage(n);
    await new Promise(r => setTimeout(r, 1100));                         // let the arriving half of the jump finish
    const c = document.getElementById('game'), g = c.getContext('2d'), n2 = {};
    const d = g.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < d.length; i += 4) { const k = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; n2[k] = (n2[k] || 0) + 1; }
    return Object.keys(n2).sort((a, b) => n2[b] - n2[a]).slice(0, 5).join();
  }, n);
  const seen = new Set();
  for (let n = 1; n <= 5; n++) seen.add(await look(n));
  expect(seen.size).toBe(5);
  await page.evaluate(() => { window.__galaxy.toStage(5); window.__galaxy.bossNow(); });
  await expect.poll(() => page.evaluate(() => (window.__galaxy.boss() || {}).arrived), { timeout: 6000 }).toBe(true);   // no harm until it has flown in
  await page.evaluate(() => window.__galaxy.hitBoss(1000));
  await page.keyboard.press('1');              // the win levels you up; the game waits for the choice
  await expect.poll(() => page.evaluate(() => window.__galaxy.stage()), { timeout: 6000 }).toBe(6);
  await page.waitForTimeout(300);
  expect(errors).toEqual([]);
});

test('asteroids look: the galaxy, black hole, ice rings, Earth and graveyard move, and hold still with reduced motion', async ({ page }) => {
  test.setTimeout(60000);
  const errors = await open(page);
  // share of the picture that changes in 0.7 s (2 s for the slow galaxy); on the rings, of the ice glints
  const moved = n => page.evaluate(async n => {
    window.__galaxy.toStage(n);
    await new Promise(r => setTimeout(r, 1100));
    const c = document.getElementById('game'), snap = () => new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer);
    // quietest of three looks: on a busy machine the arriving fade can still be running during the first
    let least = 1;
    for (let k = 0; k < 3; k++) {
      const a = snap(); await new Promise(r => setTimeout(r, n === 1 ? 2000 : 700)); const b = snap();
      const at = [...a.keys()].filter(i => n !== 3 || a[i] === 0xffccd0b4);
      least = Math.min(least, at.filter(i => a[i] !== b[i]).length / at.length);
    }
    return least;
  }, n);
  for (const n of [1, 2, 3, 4, 5]) {   // galaxy, black hole, ice rings, Earth, graveyard
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const calm = await moved(n);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await moved(n), 'stage ' + n).toBeGreaterThan(calm + (n === 1 ? 0.005 : 0.02));   // the galaxy turns very slowly
  }
  expect(errors).toEqual([]);
});

test('asteroids look: beating the graveyard stage plays the planet blowing up, then the next stage starts', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => { window.__galaxy.toStage(5); window.__galaxy.bossNow(); });   // the graveyard is every Mothership stage now
  await expect.poll(() => page.evaluate(() => (window.__galaxy.boss() || {}).arrived), { timeout: 6000 }).toBe(true);
  await page.evaluate(() => window.__galaxy.hitBoss(5000));
  await page.keyboard.press('1');
  await page.waitForTimeout(1900);             // the usual 1.4 s has passed; the finale is still playing
  expect(await page.evaluate(() => window.__galaxy.stage())).toBe(5);
  await expect.poll(() => page.evaluate(() => window.__galaxy.stage()), { timeout: 8000 }).toBe(6);
  expect(errors).toEqual([]);
});
