// Battleship's pixel-art look: harbour palette, chunky whole-number-scaled boards, gameplay unchanged.
const { test, expect } = require('@playwright/test');

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

async function open(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()); });
  await page.goto('/games/battleship.html');
  await page.evaluate(() => document.fonts.ready);
  return errors;
}
async function toCombat(page) {
  await page.click('.level.easy');
  await page.click('#shuffleBtn');
  await page.click('#readyBtn');
  await expect(page.locator('#game')).toHaveAttribute('data-phase', 'combat');
}
// press and release on the middle of an enemy cell (160 art pixels: a 10-pixel frame, then 14 a cell)
async function fireAt(page, r, c) {
  const box = await page.locator('.panel.enemy .board-wrap canvas').boundingBox();
  const x = box.x + ((10 + c * 14 + 7) / 160) * box.width, y = box.y + ((10 + r * 14 + 7) / 160) * box.height;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up();
}

test('battleship: pixel font, crisp canvases, whole-number board scale, no emoji', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('body')).toHaveClass(/\bpx\b/);
  expect(await page.evaluate(() => document.fonts.check('16px "Press Start 2P"'))).toBe(true);
  expect(await page.locator('.menu-main h1').evaluate(el => getComputedStyle(el).fontFamily)).toContain('Press Start');
  expect(EMOJI.test(await page.evaluate(() => document.body.innerText))).toBe(false);
  await toCombat(page);
  const canvases = await page.evaluate(() => [...document.querySelectorAll('canvas')].map(c => getComputedStyle(c).imageRendering));
  for (const r of canvases) expect(r).toMatch(/pixelated|crisp-edges/);
  const boards = await page.evaluate(() => [...document.querySelectorAll('.board-wrap canvas')].filter(c => c.offsetWidth)
    .map(c => ({ w: c.width, h: c.height, css: c.getBoundingClientRect().width })));
  expect(boards.length).toBeGreaterThan(0);
  for (const b of boards) {
    expect([b.w, b.h]).toEqual([160, 160]);
    expect(b.css % 160).toBe(0);   // 2x, 3x ...: every art pixel is a whole square
  }
  // no rounded corners or soft shadows on the game's own pieces
  const round = await page.evaluate(() => [...document.querySelectorAll('#game *, #menu *')].filter(el => parseFloat(getComputedStyle(el).borderTopLeftRadius) > 0).length);
  expect(round).toBe(0);
  expect(EMOJI.test(await page.evaluate(() => document.body.innerText))).toBe(false);
  expect(errors).toEqual([]);
});

test('battleship: still plays: a shot costs a shell, flies, lands and hands the turn over', async ({ page }) => {
  const errors = await open(page);
  await toCombat(page);
  await fireAt(page, 4, 4);
  expect(await page.evaluate(() => [__bs.G.ammo, __bs.G.shots])).toEqual([4, 1]);
  await expect.poll(() => page.evaluate(() => __bs.G.enemy.shots[4][4])).not.toBeNull();
  await expect.poll(() => page.evaluate(() => __bs.G.player.shots.flat().filter(Boolean).length), { timeout: 10000 }).toBe(1);   // the enemy fired back
  expect(errors).toEqual([]);
});

test('battleship: out of shells asks a question in the normal font; answering reloads', async ({ page }) => {
  const errors = await open(page);
  await toCombat(page);
  await page.evaluate(() => { __bs.G.ammo = 0; });
  await fireAt(page, 2, 2);
  await expect(page.locator('.quiz-box')).toBeVisible();
  expect(await page.locator('.quiz-box').evaluate(el => getComputedStyle(el).fontFamily)).not.toContain('Press Start');
  expect(await page.locator('#hud').evaluate(el => getComputedStyle(el).fontFamily)).toContain('Press Start');
  await page.click('.quiz-box .opt[data-opt="0"]');
  await page.click('.quiz-box .btn');
  await expect.poll(() => page.evaluate(() => __bs.G.ammo)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('battleship: the result screen is themed and reports the game to the app', async ({ page }) => {
  const errors = await open(page);
  await toCombat(page);
  await page.evaluate(() => { window.__sent = []; window.parent.postMessage = (m) => window.__sent.push(m); __bs.end(true); });
  await expect(page.locator('.modal.result h2')).toHaveText('Victory!');
  expect(await page.locator('.modal.result h2').evaluate(el => getComputedStyle(el).fontFamily)).toContain('Press Start');
  expect(await page.evaluate(() => window.__sent.map(m => [m.type, m.game, m.won]))).toEqual([['gameEnd', 'battleship', true]]);
  await page.click('#tomenu');
  await expect(page.locator('#menu')).toBeVisible();
  expect(errors).toEqual([]);
});

for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 360, height: 640 }, { width: 1280, height: 800 }]) {
  test(`battleship: fits ${vp.width}x${vp.height} with no sideways scroll and keeps the top-right 64px clear`, async ({ page }) => {
    await page.setViewportSize(vp);
    const errors = await open(page);
    await page.click('.level.easy');
    for (const phase of ['placement', 'combat']) {
      if (phase === 'combat') { await page.click('#shuffleBtn'); await page.click('#readyBtn'); }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.evaluate(() => window.scrollTo(0, 0));   // the page scrolls; the header must be clear when at the top
      const hits = await page.evaluate(() => [...document.querySelectorAll('#game button, #game .badge, #game .ammo, #game h1')].filter(el => {
        const r = el.getBoundingClientRect();
        return r.width && r.right > innerWidth - 64 && r.top < 64;
      }).map(el => el.id || el.className));
      expect(hits).toEqual([]);
      const css = await page.evaluate(() => [...document.querySelectorAll('.board-wrap canvas')].map(c => c.getBoundingClientRect().width).filter(Boolean));
      expect(css.length).toBeGreaterThan(0);
      for (const w of css) expect(w % 160).toBe(0);
    }
    expect(errors).toEqual([]);
  });
}
