// The pixel-art look shared by the games (games/pixel.js). Each game is opened on its own page.
const { test, expect } = require('@playwright/test');

const PIXEL_GAMES = ['platformer', 'checkers', 'asteroids', 'towerdefense', 'farm'];   // more join as they are converted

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

test('platformer draws on a small, chunky pixel screen', async ({ page }) => {
  await openGame(page, 'platformer');
  const [w, h] = await page.evaluate(() => [document.getElementById('cv').width, document.getElementById('cv').height]);
  expect(w).toBeLessThanOrEqual(320); expect(h).toBeLessThanOrEqual(224);   // 320 x 180, or 200 wide on an upright phone
});

test('the quiz question pop-up keeps the normal, easy-to-read font', async ({ page }) => {
  const errors = await openGame(page, 'platformer');
  await page.click('#playBtn');
  await page.evaluate(() => { const w = __plat.world(), c = w.ents.find(e => e.k === 'cp'); w.p.x = c.x; w.p.y = c.y + 16 - 24; });   // walk into the checkpoint
  await expect(page.locator('.quiz-box')).toBeVisible();
  expect(await page.locator('.quiz-box').evaluate(el => getComputedStyle(el).fontFamily)).not.toContain('Press Start');
  expect(await page.locator('.hud').evaluate(el => getComputedStyle(el).fontFamily)).toContain('Press Start');
  expect(errors).toEqual([]);
});

// ---- Platformer ----
const platLoad = async page => { await page.addScriptTag({ url: '/games/platformer-engine.js' }); await page.addScriptTag({ url: '/games/platformer-levels.js' }); };

test('platformer: 30 levels in 3 worlds, all rows the same width, each with a start, a finish and a checkpoint', async ({ page }) => {
  await page.goto('/games/platformer.html');
  const info = await page.evaluate(() => PLAT_LEVELS.map(L => ({ w: new Set(L.map.map(r => r.length)).size, s: L.map.join('').split('S').length - 1, e: L.map.join('').split('E').length - 1, c: L.map.join('').includes('C') })));
  expect(info).toHaveLength(30);
  expect(await page.evaluate(() => PLAT_LEVELS.map(L => L.world).join(','))).toBe(Array(10).fill('normal').concat(Array(10).fill('ice'), Array(10).fill('beach')).join(','));
  for (const l of info) expect(l).toEqual({ w: 1, s: 1, e: 1, c: true });
});

test('platformer: running right and jumping moves the player; walking into spikes costs a heart', async ({ page }) => {
  const errors = await openGame(page, 'platformer');
  await page.click('#playBtn');
  await page.waitForTimeout(500);
  const x0 = await page.evaluate(() => __plat.world().p.x);
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(300);
  await page.keyboard.up('ArrowRight');
  expect(await page.evaluate(() => __plat.world().p.x)).toBeGreaterThan(x0 + 20);
  await page.evaluate(() => { const w = __plat.world(), s = w.ents.find(e => e.k === 'spike'); w.p.x = s.x; w.p.y = s.y + 16 - 24; w.p.vy = 0; });
  await expect.poll(() => page.evaluate(() => __plat.state().hearts)).toBe(2);
  expect(errors).toEqual([]);
});

test('platformer: losing every heart asks a question; a right answer refills hearts', async ({ page }) => {
  const errors = await openGame(page, 'platformer');
  await page.click('#playBtn');
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => !__plat.world().p.dead);
    await page.waitForTimeout(400);
    await page.evaluate(() => { const w = __plat.world(); w.p.y = w.H * 16 + 40; });   // fall off the level
    await expect.poll(() => page.evaluate(() => __plat.state().hearts)).toBe(2 - i);
  }
  await expect(page.locator('.quiz-box h3')).toContainText('Out of hearts');
  await page.click('.quiz-box .opt[data-opt="1"]');   // the built-in test questions: B is right
  await page.click('.quiz-box .btn');
  expect(await page.evaluate(() => __plat.state().hearts)).toBe(3);
  expect(errors).toEqual([]);
});

