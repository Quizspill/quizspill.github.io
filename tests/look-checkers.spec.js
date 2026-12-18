const { test, expect } = require('@playwright/test');

// Checkers' workshop look: hand-drawn pixel art at a whole-number scale, same game underneath.
async function open(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push(m.text()); });
  await page.goto('/games/checkers.html');
  await page.evaluate(() => document.fonts.ready);
  return errors;
}

test('checkers look: pixel font, crisp canvases, whole-number scale and no emoji', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('body')).toHaveClass(/\bpx\b/);
  const r = await page.evaluate(() => ({
    canv: [...document.querySelectorAll('canvas')].map(c => getComputedStyle(c).imageRendering),
    board: document.getElementById('board').getBoundingClientRect().width,
    frame: document.querySelector('.frame').getBoundingClientRect().width,
    bd: [document.getElementById('bd').width, document.getElementById('bd').height],
    sprites: ['--px-red', '--px-blue', '--px-crown', '--px-dot', '--px-poof', '--px-sel'].map(v => getComputedStyle(document.documentElement).getPropertyValue(v)),
    text: document.body.innerText,
    overflow: document.documentElement.scrollWidth - innerWidth
  }));
  expect(r.canv.length).toBe(2);
  for (const ir of r.canv) expect(ir).toMatch(/pixelated|crisp-edges/);
  expect(r.bd).toEqual([108, 108]);
  expect(r.board % 96).toBe(0);                 // 8 squares x 12 art pixels, times a whole number
  expect(r.frame).toBe(r.board * 9 / 8);        // the steel frame is 6 art pixels each side
  for (const s of r.sprites) expect(s).toContain('data:image/svg+xml');
  expect(r.text).not.toMatch(/\p{Extended_Pictographic}/u);
  expect(r.overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('checkers look: the game still plays, the robot answers and changes its face', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('.pc')).toHaveCount(24);
  const face = () => page.locator('#rob').innerHTML();
  const idle = await face();
  const box = await page.locator('#board').boundingBox(), s = box.width / 8;
  const click = (r, c) => page.mouse.click(box.x + (c + .5) * s, box.y + (r + .5) * s);
  await click(5, 2);
  await expect(page.locator('.pc.sel')).toHaveCount(1);
  await expect(page.locator('.tg')).toHaveCount(2);
  await click(4, 3);
  await expect(page.locator('#status')).toContainText('RX-9');
  await expect(page.locator('#rob')).toHaveClass(/think/);
  expect(await face()).not.toBe(idle);           // thinking face
  await expect(page.locator('#status')).toContainText('Your move', { timeout: 5000 });
  expect(await page.evaluate(() => b.filter(v => v < 0).length)).toBe(12);
  expect(await page.evaluate(() => KIT.ammo)).toBe(2);
  expect(errors).toEqual([]);
});

test('checkers look: a capture bursts into sparks and a king wears a crown', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => {            // one of yours next to one of the robot's, with an open square behind it
    b = Array(64).fill(0); b[5 * 8 + 2] = 1; b[4 * 8 + 3] = -1; b[0 * 8 + 1] = -1;
    PL.innerHTML = ''; ps.clear(); b.forEach((v, i) => v && mk(i >> 3, i & 7, v)); layout(); startHuman();
  });
  const box = await page.locator('#board').boundingBox(), s = box.width / 8;
  await page.mouse.click(box.x + 2.5 * s, box.y + 5.5 * s);
  await page.mouse.click(box.x + 4.5 * s, box.y + 3.5 * s);
  await expect(page.locator('.pc.gone')).toHaveCount(1);
  expect(await page.locator('.pc.gone').evaluate(e => getComputedStyle(e, '::before').backgroundImage)).toContain('data:image/svg+xml');
  await page.evaluate(() => ps.forEach(e => e.classList.add('k')));
  expect(await page.locator('.pc.k i').first().evaluate(e => getComputedStyle(e).display)).toBe('block');
  expect(errors).toEqual([]);
});

for (const [w, h] of [[390, 844], [844, 390], [360, 640], [1280, 800]]) {
  test(`checkers look: fits ${w}x${h} without sideways scrolling, top-right corner clear`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errors = await open(page);
    const r = await page.evaluate(() => {
      const hit = [...document.querySelectorAll('button,select,#board,.pl')].filter(e => { const b = e.getBoundingClientRect(); return b.right > innerWidth - 64 && b.top < 64; });
      const f = document.querySelector('.frame').getBoundingClientRect();
      return { over: document.documentElement.scrollWidth - innerWidth, hit: hit.length, s: parseInt(getComputedStyle(document.documentElement).getPropertyValue('--s')), fb: f.bottom, fr: f.right };
    });
    expect(r.over).toBeLessThanOrEqual(0);
    expect(r.hit).toBe(0);
    expect(r.s).toBeGreaterThanOrEqual(36);         // at least 3 screen pixels per art pixel on these screens
    expect(r.fb).toBeLessThanOrEqual(h);
    expect(r.fr).toBeLessThanOrEqual(w);
    expect(errors).toEqual([]);
    await page.close();
  });
}
