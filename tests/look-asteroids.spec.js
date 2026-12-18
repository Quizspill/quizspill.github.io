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
  expect(await page.locator('.hud-top').evaluate(el => getComputedStyle(el.querySelector('.hud-chip')).fontFamily)).toContain('Press Start');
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
  const radii = await page.evaluate(() => [...document.querySelectorAll('.hud-chip,.btn-top button,.joy-base,.joy-knob,.fire-btn,.modal,.btn-primary')]
    .map(e => getComputedStyle(e).borderTopLeftRadius));
  for (const r of radii) expect(r).toBe('0px');
});

test('asteroids look: the top-right 64px stays clear for the app close button', async ({ page }) => {
  await open(page);
  const hit = await page.evaluate(() => {
    const w = innerWidth, out = [];
    for (const el of document.querySelectorAll('.hud-chip,.btn-top button')) {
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
  await page.evaluate(() => { const p = window.__galaxy.player(); window.__galaxy.alien(p.x, innerHeight * 0.3, 0); window.__galaxy.toStage(5); });
  await expect.poll(() => page.evaluate(() => (window.__galaxy.boss() || {}).arrived), { timeout: 6000 }).toBe(true);
  await page.evaluate(() => window.__galaxy.hitBoss(1000));
  await page.waitForTimeout(600);
  expect(errors).toEqual([]);
});