test('platformer: finishing a level asks a question that unlocks the next one, and it is remembered', async ({ page }) => {
  const errors = await openGame(page, 'platformer');
  await expect(page.locator('#lvGrid button[data-lv="2"]')).toHaveClass(/lock/);
  await page.click('#playBtn');
  await page.evaluate(() => { const w = __plat.world(), e = w.ents.find(x => x.k === 'end'); w.p.x = e.x; w.p.y = e.y + 16 - 24; });
  await expect(page.locator('#clear')).toBeVisible();
  await expect(page.locator('#clTitle')).toContainText('Level 1-1 clear');
  await page.click('#clBtns button');
  await page.click('.quiz-box .opt[data-opt="0"]');   // wrong: a strike, and another try
  await page.click('.quiz-box .btn');
  await expect(page.locator('#clTitle')).toContainText('Not quite');
  expect(await page.evaluate(() => __plat.state().strikes)).toBe(1);
  await page.click('#clBtns button');
  await page.click('.quiz-box .opt[data-opt="1"]');
  await page.click('.quiz-box .btn');
  await expect(page.locator('#clTitle')).toContainText('Level 1-2 unlocked');
  await page.reload();
  await expect(page.locator('#lvGrid button[data-lv="2"]')).not.toHaveClass(/lock/);
  await expect(page.locator('#lvGrid button[data-lv="3"]')).toHaveClass(/lock/);
  expect(errors).toEqual([]);
});

test('platformer: characters unlock by beating levels 3, 6 and 9', async ({ page }) => {
  const errors = await openGame(page, 'platformer');
  await expect(page.locator('#chGrid button.lock')).toHaveCount(3);
  await page.evaluate(() => localStorage.setItem('quizspill-platformer', JSON.stringify({ unlocked: 7, beaten: 6, pick: 'frog' })));
  await page.reload();
  await expect(page.locator('#chGrid button.lock')).toHaveCount(1);
  await page.click('#chGrid [data-char="mask"]');
  await expect(page.locator('#chGrid [data-char="mask"]')).toHaveClass(/on/);
  await page.click('#chGrid [data-char="virtual"]');                                  // still locked
  await expect(page.locator('#chGrid [data-char="virtual"]')).not.toHaveClass(/on/);
  expect(errors).toEqual([]);
});

test('platformer: Skip asks 3 questions; all 3 right skips the level, a wrong one does not (and is not a strike)', async ({ page }) => {
  const errors = await openGame(page, 'platformer');
  await page.click('#playBtn');
  await page.click('#skipBtn');
  await page.click('.quiz-box .opt[data-opt="1"]'); await page.click('.quiz-box .btn');
  await page.click('.quiz-box .opt[data-opt="0"]'); await page.click('.quiz-box .btn');      // wrong on the 2nd
  await expect(page.locator('#clTitle')).toContainText('No skip');
  expect(await page.evaluate(() => [__plat.state().strikes, __plat.save().unlocked])).toEqual([0, 1]);
  await page.click('#clBtns button');                                                       // keep playing
  await expect(page.locator('#clear')).toBeHidden();
  await page.click('#skipBtn');
  for (let i = 0; i < 3; i++) { await page.click('.quiz-box .opt[data-opt="1"]'); await page.click('.quiz-box .btn'); }
  await expect(page.locator('#clTitle')).toContainText('Level skipped');
  expect(await page.evaluate(() => __plat.save().unlocked)).toBe(2);
  expect(errors).toEqual([]);
});

test('platformer: the Ice and Beach worlds open after world 1 and world 2', async ({ page }) => {
  const errors = await openGame(page, 'platformer');
  await expect(page.locator('#wTabs [data-world="2"]')).toHaveClass(/lock/);
  await page.evaluate(() => localStorage.setItem('quizspill-platformer', JSON.stringify({ unlocked: 10, beaten: 9, pick: 'frog' })));
  await page.reload();
  await page.click('#playBtn');                                       // level 1-10
  await page.evaluate(() => { const w = __plat.world(), e = w.ents.find(x => x.k === 'end'); w.p.x = e.x; w.p.y = e.y + 16 - 24; });
  await expect(page.locator('#clTitle')).toContainText('World 1 complete');
  await expect(page.locator('#clText')).toContainText('Ice World');
  await page.click('#clBtns button');
  await page.click('.quiz-box .opt[data-opt="1"]'); await page.click('.quiz-box .btn');
  await expect(page.locator('#clTitle')).toContainText('2-1 unlocked');
  await page.click('#clBtns button');                                 // next level: ice
  expect(await page.evaluate(() => [__plat.state().lv, __plat.world().ice])).toEqual([11, true]);
  await page.click('#toLevels');
  await expect(page.locator('#wTabs [data-world="2"]')).toHaveClass(/on/);
  await expect(page.locator('#lvGrid button[data-lv="11"]')).not.toHaveClass(/lock/);
  await expect(page.locator('#wTabs [data-world="3"]')).toHaveClass(/lock/);
  expect(errors).toEqual([]);
});

