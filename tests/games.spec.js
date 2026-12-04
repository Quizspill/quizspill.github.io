// The pixel-art look shared by the games (games/pixel.js). Each game is opened on its own page.
const { test, expect } = require('@playwright/test');

const PIXEL_GAMES = ['tetris', 'checkers', 'bubble', 'asteroids', 'towerdefense'];   // more join as they are converted

async function openGame(page, id) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/games/' + id + '.html');
  await page.evaluate(() => document.fonts.ready);
  return errors;
}

for (const id of PIXEL_GAMES) {
  test(`${id}: pixel font and crisp (unblurred) pixels`, async ({ page }) => {
    const errors = await openGame(page, id);
    await expect(page.locator('body')).toHaveClass(/\bpx\b/);
    expect(await page.evaluate(() => document.fonts.check('16px "Press Start 2P"'))).toBe(true);   // bundled font loaded
    const canvases = await page.evaluate(() => [...document.querySelectorAll('canvas')].map(c => getComputedStyle(c).imageRendering));
    for (const r of canvases) expect(r).toMatch(/pixelated|crisp-edges/);
    expect(errors).toEqual([]);
  });
}

test('tetris draws on a small, chunky pixel grid', async ({ page }) => {
  await openGame(page, 'tetris');
  const { w, h } = await page.evaluate(() => ({ w: document.getElementById('board').width, h: document.getElementById('board').height }));
  expect([w, h]).toEqual([80, 160]);
});

test('the quiz question pop-up keeps the normal, easy-to-read font', async ({ page }) => {
  const errors = await openGame(page, 'tetris');
  for (let i = 0; i < 13 && !(await page.locator('.quiz-box').count()); i++) {   // drop pieces until ammo runs out,
    for (let k = 0; k < i % 4 * 2; k++) await page.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowRight');   // spread out so the stack doesn't top out
    await page.keyboard.press(' ');
    await page.waitForTimeout(30);
  }
  await expect(page.locator('.quiz-box')).toBeVisible();
  expect(await page.locator('.quiz-box').evaluate(el => getComputedStyle(el).fontFamily)).not.toContain('Press Start');
  expect(await page.locator('.hud').evaluate(el => getComputedStyle(el).fontFamily)).toContain('Press Start');
  expect(errors).toEqual([]);
});

test('checkers: pieces and the robot are pixel art', async ({ page }) => {
  const errors = await openGame(page, 'checkers');
  await expect(page.locator('.pc')).toHaveCount(24);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--px-red'))).toContain('data:image/svg+xml');
  expect(await page.locator('#rob rect').count()).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});

test('bubble shooter: drawn on a small pixel canvas and can still shoot', async ({ page }) => {
  const errors = await openGame(page, 'bubble');
  expect(await page.evaluate(() => [document.getElementById('cv').width, document.getElementById('cv').height])).toEqual([200, 280]);
  await page.click('#fireBtn');
  await expect(page.locator('#ammoVal')).toContainText('4');
  expect(errors).toEqual([]);
});

