// Match 3 in the gem-vault pixel look: same game, drawn as crisp pixel gems on a whole-number scale.
const { test, expect } = require('@playwright/test');

async function open(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
  await page.goto('/games/match3.html');
  await page.evaluate(() => document.fonts.ready);
  return errors;
}

// Finds a swap that makes a row or column of 3, reading each gem's picture from the board (the game keeps no test hook).
const findSwap = page => page.evaluate(() => {
  const g = [...Array(6)].map(() => Array(6).fill(null));
  for (const el of document.querySelectorAll('#box .blk')) g[+el.dataset.r][+el.dataset.c] = el.style.backgroundImage;
  const hit = () => {
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
      if (c < 4 && g[r][c] === g[r][c + 1] && g[r][c] === g[r][c + 2]) return true;
      if (r < 4 && g[r][c] === g[r + 1][c] && g[r][c] === g[r + 2][c]) return true;
    }
    return false;
  };
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
    const nr = r + dr, nc = c + dc; if (nr > 5 || nc > 5) continue;
    [g[r][c], g[nr][nc]] = [g[nr][nc], g[r][c]]; const ok = hit(); [g[r][c], g[nr][nc]] = [g[nr][nc], g[r][c]];
    if (ok) return { a: [r, c], b: [nr, nc] };
  }
  return null;
});

test('match3: pixel font, crisp gems on a whole-number scale, 4 gem pictures, no emoji', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('body')).toHaveClass(/\bpx\b/);
  expect(await page.evaluate(() => document.fonts.check('16px "Press Start 2P"'))).toBe(true);
  const info = await page.evaluate(() => {
    const s = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--s'), 10), els = [...document.querySelectorAll('#box .blk')];
    return { s, n: els.length, pics: new Set(els.map(e => e.style.backgroundImage)).size, w: document.getElementById('box').offsetWidth,
      size: els[0].offsetWidth, render: getComputedStyle(els[0]).imageRendering, canv: [...document.querySelectorAll('canvas')].map(c => getComputedStyle(c).imageRendering) };
  });
  expect(info.s).toBeGreaterThanOrEqual(3);
  expect(info.size).toBe(12 * info.s);                         // a gem is 12 art pixels
  expect(info.w).toBe(86 * info.s);                            // the tray is 86 art pixels
  expect(info.n).toBe(36);
  expect(info.pics).toBeLessThanOrEqual(4);
  expect(info.render).toMatch(/pixelated|crisp-edges/);
  for (const r of info.canv) expect(r).toMatch(/pixelated|crisp-edges/);
  await expect(page.locator('#tg')).toHaveText('∞');
  await expect(page.locator('.hint')).toContainText('Endless mode');
  expect(await page.evaluate(() => /\p{Extended_Pictographic}/u.test(document.body.innerText))).toBe(false);
  expect(errors).toEqual([]);
});

test('match3: a matching swap still scores and uses a move', async ({ page }) => {
  const errors = await open(page);
  const s = await findSwap(page);
  test.skip(!s, 'no swap on this board');   // the game shuffles until one exists, so this should not happen
  await page.click(`#box .blk[data-r="${s.a[0]}"][data-c="${s.a[1]}"]`);
  await page.click(`#box .blk[data-r="${s.b[0]}"][data-c="${s.b[1]}"]`);
  await expect.poll(() => page.locator('#sc').textContent().then(Number)).toBeGreaterThanOrEqual(30);
  await expect(page.locator('#am')).toHaveText('7');
  await expect.poll(() => page.locator('#box .blk').count()).toBe(36);   // refilled
  expect(errors).toEqual([]);
});

for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 360, height: 640 }, { width: 1280, height: 800 }]) {
  test(`match3: fits ${vp.width}x${vp.height} without sideways scroll and keeps the close-button corner clear`, async ({ page }) => {
    await page.setViewportSize(vp);
    await open(page);
    const r = await page.evaluate(() => {
      const hit = [...document.querySelectorAll('.side *, .vault')].some(el => { const b = el.getBoundingClientRect(); return b.width && b.right > innerWidth - 64 && b.top < 64; });
      return { scroll: document.documentElement.scrollWidth > innerWidth, corner: hit, bottom: document.querySelector('.vault').getBoundingClientRect().bottom };
    });
    expect(r.scroll).toBe(false);
    expect(r.corner).toBe(false);
    expect(r.bottom).toBeLessThanOrEqual(vp.height);
  });
}