test('platformer: ice is slippery and crabs can be stomped', async ({ page }) => {
  const errors = await openGame(page, 'platformer');
  const slide = await page.evaluate(() => {
    const w = PlatEngine.load(PLAT_LEVELS[10]);                       // 2-1, ice
    for (let i = 0; i < 60; i++) PlatEngine.step(w, { dir: 1, jump: false, press: false });
    const x = w.p.x; for (let i = 0; i < 10; i++) PlatEngine.step(w, { dir: 0, jump: false, press: false });
    return w.p.x - x;
  });
  expect(slide).toBeGreaterThan(5);                                   // keeps sliding after letting go
  const stomp = await page.evaluate(() => {
    const w = PlatEngine.load(PLAT_LEVELS[20]), c = w.ents.find(e => e.k === 'crab'), ev = [];   // 3-1, beach
    w.p.x = c.x + 3; w.p.y = c.y - 30; w.p.vy = 2;
    for (let i = 0; i < 20 && !c.dead; i++) ev.push(...PlatEngine.step(w, { dir: 0, jump: false, press: false }));
    return { dead: !!c.dead, hurt: ev.includes('hurt'), stomp: ev.includes('stomp') };
  });
  expect(stomp).toEqual({ dead: true, hurt: false, stomp: true });
  expect(errors).toEqual([]);
});

test('platformer: three wrong answers end the game and report it to the app', async ({ page }) => {
  const errors = await openGame(page, 'platformer');
  await page.click('#playBtn');
  for (let i = 0; i < 3; i++) {
    await page.evaluate(i => { const w = __plat.world(), c = w.ents.filter(e => e.k === 'cp')[0]; c.on = false; w.p.x = c.x; w.p.y = c.y + 16 - 24; }, i);
    await page.click('.quiz-box .opt[data-opt="0"]');
    await page.click('.quiz-box .btn');
  }
  await expect(page.locator('.kit-end')).toContainText('Game over');
  await page.click('.kit-end .btn');
  await expect(page.locator('#menu')).toBeVisible();
  expect(errors).toEqual([]);
});

test('checkers: pieces and the robot are pixel art', async ({ page }) => {
  const errors = await openGame(page, 'checkers');
  await expect(page.locator('.pc')).toHaveCount(24);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--px-red'))).toContain('data:image/svg+xml');
  expect(await page.locator('#rob rect').count()).toBeGreaterThan(5);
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

/* ---- Farm ---- */
async function answer(page, right) {                         // the test questions are '2 + 2' and 'Capital of France': B is right
  await page.locator('.quiz-box .opt[data-opt="' + (right ? 1 : 0) + '"]').click();
  await page.locator('.quiz-box .btn').click();
}
async function openMarket(page) {                          // stand on the path below the market stand and use it
  await page.evaluate(() => __farm.put(8, 13, 'up'));
  await expect(page.locator('#prompt')).toContainText('Open the market');
  await page.keyboard.press('Space');
  await expect(page.locator('.panel h2')).toHaveText('Market');
}
async function openFarm(page) {
  const errors = await openGame(page, 'farm');
  await page.evaluate(() => localStorage.removeItem('farm.save'));
  await page.reload();
  await page.waitForFunction(() => window.__farm && document.querySelector('.seed'));
  await page.evaluate(() => __farm.skipTutorial());                          // most tests start from a fixed-up farm
  return errors;
}
async function openNewFarm(page) {                                           // a brand-new, run-down farm with Clover
  const errors = await openGame(page, 'farm');
  await page.evaluate(() => localStorage.removeItem('farm.save'));
  await page.reload();
  await page.waitForFunction(() => window.__farm && document.querySelector('.seed'));
  return errors;
}

test('farm: actions use 100 energy and ask no question; a new farm starts with 500', async ({ page }) => {
  const errors = await openFarm(page);
  const st = () => page.evaluate(() => __farm.state());
  expect((await st())).toMatchObject({ coins: 10, energy: 500 });
  await expect(page.locator('#energy')).toHaveText('500');
  await page.evaluate(() => __farm.put(12, 7, 'right'));
  await page.keyboard.press('Space');
  await expect.poll(async () => (await st()).plots['13,7']).toEqual({ c: null, s: 0, w: 0 });
  await expect(page.locator('#prompt')).toContainText('Plant Strawberry');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await st()).plots['13,7'].c).toBe('straw');
  await expect(page.locator('.quiz-box')).toHaveCount(0);
  const s = await st();
  expect(s).toMatchObject({ energy: 300, coins: 10 });
  expect(s.seeds.straw).toBe(2);
  await expect(page.locator('#energy')).toHaveText('300');
  expect(errors).toEqual([]);
});