test('asteroids: drawn at a third of the screen size, so every pixel is a chunky 3x3 block', async ({ page }) => {
  const errors = await openGame(page, 'asteroids');
  const r = await page.evaluate(() => ({ w: document.getElementById('game').width, sw: innerWidth }));
  expect(r.w).toBe(Math.ceil(r.sw / 3));
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('asteroids: a full XP bar pauses for a level-up and lets you pick 1 of 3 upgrades', async ({ page }) => {
  const errors = await openGame(page, 'asteroids');
  await page.evaluate(() => window.__galaxy.xp(10));       // no questions loaded on its own, so it goes straight to the picker
  await expect(page.locator('.lvl-card')).toHaveCount(3);
  const pick = await page.locator('.lvl-card').first().getAttribute('data-upg');
  await page.locator('.lvl-card').first().click();
  await expect(page.locator('#lvlOverlay')).toHaveCount(0);
  const info = await page.evaluate(() => window.__galaxy.info());
  expect(info.level).toBe(2);
  expect(info.upg[pick]).toBe(1);
  expect(info.open).toBe(false);
  await expect(page.locator('#lvlVal')).toHaveText('LV 2');
  expect(errors).toEqual([]);
});

test('asteroids: a wrong level-up answer asks another question, a right one opens the upgrade picker', async ({ page }) => {
  const errors = await openGame(page, 'asteroids');
  await page.evaluate(() => window.postMessage({ type: 'loadQuiz', quizId: 't', questions: [
    { question: 'One?', options: ['a', 'b', 'c', 'd'], correct: 0 }, { question: 'Two?', options: ['a', 'b', 'c', 'd'], correct: 1 }] }, '*'));
  await page.waitForTimeout(50);
  await page.evaluate(() => window.__galaxy.xp(10));
  await expect(page.locator('.quiz-box h3')).toHaveText('Level up!');
  await page.locator('.quiz-box .opt[data-opt="3"]').click();         // wrong
  await page.locator('.quiz-box .btn').click();
  await expect(page.locator('.quiz-box .qtext')).toHaveText('Two?');  // another question, no picker yet
  await expect(page.locator('.lvl-card')).toHaveCount(0);
  await page.locator('.quiz-box .opt[data-opt="1"]').click();         // right
  await page.locator('.quiz-box .btn').click();
  await expect(page.locator('.lvl-card')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('asteroids: alien ships shoot at you and can be shot down for points and XP', async ({ page }) => {
  const errors = await openGame(page, 'asteroids');
  await page.evaluate(() => { const p = window.__galaxy.player(); window.__galaxy.alien(p.x, innerHeight * 0.2, 0); });  // parked right above the ship
  await expect.poll(() => page.evaluate(() => window.__galaxy.info().shots), { timeout: 5000 }).toBeGreaterThan(0);   // it fires back
  await page.keyboard.down(' ');
  await expect.poll(() => page.evaluate(() => window.__galaxy.info().aliens), { timeout: 8000 }).toBe(0);
  await page.keyboard.up(' ');
  const info = await page.evaluate(() => window.__galaxy.info());
  expect(info.score).toBeGreaterThanOrEqual(250);
  expect(info.xp + (info.level - 1) * 10).toBeGreaterThanOrEqual(5);
  expect(errors).toEqual([]);
});

test('asteroids: every 5th stage is a Mothership boss with a health bar, and beating it moves on', async ({ page }) => {
  const errors = await openGame(page, 'asteroids');
  await page.evaluate(() => window.__galaxy.toStage(5));
  await expect(page.locator('#goalVal')).toHaveText('BOSS');
  await expect.poll(() => page.evaluate(() => (window.__galaxy.boss() || {}).arrived), { timeout: 5000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__galaxy.info().shots), { timeout: 5000 }).toBeGreaterThan(2);   // fires a fan of shots
  expect((await page.evaluate(() => window.__galaxy.boss())).maxHp).toBe(40);
  await page.evaluate(() => window.__galaxy.hitBoss(1000));
  expect(await page.evaluate(() => window.__galaxy.boss())).toBeNull();
  expect((await page.evaluate(() => window.__galaxy.info())).score).toBeGreaterThanOrEqual(2000);
  for (let i = 0; i < 5 && await page.locator('.lvl-card').count(); i++) await page.locator('.lvl-card').first().click();  // the boss XP can level you up
  await expect.poll(() => page.evaluate(() => window.__galaxy.stage()), { timeout: 6000 }).toBe(6);    // endless: the game keeps going
  await page.evaluate(() => window.__galaxy.toStage(10));
  expect((await page.evaluate(() => window.__galaxy.boss())).maxHp).toBe(70);                     // tougher the second time
  expect(errors).toEqual([]);
});

test('castle defense: a wave walks the road, slimes split, and enemies that reach the castle cost hearts', async ({ page }) => {
  const errors = await openGame(page, 'towerdefense');
  const td = () => page.evaluate(() => window.__td.info());
  expect(await page.evaluate(() => { const c = document.getElementById('game'); return [c.width, c.height]; })).toEqual([320, 200]);
  expect((await td()).phase).toBe('build');
  await page.locator('#startBtn').click();
  await expect(page.locator('#startBtn')).toBeHidden();
  await expect.poll(async () => (await td()).enemies, { timeout: 5000 }).toBeGreaterThan(0);
  await page.evaluate(() => window.__td.killAll());                       // the first one was a slime: it splits in two
  expect((await td()).types).toContain('smallslime');
  const len = await page.evaluate(() => window.__td.pathLen());
  await page.evaluate(l => window.__td.spawn('orc', l - 1), len);          // an orc right at the gate
  await expect.poll(async () => (await td()).hearts, { timeout: 3000 }).toBe(17);   // orcs cost 3 hearts
  await page.evaluate(async () => { while (window.__td.info().phase === 'wave') { window.__td.killAll(); await new Promise(r => setTimeout(r, 100)); } });
  await expect(page.locator('#startBtn')).toHaveText('Start wave 2');
  expect((await td()).wave).toBe(2);
  expect(errors).toEqual([]);
});

test('castle defense: losing every heart ends the game and reports the score to the app', async ({ page }) => {
  const errors = await openGame(page, 'towerdefense');
  await page.evaluate(() => { window.__sent = []; window.parent.postMessage = m => window.__sent.push(m); });
  await page.locator('#startBtn').click();
  const len = await page.evaluate(() => window.__td.pathLen());
  await page.evaluate(l => { for (let i = 0; i < 7; i++) window.__td.spawn('orc', l - 1); }, len);
  await expect(page.locator('#resultOverlay')).toBeVisible();
  await expect(page.locator('#resultWave')).toHaveText('Reached wave 1');
  const sent = await page.evaluate(() => window.__sent);
  expect(sent[0]).toMatchObject({ type: 'gameEnd', game: 'towerdefense', won: false });
  expect(errors).toEqual([]);
});

test('castle defense: build defenders off the road with coins, upgrade them, and they defeat enemies for coins', async ({ page }) => {
  const errors = await openGame(page, 'towerdefense');
  const td = () => page.evaluate(() => window.__td.info());
  await expect(page.locator('.build-btn')).toHaveCount(5);   // archer, cannon, wizard, dragon, healer
  expect(await page.evaluate(() => window.__td.canPlace(78, 100))).toBe(false);          // on the road
  // tap-to-build: pick the Archer, then tap open grass next to the first bend of the road
  const spot = await page.evaluate(() => { for (let y = 90; y < 140; y++) for (let x = 50; x < 66; x++) if (window.__td.canPlace(x, y)) return { x, y }; });
  await page.locator('.build-btn').first().click();
  const box = await page.locator('#game').boundingBox();
  await page.mouse.click(box.x + box.width * spot.x / 320, box.y + box.height * spot.y / 200);
  expect((await page.evaluate(() => window.__td.towers())).length).toBe(1);
  expect((await td()).coins).toBe(50);                                                      // 100 - 50
  expect(await page.evaluate(() => window.__td.place('cannon', 30, 120))).toBe(false);    // can't afford it
  // upgrade from the info panel: tap the tower, the panel shows the next level's numbers
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__td.setCoins(500));
  await page.mouse.click(box.x + box.width * spot.x / 320, box.y + box.height * (spot.y - 6) / 200);
  await expect(page.locator('#infoPanel')).toBeVisible();
  await expect(page.locator('#upgradeBtn')).toHaveText('Upgrade 38');
  await page.locator('#upgradeBtn').click();
  await expect(page.locator('#infoName')).toHaveText(/LV 2/);
  const tw = (await page.evaluate(() => window.__td.towers()))[0];
  expect(tw.lvl).toBe(2); expect(tw.dmg).toBeGreaterThan(1); expect(tw.range).toBeGreaterThan(42);
  // a goblin walking past gets shot down and pays out coins
  const before = (await td()).coins;
  await page.evaluate(() => window.__td.spawn('goblin', 60));
  await expect.poll(async () => (await td()).enemies, { timeout: 8000 }).toBe(0);
  expect((await td()).coins).toBe(before + 4);
  expect((await td()).hearts).toBe(20);
  expect(errors).toEqual([]);
});

test('castle defense: wizard bolts slow enemies down', async ({ page }) => {
  const errors = await openGame(page, 'towerdefense');
  await page.evaluate(() => window.__td.setCoins(1000));
  const spot = await page.evaluate(() => { for (let y = 90; y < 140; y++) for (let x = 50; x < 66; x++) if (window.__td.canPlace(x, y)) return { x, y }; });
  expect(await page.evaluate(s => window.__td.place('wizard', s.x, s.y), spot)).toBe(true);
  await page.evaluate(() => window.__td.spawn('orc', 60));
  await expect.poll(() => page.evaluate(() => (window.__td.enemyList()[0] || {}).slow), { timeout: 5000 }).toBe(true);
  expect(errors).toEqual([]);
});

test('castle defense: 3 questions after each wave pay coins, then the Start button comes back', async ({ page }) => {
  const errors = await openGame(page, 'towerdefense');
  await page.evaluate(() => window.postMessage({ type: 'loadQuiz', quizId: 't', questions: [
    { question: 'One?', options: ['a', 'b', 'c', 'd'], correct: 0 }, { question: 'Two?', options: ['a', 'b', 'c', 'd'], correct: 1 }] }, '*'));
  await page.waitForTimeout(50);
  await page.locator('#startBtn').click();
  await page.evaluate(async () => { while (window.__td.info().phase === 'wave') { window.__td.killAll(); await new Promise(r => setTimeout(r, 100)); } });
  const c0 = (await page.evaluate(() => window.__td.info())).coins;
  await expect(page.locator('.quiz-box h3')).toHaveText('Wave cleared! Question 1 of 3');
  await expect(page.locator('#startBtn')).toBeHidden();                     // no starting the next wave mid-questions
  await page.locator('.quiz-box .opt[data-opt="0"]').click(); await page.locator('.quiz-box .btn').click();   // right: +30
  await expect(page.locator('.quiz-box h3')).toHaveText('Wave cleared! Question 2 of 3');
  await page.locator('.quiz-box .opt[data-opt="0"]').click(); await page.locator('.quiz-box .btn').click();   // wrong: +5
  await page.locator('.quiz-box .opt[data-opt="0"]').click(); await page.locator('.quiz-box .btn').click();   // right: +30
  await expect(page.locator('#startBtn')).toBeVisible();
  expect((await page.evaluate(() => window.__td.info())).coins).toBe(c0 + 65);
  expect(errors).toEqual([]);
});

test('castle defense: Get coins pauses the wave for one question', async ({ page }) => {
  const errors = await openGame(page, 'towerdefense');
  await page.evaluate(() => window.postMessage({ type: 'loadQuiz', quizId: 't', questions: [{ question: 'One?', options: ['a', 'b', 'c', 'd'], correct: 0 }] }, '*'));
  await page.waitForTimeout(50);
  await page.locator('#startBtn').click();
  await expect.poll(() => page.evaluate(() => window.__td.info().enemies), { timeout: 5000 }).toBeGreaterThan(0);
  await page.locator('#coinBtn').click();
  await expect(page.locator('.quiz-box h3')).toHaveText('Get coins');
  const frozen = await page.evaluate(() => window.__td.enemyList()[0].x);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.__td.enemyList()[0].x)).toBe(frozen);   // nothing moves while the question is open
  await page.locator('.quiz-box .opt[data-opt="0"]').click(); await page.locator('.quiz-box .btn').click();
  expect((await page.evaluate(() => window.__td.info())).coins).toBe(125);
  expect(errors).toEqual([]);
});

// finds an open spot near the road's first bend and builds there
async function buildNear(page, type) {
  return page.evaluate(t => { for (let x = 90; x < 125; x++) for (let y = 92; y < 140; y++) if (window.__td.place(t, x, y)) return { x, y }; return null; }, type);
}

test('castle defense: goblin archers stop to shoot defenders; Repair costs coins; a destroyed defender is gone', async ({ page }) => {
  const errors = await openGame(page, 'towerdefense');
  await page.evaluate(() => window.__td.setCoins(500));
  expect(await buildNear(page, 'cannon')).not.toBeNull();
  await page.evaluate(() => window.__td.spawn('gobarcher', 120));
  await expect.poll(() => page.evaluate(() => window.__td.towers()[0].hp), { timeout: 5000 }).toBeLessThan(30);   // it got shot
  const t = (await page.evaluate(() => window.__td.towers()))[0];
  const coins = (await page.evaluate(() => window.__td.info())).coins;
  expect(await page.evaluate(() => window.__td.repair(0))).toBe(true);
  expect((await page.evaluate(() => window.__td.towers()))[0].hp).toBe(t.maxHp);
  expect((await page.evaluate(() => window.__td.info())).coins).toBe(coins - Math.ceil((t.maxHp - t.hp) * 0.5));
  await page.evaluate(() => window.__td.hurtTower(0, 999));
  expect(await page.evaluate(() => window.__td.towers().length)).toBe(0);
  expect(errors).toEqual([]);
});

test('castle defense: the Healer heals nearby defenders and the Dragon burns a group at once', async ({ page }) => {
  const errors = await openGame(page, 'towerdefense');
  await page.evaluate(() => window.__td.setCoins(1000));
  await buildNear(page, 'archer');
  const h = await page.evaluate(() => { const a = window.__td.towers()[0];
    for (let dx = -30; dx <= 30; dx++) for (let dy = -30; dy <= 30; dy++) if (Math.hypot(dx, dy) < 30 && window.__td.place('healer', a.x + dx, a.y + dy)) return true; return false; });
  expect(h).toBe(true);
  await page.evaluate(() => window.__td.hurtTower(0, 10));
  await expect.poll(() => page.evaluate(() => window.__td.towers()[0].hp), { timeout: 8000 }).toBe(20);   // healed back to full
  // dragon: three orcs bunched together all get hurt by its fire (clear the archer and healer first)
  await page.evaluate(() => { window.__td.hurtTower(0, 999); window.__td.hurtTower(0, 999); });
  expect(await buildNear(page, 'dragon')).not.toBeNull();
  await page.evaluate(() => { for (let i = 0; i < 3; i++) window.__td.spawn('orc', 115 + i * 2); });
  await expect.poll(() => page.evaluate(() => window.__td.enemyList().filter(e => e.hp < 16).length), { timeout: 6000 }).toBe(3);
  expect(errors).toEqual([]);
});