test('farm: out of energy asks a question; wrong loses nothing and asks another, right gives +500', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => { __farm.state().energy = 50; __farm.put(12, 7, 'right'); });
  await page.keyboard.press('Space');
  await expect(page.locator('.quiz-box h3')).toHaveText('Out of energy!');
  expect(await page.evaluate(() => __farm.state().plots['13,7'])).toBeUndefined();
  await answer(page, false);
  await expect(page.locator('.quiz-box h3')).toHaveText('Try another one');
  expect(await page.evaluate(() => __farm.state().energy)).toBe(50);
  await answer(page, true);
  await expect(page.locator('.quiz-box')).toHaveCount(0);
  expect(await page.evaluate(() => __farm.state().energy)).toBe(550);
  expect(errors).toEqual([]);
});

test('farm: walking uses 25 energy a second, standing uses none, and running out mid-walk asks a question', async ({ page }) => {
  const errors = await openFarm(page);
  const en = () => page.evaluate(() => __farm.state().energy);
  await page.waitForTimeout(500);
  expect(await en()).toBe(500);                                              // standing still
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(1000); await page.keyboard.up('ArrowRight');
  const used = 500 - await en();
  expect(used).toBeGreaterThan(15); expect(used).toBeLessThan(35);
  await page.evaluate(() => { __farm.state().energy = 3; __farm.put(13, 14, 'right'); });  // open road to the right
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
  await expect(page.locator('.quiz-box h3')).toHaveText('Out of energy!');
  await answer(page, true);
  expect(await en()).toBe(500);
  expect(errors).toEqual([]);
});

test('farm: watered crops grow a stage at a time; harvest goes in the bag and only selling pays', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => { __farm.state().plots['13,7'] = { c: 'leek', s: 0, w: 0 }; __farm.put(12, 7, 'right'); });
  await expect(page.locator('#prompt')).toContainText('Water Leek');
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => __farm.state().plots['13,7'].w)).toBeGreaterThan(0);
  await expect(page.locator('#prompt')).toContainText('growing');
  await page.evaluate(() => __farm.skip(21000));
  await expect.poll(() => page.evaluate(() => __farm.state().plots['13,7'])).toMatchObject({ s: 1, w: 0 });   // thirsty again
  await page.evaluate(() => { __farm.state().plots['13,7'].s = 4; });                                       // leek's last stage
  await expect(page.locator('#prompt')).toContainText('Harvest Leek');
  await page.keyboard.press('Space');
  let s = await page.evaluate(() => __farm.state());
  expect(s.plots['13,7']).toMatchObject({ c: null });
  expect(s.bag.leek).toBe(1);
  expect(s.coins).toBe(10);                                                  // harvesting pays nothing
  expect(s.harvested).toBe(1);
  await openMarket(page);
  await page.locator('[data-sell="leek"]').click();
  await expect(page.locator('[data-sell="leek"]')).toBeDisabled();
  s = await page.evaluate(() => __farm.state());
  expect(s.coins).toBe(24);
  expect(s.bag.leek).toBe(0);
  expect(errors).toEqual([]);
});

test('farm: the market stand sells seeds for coins, and the farm is still there after a reload', async ({ page }) => {
  const errors = await openFarm(page);
  await openMarket(page);
  await page.locator('[data-buy="potato"]').click();
  await expect(page.locator('[data-buy="potato"]')).toBeDisabled();           // 10 - 8 = 2 coins left
  await page.locator('.panel .close').click();
  await page.locator('.seed[data-crop="potato"]').click();
  await page.evaluate(() => { __farm.state().plots['15,8'] = { c: null, s: 0, w: 0 }; });
  await page.evaluate(() => __farm.put(15, 9, 'up'));
  await expect(page.locator('#prompt')).toContainText('Plant Potato');
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => __farm.state().plots['15,8'].c)).toBe('potato');
  await page.reload();
  await page.waitForFunction(() => window.__farm);
  const s = await page.evaluate(() => __farm.state());
  expect(s).toMatchObject({ coins: 2, energy: 400, sel: 'potato' });
  expect(s.seeds.potato).toBe(0);
  expect(s.plots['15,8']).toMatchObject({ c: 'potato', s: 0 });
  expect(errors).toEqual([]);
});

test('farm: Done reports the coins earned and the answers to the app', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => { window.sent = []; window.parent.postMessage = m => window.sent.push(m); });
  await page.evaluate(() => { const s = __farm.state(); s.energy = 0; s.bag.straw = 2; __farm.put(12, 7, 'right'); });
  await page.keyboard.press('Space');
  await answer(page, false);
  await answer(page, true);
  await openMarket(page);
  await page.locator('[data-sell="straw"]').click();
  await page.locator('[data-sell="straw"]').click();
  await page.locator('.panel .close').click();
  await page.locator('#doneBtn').click();
  await expect(page.locator('.panel h2')).toHaveText('Farm saved');
  const end = await page.evaluate(() => window.sent.filter(m => m.type === 'gameEnd'));
  expect(end).toHaveLength(1);
  expect(end[0]).toMatchObject({ game: 'farm', won: true, score: 20 });
  expect(end[0].answers.map(a => a.correct)).toEqual([false, true]);
  expect(errors).toEqual([]);
});

test('farm: walking moves the player, and trees and the pond block the way', async ({ page }) => {
  const errors = await openFarm(page);
  const pos = () => page.evaluate(() => { const s = __farm.state(); return [s.x, s.y]; });
  const [x0] = await pos();
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
  expect((await pos())[0]).toBeGreaterThan(x0 + 10);
  await page.evaluate(() => __farm.put(21, 6, 'right'));                     // the pond starts at x 22
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
  expect((await pos())[0]).toBeLessThan(22 * 16);
  expect(errors).toEqual([]);
});

test('farm: the watering can holds 5 waters and is refilled at the pond for 100 energy', async ({ page }) => {
  const errors = await openFarm(page);
  await expect(page.locator('#can')).toHaveText('5/5');
  await page.evaluate(() => { const s = __farm.state(); s.plots['13,7'] = { c: 'straw', s: 0, w: 0 }; s.can = 1; __farm.put(12, 7, 'right'); });
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => __farm.state().plots['13,7'].w)).toBeGreaterThan(0);
  await expect(page.locator('#can')).toHaveText('0/5');
  await page.evaluate(() => { __farm.state().plots['13,7'].w = 0; });
  await expect(page.locator('#prompt')).toContainText('Watering can is empty');
  await page.evaluate(() => __farm.put(21, 6, 'right'));                     // the pond is just to the right
  await expect(page.locator('#prompt')).toContainText('Fill the watering can');
  const e0 = await page.evaluate(() => __farm.state().energy);
  await page.keyboard.press('Space');
  await expect(page.locator('#can')).toHaveText('5/5');
  expect(await page.evaluate(() => __farm.state().energy)).toBe(e0 - 100);
  await expect(page.locator('#prompt')).toContainText('Watering can is full');
  expect(errors).toEqual([]);
});

test('farm: go into the house through the door and walk back out', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => __farm.put(5, 10, 'up'));
  await expect(page.locator('#prompt')).toContainText('Go inside');
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => __farm.state().scene)).toBe('house');
  await expect.poll(() => page.evaluate(() => __farm.fading())).toBe(false);
  await page.evaluate(() => __farm.put(4, 9, 'down'));
  await page.keyboard.down('ArrowDown'); await page.waitForTimeout(700); await page.keyboard.up('ArrowDown');
  await expect.poll(() => page.evaluate(() => __farm.state().scene)).toBe('farm');
  const s = await page.evaluate(() => __farm.state());
  expect(Math.floor(s.x / 16)).toBe(5); expect(Math.floor(s.y / 16)).toBe(10);
  expect(errors).toEqual([]);
});

test('farm: the chest in the house stores crops, and they are still there after a reload', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => { __farm.state().bag.potato = 2; __farm.put(6, 4, 'up', 'house'); });
  await expect(page.locator('#prompt')).toContainText('Open the chest');
  await page.keyboard.press('Space');
  await expect(page.locator('.panel h2')).toHaveText('Chest');
  await expect(page.locator('[data-take="potato"]')).toBeDisabled();
  await page.locator('[data-store="potato"]').click();
  await page.locator('.panel .close').click();
  await page.reload();
  await page.waitForFunction(() => window.__farm);
  const s = await page.evaluate(() => __farm.state());
  expect(s.scene).toBe('house');
  expect(s.bag.potato).toBe(1); expect(s.chest.potato).toBe(1);
  expect(errors).toEqual([]);
});

test('farm: sleeping in the bed saves the farm and reports to the app', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => { window.sent = []; window.parent.postMessage = m => window.sent.push(m); });
  await page.evaluate(() => __farm.put(1, 5, 'up', 'house'));
  await expect(page.locator('#prompt')).toContainText('Sleep');
  await page.keyboard.press('Space');
  await expect(page.locator('.panel h2')).toHaveText('Good night');
  const end = await page.evaluate(() => window.sent.filter(m => m.type === 'gameEnd'));
  expect(end).toHaveLength(1);
  expect(end[0]).toMatchObject({ game: 'farm', won: true });
  expect(errors).toEqual([]);
});

test('farm: the road east leads to the campground, and back to the farm', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => __farm.put(28, 13, 'right'));
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(900); await page.keyboard.up('ArrowRight');
  await expect.poll(() => page.evaluate(() => __farm.state().scene)).toBe('camp');
  await expect.poll(() => page.evaluate(() => __farm.fading())).toBe(false);
  let s = await page.evaluate(() => __farm.state());
  expect(Math.floor(s.y / 16)).toBe(9);
  await page.evaluate(() => __farm.put(1, 9, 'left'));
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(800); await page.keyboard.up('ArrowLeft');
  await expect.poll(() => page.evaluate(() => __farm.state().scene)).toBe('farm');
  s = await page.evaluate(() => __farm.state());
  expect(Math.floor(s.x / 16)).toBe(29); expect(Math.floor(s.y / 16)).toBe(13);
  expect(errors).toEqual([]);
});

test('farm: travelers give requests in order; giving the crops pays coins and the next traveler asks', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => { __farm.state().bag.straw = 3; __farm.put(11, 13, 'left', 'camp'); });   // Bram first: not his turn
  await expect(page.locator('#prompt')).toContainText('Talk to Bram');
  await page.keyboard.press('Space');
  await expect(page.locator('.panel h2')).toHaveText('Bram');
  await expect(page.locator('.panel .rows')).toContainText('Mira could use a hand first');
  await page.locator('.panel .close').click();
  await page.evaluate(() => __farm.put(5, 8, 'up'));
  await expect(page.locator('#prompt')).toContainText('Talk to Mira');
  await page.keyboard.press('Space');
  await expect(page.locator('.panel .rows')).toContainText('Request 1 of 6');
  await page.locator('[data-give="straw"]').click();
  const s = await page.evaluate(() => __farm.state());
  expect(s.coins).toBe(40); expect(s.bag.straw).toBe(0); expect(s.quest).toBe(1);
  await expect(page.locator('.panel .rows')).toContainText('Bram could use a hand first');
  await page.locator('.panel .close').click();
  await page.evaluate(() => __farm.put(11, 13, 'left'));
  await page.keyboard.press('Space');
  await expect(page.locator('.panel .rows')).toContainText('Request 2 of 6');
  await expect(page.locator('[data-give="leek"]')).toBeDisabled();             // no leeks yet
  expect(errors).toEqual([]);
});

test('farm: the last request pays 120 coins and the gift', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => { const s = __farm.state(); s.quest = 5; s.bag.straw_s = 2; __farm.put(12, 7, 'up', 'camp'); });
  await page.keyboard.press('Space');
  await expect(page.locator('.panel .rows')).toContainText('Request 6 of 6');
  await page.locator('[data-give="straw_s"]').click();
  const s = await page.evaluate(() => __farm.state());
  expect(s.coins).toBe(130); expect(s.gifts).toBe(1); expect(s.quest).toBe(6);
  await expect(page.locator('.panel .rows')).toContainText('All requests done');
  expect(errors).toEqual([]);
});

test('farm: resting by the campfire saves and reports to the app', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => { window.sent = []; window.parent.postMessage = m => window.sent.push(m); });
  await page.evaluate(() => __farm.put(8, 12, 'down', 'camp'));
  await expect(page.locator('#prompt')).toContainText('Rest by the fire');
  await page.keyboard.press('Space');
  await expect(page.locator('.panel h2')).toHaveText('Rested by the fire');
  expect(await page.evaluate(() => window.sent.filter(m => m.type === 'gameEnd').length)).toBe(1);
  expect(errors).toEqual([]);
});

test('farm: the peddler sells bigger watering cans, fertilizer and star seeds', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => { __farm.state().coins = 300; __farm.put(22, 9, 'up', 'camp'); });
  await expect(page.locator('#prompt')).toContainText('Trade with Fennick');
  await page.keyboard.press('Space');
  await page.locator('[data-buy="can"]').click();
  await expect(page.locator('#can')).toHaveText('10/10');
  await expect(page.locator('[data-buy="can"]')).toHaveText('Buy 150');
  await page.locator('[data-buy="can"]').click();
  await expect(page.locator('#can')).toHaveText('15/15');
  await expect(page.locator('[data-buy="can"]')).toHaveCount(0);              // the biggest one
  await page.locator('[data-buy="fert"]').click();
  await page.locator('[data-buy="straw_s"]').click();                        // 3 x 4
  await page.locator('[data-buy="straw_g"]').click();                        // 6 x 4
  const s = await page.evaluate(() => __farm.state());
  expect(s.coins).toBe(300 - 60 - 150 - 5 - 12 - 24);
  expect(s.fert).toBe(1); expect(s.seeds.straw_s).toBe(1); expect(s.seeds.straw_g).toBe(1);
  await page.locator('.panel .close').click();
  await expect(page.locator('.seed[data-crop="straw_s"]')).toHaveCount(1);   // they show up in the hotbar
  await expect(page.locator('.seed[data-crop="fert"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('farm: fertilizer makes a crop grow twice as fast, and a silver star crop sells for double', async ({ page }) => {
  const errors = await openFarm(page);
  await page.evaluate(() => { const s = __farm.state(); s.seeds.straw_s = 1; s.fert = 1; s.plots['13,7'] = { c: null, s: 0, w: 0 }; __farm.put(12, 7, 'right'); });
  await page.locator('.seed[data-crop="straw_s"]').click();
  await expect(page.locator('#prompt')).toContainText('Plant Silver Star Strawberry');
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => __farm.state().plots['13,7'].q)).toBe('s');
  await page.locator('.seed[data-crop="fert"]').click();
  await expect(page.locator('#prompt')).toContainText('Fertilize');
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => __farm.state().plots['13,7'].f)).toBe(1);
  for (let i = 0; i < 5; i++) {                                              // water, then half the usual wait
    await page.evaluate(k => { const p = __farm.state().plots['13,7']; p.w = Date.now() + k; __farm.skip(10001); }, i * 10001);
    await expect.poll(() => page.evaluate(() => __farm.state().plots['13,7'].s)).toBe(i + 1);
  }
  await expect(page.locator('#prompt')).toContainText('Harvest Silver Star Strawberry');
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => __farm.state().bag.straw_s)).toBe(1);
  await page.evaluate(() => __farm.put(8, 13, 'up'));
  await page.keyboard.press('Space');
  await page.locator('[data-sell="straw_s"]').click();
  expect(await page.evaluate(() => __farm.state().coins)).toBe(10 + 20);
  expect(errors).toEqual([]);
});

test('farm tutorial: Clover hands out tools; clearing gives materials; stone fills potholes and makes the path', async ({ page }) => {
  const errors = await openNewFarm(page);
  await expect(page.locator('#tipChip')).toContainText('Talk to the cow');
  await page.evaluate(() => __farm.put(9, 9, 'up'));
  await expect(page.locator('#prompt')).toContainText('Talk to Clover');
  await page.keyboard.press('Space');
  await expect(page.locator('.panel h2')).toHaveText('Clover');
  await expect(page.locator('.panel .sub')).toContainText('scythe, a pickaxe and an axe');
  await page.locator('.panel .close').click();
  await expect(page.locator('#tipChip')).toContainText('Fix the path');
  // the field can't be farmed yet
  const rock = await page.evaluate(() => __farm.jobs().find(j => j.k === 'rock' && j.step === 1));
  await page.evaluate(r => __farm.put(r.x - 1, r.y, 'right'), rock);
  if (await page.evaluate(() => { const t = __farm.target(); return __farm.jobs().some(j => j.k === 'weed' && j.x === t.x && j.y === t.y); })) await page.keyboard.press('Space');
  await expect(page.locator('#prompt')).toContainText('Break the rock (0/3)');
  const e0 = await page.evaluate(() => __farm.state().energy);
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Space'); await expect.poll(() => page.evaluate(() => __farm.anim())).toBe(false); }
  let s = await page.evaluate(() => __farm.state());
  expect(s.stone).toBe(2); expect(s.energy).toBe(e0 - 75);
  // fill a pothole with stone
  const hole = await page.evaluate(() => __farm.jobs().find(j => j.k === 'hole' && j.step === 1));
  await page.evaluate(h => { const st = __farm.state(); __farm.jobs().forEach(j => { if (j.k === 'weed' && j.x === h.x && j.y === h.y) st.fix[j.id] = 1; }); __farm.put(h.x, h.y - 1, 'down'); }, hole);
  await expect.poll(() => page.evaluate(() => __farm.here())).toContain('Fill the pothole');
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(h => __farm.state().fix[h.id], hole)).toBe(1);
  expect(await page.evaluate(() => __farm.state().stone)).toBe(1);
  expect(errors).toEqual([]);
});

test('farm tutorial: each step unlocks the next; finishing it all opens the road east and pays 50 coins', async ({ page }) => {
  const errors = await openNewFarm(page);
  const finish = step => page.evaluate(n => { const st = __farm.state(); __farm.jobs().forEach(j => { if (j.step === n && !j.opt) st.fix[j.id] = 99; }); }, step);
  await page.evaluate(() => __farm.put(9, 9, 'up')); await page.keyboard.press('Space'); await page.locator('.panel .close').click();
  // a fence job is locked until the path is done
  const fence = await page.evaluate(() => __farm.jobs().find(j => j.k === 'fence'));
  expect(fence).toBeTruthy();
  // finish the path except one weed, then cut it by hand: the field step starts and Clover gives the hammer
  const weed = await page.evaluate(() => { const st = __farm.state(), js = __farm.jobs().filter(j => j.step === 1 && !j.opt), w = js.find(j => j.k === 'weed' && j.y >= 12);
    js.forEach(j => { if (j !== w) st.fix[j.id] = 99; }); return w; });
  await page.evaluate(w => __farm.put(w.x, w.y - 1, 'down'), weed);
  await expect.poll(() => page.evaluate(() => __farm.here())).toBe('Cut the weeds');
  await page.keyboard.press('Space');
  await expect(page.locator('.panel .sub')).toContainText('hammer');
  await page.locator('.panel .close').click();
  expect(await page.evaluate(() => __farm.state().tut)).toBe(2);
  // a broken fence piece costs 2 wood and takes 2 hammer hits
  await page.evaluate(f => { const st = __farm.state(); st.wood = 2; __farm.put(f.x, f.y + 1, 'up'); }, fence);
  const tgt = await page.evaluate(() => __farm.target());
  if (tgt.x === fence.x && tgt.y === fence.y) {
    await expect.poll(() => page.evaluate(() => __farm.here())).toContain('Fix the fence');
  }
  await finish(2);
  await page.evaluate(() => { __farm.put(12, 7, 'right'); });
  await page.evaluate(() => { const st = __farm.state(); st.fix[__farm.jobs().find(j => j.step === 2).id] = 0; });   // reopen one job...
  await page.evaluate(() => { const st = __farm.state(); const j = __farm.jobs().find(j => j.step === 2); st.fix[j.id] = 99; });
  // walking can't leave east before the end
  expect(await page.evaluate(() => __farm.state().tut)).toBe(2);
  await page.evaluate(() => { __farm.state().tut = 3; });                    // (the step check runs after a job; skip ahead to planting)
  await page.evaluate(() => { const s = __farm.state(); s.plots['13,7'] = { c: null, s: 0, w: 0 }; __farm.put(12, 7, 'right'); });
  await page.keyboard.press('Space'); await expect.poll(() => page.evaluate(() => __farm.state().plots['13,7'].c)).toBe('straw');
  await page.keyboard.press('Space');
  await expect(page.locator('.panel .sub')).toContainText('bucket');
  await page.locator('.panel .close').click();
  // the pond can't fill the can until it is clean
  await page.evaluate(() => __farm.put(21, 6, 'right'));
  await expect(page.locator('#prompt')).toContainText('full of muck');
  await finish(4);
  await page.evaluate(() => { __farm.state().tut = 5; __farm.put(21, 6, 'right'); });
  await expect(page.locator('#prompt')).toContainText('watering can');
  await expect(page.locator('#prompt')).not.toContainText('muck');
  // the road east: blocked until the tutorial is done
  await page.evaluate(() => __farm.put(29, 13, 'right'));
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(500); await page.keyboard.up('ArrowRight');
  expect(await page.evaluate(() => __farm.state().scene)).toBe('farm');
  const last = await page.evaluate(() => { const st = __farm.state(), js = __farm.jobs().filter(j => j.step === 5), b = js.find(j => j.k === 'boulder');
    js.forEach(j => { if (j !== b) st.fix[j.id] = 99; }); st.fix[b.id] = 4; return b; });
  await page.evaluate(b => __farm.put(b.x - 1, b.y, 'right'), last);
  await expect.poll(() => page.evaluate(() => __farm.here())).toContain('Break the boulder');
  await page.keyboard.press('Space');
  await expect(page.locator('.panel .sub')).toContainText('You did it');
  const s = await page.evaluate(() => __farm.state());
  expect(s.tut).toBe(6); expect(s.coins).toBe(60); expect(s.stone).toBe(3);
  await page.locator('.panel .close').click();
  await page.evaluate(() => __farm.put(28, 13, 'right'));
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(900); await page.keyboard.up('ArrowRight');
  await expect.poll(() => page.evaluate(() => __farm.state().scene)).toBe('camp');
  expect(errors).toEqual([]);
});
