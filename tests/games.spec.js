// The pixel-art look shared by the games (games/pixel.js). Each game is opened on its own page.
const { test, expect } = require('@playwright/test');

const PIXEL_GAMES = ['platformer', 'checkers', 'asteroids', 'kingspigs', 'battleship', 'match3'];   // more join as they are converted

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

test('platformer: Levels and Skip wait while the player is dying, so 0 hearts never carries into a level', async ({ page }) => {
  const errors = await openGame(page, 'platformer');
  await page.click('#playBtn');
  await page.waitForTimeout(400);
  await page.evaluate(() => { const w = __plat.world(); w.p.y = w.H * 16 + 40; });   // fall off the level
  await page.waitForFunction(() => __plat.world().p.dead);
  await page.click('#toLevels'); await page.click('#skipBtn');
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('.quiz-box')).toHaveCount(0);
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

test('asteroids: New Game right after a stage clear starts at stage 1 (the old clear does not carry over)', async ({ page }) => {
  const errors = await openGame(page, 'asteroids');
  await page.evaluate(() => { window.__galaxy.toStage(5); window.__galaxy.hitBoss(1000); });
  for (let i = 0; i < 5 && await page.locator('.lvl-card').count(); i++) await page.locator('.lvl-card').first().click();
  await page.waitForTimeout(200);
  await page.click('#newGameBtn');
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => window.__galaxy.stage())).toBe(1);
  expect(errors).toEqual([]);
});

// ---- Tower Defence (3D, castles vs UFOs) ----
async function openTD(page, map = 'grass') {
  test.slow();                    // 3D drawn in software on the CI machine is slow: give these tests 3x the time
  const errors = await openGame(page, 'towerdefense');
  await page.waitForFunction(() => window.__td && window.__td.ready, null, { timeout: 20000 });
  await page.locator('[data-map="' + map + '"]').click();
  await expect(page.locator('#mapScreen')).toBeHidden();
  return errors;
}
const td = (page, f, a) => page.evaluate(f, a);
const QS = qs => ({ type: 'loadQuiz', quizId: 't', questions: qs });
const Q = (q, c) => ({ question: q, options: ['a', 'b', 'c', 'd'], correct: c });

test('tower defence: 3 maps to pick from (grass with a river, autumn, snow), each a path from the edge to the castle', async ({ page }) => {
  test.slow();
  const errors = await openGame(page, 'towerdefense');
  await page.waitForFunction(() => window.__td && window.__td.ready, null, { timeout: 20000 });
  await expect(page.locator('#mapScreen h1')).toHaveText('Tower Defence');
  await expect(page.locator('[data-map]')).toHaveText([/Grass/, /Autumn/, /Snow/]);
  for (const m of ['grass', 'autumn', 'snow']) {
    await td(page, m => window.__td.start(m), m);
    const info = await td(page, () => { const c = Object.values(window.__td.cells()); return { path: c.filter(x => x === 'path').length, river: c.filter(x => x === 'river' || x === 'bridge').length, bridges: c.filter(x => x === 'bridge').length, grass: c.filter(x => x === 'grass').length, castle: window.__td.castle() }; });
    expect(info.path).toBeGreaterThan(20); expect(info.grass).toBeGreaterThan(40);
    if (m === 'grass') { expect(info.river).toBe(10); expect(info.bridges).toBe(3); } else expect(info.river).toBe(0);
    expect((await td(page, () => window.__td.info())).wave).toBe(1);   // every map starts at wave 1
  }
  expect(errors).toEqual([]);
});

test('tower defence: a loading screen, map pictures, a floating island and a camera that goes all the way round', async ({ page }) => {
  test.slow();
  const errors = await openGame(page, 'towerdefense');
  await page.waitForFunction(() => window.__td && window.__td.ready, null, { timeout: 20000 });
  await expect(page.locator('#loading')).toBeHidden();
  expect(await td(page, () => window.__td.pics())).toEqual({ towers: 5, maps: 3 });
  await expect(page.locator('[data-map] img')).toHaveCount(3);
  await page.locator('[data-map="grass"]').click();
  const o = await td(page, () => window.__td.orbit());
  expect(o.min).toBe(0); expect(o.max).toBeGreaterThan(3);              // over the top and underneath
  await td(page, () => window.__td.view(4, -12, 6, 0, -1, 0));          // look from below: no crash, panel still works
  await td(page, a => window.__td.tap(a[0], a[1]), (await td(page, () => window.__td.grassCells()))[0]);
  await expect(page.locator('#panel .tw img')).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('tower defence: tap grass to build with coins; not on the path, trees or rocks; a UFO that reaches the castle costs hearts', async ({ page }) => {
  const errors = await openTD(page);
  const [x, z] = (await td(page, () => window.__td.grassCells()))[0];
  await td(page, a => window.__td.tap(a[0], a[1]), [x, z]);
  await expect(page.locator('#panel .tw')).toHaveCount(5);
  await page.locator('#panel [data-b="ballista"]').click();
  expect(await td(page, () => window.__td.towers())).toMatchObject([{ type: 'ballista', x, z, lvl: 0 }]);
  expect((await td(page, () => window.__td.info())).coins).toBe(100);                  // 150 - 50
  expect(await td(page, () => { const c = window.__td.cells(); const k = Object.keys(c).find(k => c[k] === 'path'); return window.__td.build('ballista', ...k.split(',').map(Number)); })).toBe(false);
  expect(await td(page, () => { const c = window.__td.cells(); const k = Object.keys(c).find(k => c[k] === 'decor'); return window.__td.build('ballista', ...k.split(',').map(Number)); })).toBe(false);
  expect(await td(page, a => window.__td.build('catapult', a[0], a[1]), (await td(page, () => window.__td.grassCells()))[5])).toBe(false);   // 120 coins: can't afford it
  await td(page, () => { window.__td.spawn('tank', window.__td.pathLen() - 0.3); window.__td.step(1); });
  expect((await td(page, () => window.__td.info())).hearts).toBe(17);                  // a tank costs 3 hearts
  expect(errors).toEqual([]);
});

test('tower defence: towers shoot UFOs down for coins, crystal towers slow them, and upgrades turn the stone bronze, silver, gold', async ({ page }) => {
  const errors = await openTD(page);
  await td(page, () => { window.__td.setCoins(5000); window.__td.build('turret', 3, 2); window.__td.build('crystal', 4, 2); window.__td.spawn('tank', 2); });
  const c0 = (await td(page, () => window.__td.info())).coins;
  // step the game in code until the crystal tower has slowed the tank (about 3 s of game time), then until it is shot down
  expect(await td(page, () => { for (let i = 0; i < 40; i++) { window.__td.step(0.25); const u = window.__td.ufos()[0]; if (!u || u.slow) return !!u; } return false; })).toBe(true);
  expect(await td(page, () => { for (let i = 0; i < 60; i++) { window.__td.step(0.25); if (!window.__td.ufos().length) return true; } return false; })).toBe(true);
  const after = await td(page, () => window.__td.info());
  expect(after.coins).toBe(c0 + 8); expect(after.score).toBe(30);
  const colors = [];
  for (let i = 0; i < 4; i++) { colors.push((await td(page, () => window.__td.towers()))[0].color); await td(page, () => window.__td.upgrade(3, 2)); }
  expect(colors.map(c => c.toString(16))).toEqual(['ffffff', 'e0915a', 'd6e2f2', 'ffcc3a']);
  expect((await td(page, () => window.__td.towers()))[0].lvl).toBe(3);
  expect(await td(page, () => window.__td.upgrade(3, 2))).toBe(false);                 // gold is the top
  expect(errors).toEqual([]);
});

test('tower defence: losing every heart ends the game and reports the score to the app', async ({ page }) => {
  const errors = await openTD(page, 'snow');
  await td(page, () => { window.__sent = []; window.parent.postMessage = m => window.__sent.push(m); });
  await page.locator('#startBtn').click();
  await td(page, () => { for (let i = 0; i < 8; i++) window.__td.spawn('tank', window.__td.pathLen() - 0.2); window.__td.step(1); });   // the last two arrive together
  await expect(page.locator('#overScreen')).toBeVisible();
  await expect(page.locator('#overText')).toContainText('wave 1 of the Snow map');
  expect((await td(page, () => window.__sent))[0]).toMatchObject({ type: 'gameEnd', game: 'towerdefense', won: false });
  expect((await td(page, () => window.__sent)).length).toBe(1);                       // reported once
  await page.locator('#againBtn').click();
  expect(await td(page, () => window.__td.info())).toMatchObject({ map: 'snow', wave: 1, hearts: 20, phase: 'build' });
  expect(errors).toEqual([]);
});

test('tower defence: 3 questions after each wave pay coins, then the next wave can start', async ({ page }) => {
  const errors = await openTD(page);
  await td(page, m => window.postMessage(m, '*'), QS([Q('One?', 0), Q('Two?', 1)]));
  await page.waitForTimeout(50);
  await page.locator('#startBtn').click();
  await td(page, () => { window.__td.step(0.1); while (window.__td.info().phase === 'wave') { window.__td.killAll(); window.__td.step(2); } });
  const c0 = (await td(page, () => window.__td.info())).coins;
  await expect(page.locator('.quiz-box h3')).toHaveText('Wave 1 cleared! Question 1 of 3');
  await expect(page.locator('#startBtn')).toBeHidden();
  await page.locator('.quiz-box .opt[data-opt="0"]').click(); await page.locator('.quiz-box .btn').click();   // right: +45
  await expect(page.locator('.quiz-box h3')).toHaveText('Wave 1 cleared! Question 2 of 3');
  await page.locator('.quiz-box .opt[data-opt="0"]').click(); await page.locator('.quiz-box .btn').click();   // wrong: +10
  await page.locator('.quiz-box .opt[data-opt="0"]').click(); await page.locator('.quiz-box .btn').click();   // right: +45
  await expect(page.locator('#startBtn')).toHaveText('Start wave 2');
  expect((await td(page, () => window.__td.info())).coins).toBe(c0 + 100);
  expect(errors).toEqual([]);
});

test('tower defence: Get coins pauses the game for one question', async ({ page }) => {
  const errors = await openTD(page, 'autumn');
  await td(page, m => window.postMessage(m, '*'), QS([Q('One?', 0)]));
  await page.waitForTimeout(50);
  await td(page, () => window.__td.spawn('saucer', 1));
  await page.locator('#coinBtn').click();
  await expect(page.locator('.quiz-box h3')).toHaveText('Get coins');
  const d = (await td(page, () => window.__td.ufos()))[0].d;
  await page.waitForTimeout(500);
  expect((await td(page, () => window.__td.ufos()))[0].d).toBe(d);                      // nothing moves while the question is open
  await page.locator('.quiz-box .opt[data-opt="0"]').click(); await page.locator('.quiz-box .btn').click();
  expect((await td(page, () => window.__td.info())).coins).toBe(195);
  expect(errors).toEqual([]);
});

test('tower defence: gunships zap towers; Repair costs coins; a destroyed tower frees its tile; Sell pays some back', async ({ page }) => {
  const errors = await openTD(page);
  await td(page, () => { window.__td.setCoins(1000); window.__td.build('cannon', 9, 2); });
  const t = (await td(page, () => window.__td.towers()))[0];
  await td(page, () => window.__td.spawn('gunship', 11));                              // right beside the tower
  expect(await td(page, () => { for (let i = 0; i < 40; i++) { window.__td.step(0.25); const t = window.__td.towers()[0]; if (!t || t.hp < t.max) return true; } return false; })).toBe(true);
  await td(page, () => window.__td.killAll());
  expect(await td(page, () => window.__td.repair(9, 2))).toBe(true);
  expect((await td(page, () => window.__td.towers()))[0].hp).toBe(t.max);
  await td(page, () => window.__td.hurtTower(9, 2, 999));
  expect(await td(page, () => window.__td.towers())).toEqual([]);
  expect(await td(page, () => window.__td.canBuild(9, 2))).toBe(true);
  await td(page, () => window.__td.build('ballista', 9, 2));
  const c = (await td(page, () => window.__td.info())).coins;
  await td(page, () => window.__td.sell(9, 2));
  expect((await td(page, () => window.__td.info())).coins).toBe(c + 30);                 // 60% of 50
  expect(errors).toEqual([]);
});

test('tower defence: an abductor beams a tower away unless it is shot down in time', async ({ page }) => {
  const errors = await openTD(page);
  await td(page, () => { window.__td.setCoins(1000); window.__td.build('ballista', 9, 2); window.__td.spawn('abductor', 10); });
  expect(await td(page, () => { for (let i = 0; i < 40; i++) { window.__td.step(0.1); const u = window.__td.ufos()[0]; if (!u || u.state === 'beam') return u && u.state; } return 'never'; })).toBe('beam');
  await td(page, () => window.__td.killAll());                                         // shot down mid-beam: the tower stays
  expect(await td(page, () => window.__td.towers().length)).toBe(1);
  await td(page, () => { window.__td.sell(9, 2); window.__td.build('catapult', 9, 2); window.__td.spawn('abductor', 10); });
  await td(page, () => window.__td.step(12));
  expect(await td(page, () => window.__td.towers().length)).toBe(0);                   // not stopped: beamed away
  // the tower is sold mid-beam and a new one built on the same tile: the beam stops, the new tower stays
  expect(await td(page, () => { window.__td.killAll(); window.__td.build('ballista', 9, 2); window.__td.spawn('abductor', 10); for (let i = 0; i < 80; i++) { window.__td.step(0.1); const u = window.__td.ufos()[0]; if (!u || u.state === 'beam') return u && u.state; } })).toBe('beam');
  await td(page, () => { window.__td.sell(9, 2); window.__td.build('crystal', 9, 2); window.__td.step(5); });
  expect(await td(page, () => window.__td.towers().map(t => t.type))).toEqual(['crystal']);
  expect(errors).toEqual([]);
});

test('tower defence: every 10th wave brings the mothership with a health bar, and it drops scouts', async ({ page }) => {
  const errors = await openTD(page);
  expect(await td(page, () => window.__td.waveList(10).slice(-1)[0])).toBe('boss');
  expect(await td(page, () => window.__td.waveList(9).includes('boss'))).toBe(false);
  await td(page, () => window.__td.spawn('boss', 2));
  await expect(page.locator('#bossBar')).toBeVisible();
  await td(page, () => window.__td.step(4));
  expect((await td(page, () => window.__td.ufos())).filter(u => u.kind === 'scout').length).toBeGreaterThan(0);
  await td(page, () => window.__td.killAll());
  await expect(page.locator('#bossBar')).toBeHidden();
  expect((await td(page, () => window.__td.info())).score).toBeGreaterThanOrEqual(500);
  expect(errors).toEqual([]);
});

test('tower defence: Maps asks first, then switching maps starts over at wave 1', async ({ page }) => {
  const errors = await openTD(page);
  await td(page, () => { window.__td.setCoins(500); window.__td.build('ballista', 3, 2); });
  await page.locator('#mapsBtn').click();
  await page.locator('#askNo').click();
  expect(await td(page, () => window.__td.towers().length)).toBe(1);
  await page.locator('#mapsBtn').click(); await page.locator('#askYes').click();
  await page.locator('[data-map="autumn"]').click();
  expect(await td(page, () => window.__td.info())).toMatchObject({ map: 'autumn', wave: 1, coins: 150 });
  expect(await td(page, () => window.__td.towers().length)).toBe(0);
  expect(errors).toEqual([]);
});

// ---- Kings and Pigs (pixel castle brawler; plan in docs/kingspigs-plan.md) ----
async function openKP(page, room = 0) {
  const errors = await openGame(page, 'kingspigs');
  await page.waitForFunction(() => window.__kp && window.__kp.ready);
  await page.evaluate(n => { __kp.start(); __kp.goRoom(n); }, room);
  await page.waitForFunction(() => __kp.state().mode === 'play' && __kp.player().onGround);
  return errors;
}
const kp = (page, f, a) => page.evaluate(f, a);
const tap = async (page, key) => { await page.keyboard.down(key); await page.waitForTimeout(50); await page.keyboard.up(key); };   // held over a few game steps, like a real press
const answer = async (page, opt) => { await page.click(`.quiz-box .opt[data-opt="${opt}"]`); await page.click('.quiz-box .btn'); };   // test questions: B (1) is right
const spy = page => kp(page, () => { window.__sent = []; window.parent.postMessage = m => window.__sent.push(m); });
const ended = page => kp(page, () => __sent.filter(m => m.type === 'gameEnd'));
// kill the King with the given answer to the revive question, once he can be hurt again
async function dieAndAnswer(page, opt) {
  await page.waitForFunction(() => __kp.state().mode === 'play' && !__kp.player().dead);
  await kp(page, () => __kp.hurt(3));
  await expect(page.locator('.quiz-box')).toBeVisible({ timeout: 5000 });
  await answer(page, opt);
}

test('kings and pigs: 10 rooms that follow every room rule and can be finished; the last is the King Pig throne room', async ({ page }) => {
  const errors = await openGame(page, 'kingspigs');
  const r = await kp(page, () => ({ n: KP.ROOMS.length, problems: KP.ROOMS.map(KP.checkRoom), last: KP.ROOMS[9] }));
  expect(r.n).toBe(10);
  expect(r.problems).toEqual(Array(10).fill([]));
  expect(r.last.ents.some(e => e.t === 'kingpig')).toBe(true);
  expect(r.last.doorOut).toBeNull();
  expect(errors).toEqual([]);
});

test('kings and pigs: holding Right runs the King right; Jump lifts him and he lands again', async ({ page }) => {
  const errors = await openKP(page);
  await kp(page, () => __kp.killAll());
  const p0 = await kp(page, () => ({ x: __kp.player().x, y: __kp.player().y }));
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
  expect(await kp(page, () => __kp.player().x)).toBeGreaterThan(p0.x + 20);
  await page.waitForFunction(() => __kp.player().onGround && Math.abs(__kp.player().vx) < 1);
  await page.keyboard.down('Space'); await page.waitForTimeout(200);
  expect(await kp(page, () => __kp.player().y)).toBeLessThan(p0.y - 16);
  await page.keyboard.up('Space');
  await page.waitForFunction(y => __kp.player().onGround && __kp.player().y === y, p0.y);
  expect(errors).toEqual([]);
});

test('kings and pigs: a tap shorter than one game step still swings the hammer and jumps', async ({ page }) => {
  const errors = await openKP(page);
  await kp(page, () => __kp.killAll());
  await page.waitForTimeout(300);
  const s0 = await kp(page, () => ({ power: __kp.state().power, y: __kp.player().y }));
  await page.keyboard.press('x');   // keydown and keyup in the same frame
  await expect.poll(() => kp(page, () => __kp.state().power)).toBe(s0.power - 1);
  await page.waitForTimeout(400);
  await page.keyboard.press('Space');
  await expect.poll(() => kp(page, () => __kp.player().y)).toBeLessThan(s0.y - 4);
  expect(errors).toEqual([]);
});

test('kings and pigs: a hammer swing costs 1 Power; a pig takes 2 hits to beat and gives points', async ({ page }) => {
  const errors = await openKP(page);
  await kp(page, () => __kp.killAll());
  await page.waitForTimeout(300);
  const s0 = await kp(page, () => __kp.state());
  const pig = () => kp(page, () => { const p = __kp.player(), g = __kp.ents().find(e => e.t === 'pig' && !e.dead && e.hp > 0) || KP.spawn({ t: 'pig', x: p.x + p.face * 20, y: p.y }); g.x = p.x + p.face * 20; g.y = p.y; g.vx = 0; return g.hp; });
  expect(await pig()).toBe(2);
  await tap(page, 'x');
  await expect.poll(() => kp(page, () => __kp.state().power)).toBe(s0.power - 1);
  await expect.poll(() => kp(page, () => __kp.ents().find(e => e.t === 'pig' && !e.dead).hp)).toBe(1);
  await page.waitForTimeout(400);
  await pig();
  await tap(page, 'x');
  await expect.poll(() => kp(page, () => __kp.ents().filter(e => e.t === 'pig' && !e.dead && e.hp > 0).length)).toBe(0);
  await expect.poll(() => kp(page, () => __kp.state().score)).toBeGreaterThanOrEqual(s0.score + 25);
  expect(await kp(page, () => __kp.state().power)).toBe(s0.power - 2);
  expect(errors).toEqual([]);
});

test('kings and pigs: out of Power, the hammer asks a question and the world waits; a right answer gives 8 Power', async ({ page }) => {
  const errors = await openKP(page);
  await kp(page, () => __kp.killAll());
  for (let i = 0; i < 14 && await kp(page, () => __kp.state().power) > 0; i++) { await tap(page, 'x'); await page.waitForTimeout(330); }
  expect(await kp(page, () => __kp.state().power)).toBe(0);
  await kp(page, () => { const p = __kp.player(); KP.spawn({ t: 'pig', x: p.x + 150, y: p.y }); });
  await page.waitForTimeout(300);
  await tap(page, 'x');
  await expect(page.locator('.quiz-box')).toBeVisible();
  const at = () => kp(page, () => __kp.ents().filter(e => e.t === 'pig' && !e.dead).map(e => [e.x, e.y]));
  const before = await at();
  await page.waitForTimeout(500);
  expect(await at()).toEqual(before);
  await answer(page, 1);
  expect(await kp(page, () => __kp.state().power)).toBe(8);
  expect(errors).toEqual([]);
});

test('kings and pigs: losing every heart asks a revive question; right gives 3 hearts, wrong gives 1 and a strike', async ({ page }) => {
  let errors = await openKP(page);
  await dieAndAnswer(page, 1);
  await expect.poll(() => kp(page, () => __kp.state().hearts)).toBe(3);
  expect(errors).toEqual([]);
  errors = await openKP(page);                          // fresh run
  await dieAndAnswer(page, 0);
  await expect.poll(() => kp(page, () => __kp.state())).toMatchObject({ hearts: 1, strikes: 1 });
  expect(errors).toEqual([]);
});

test('kings and pigs: clearing a room opens the exit door; going in asks a question and leads to the next room', async ({ page }) => {
  const errors = await openKP(page);
  await kp(page, () => __kp.killAll());
  await expect.poll(() => kp(page, () => __kp.state().doorOpen)).toBe(true);
  await kp(page, () => { const d = KP.room.doorOut, p = __kp.player(); p.x = d[0] * 32 + 16; p.y = (d[1] + 1) * 32; p.vx = p.vy = 0; });
  await page.waitForFunction(() => __kp.player().onGround);
  await tap(page, 'ArrowUp');
  await expect(page.locator('.quiz-box')).toBeVisible({ timeout: 5000 });
  await answer(page, 1);
  await expect.poll(() => kp(page, () => __kp.room())).toBe(1);
  expect(errors).toEqual([]);
});

test('kings and pigs: 5 wrong answers end the game and report it to the app once', async ({ page }) => {
  const errors = await openKP(page);
  await spy(page);
  for (let i = 0; i < 5; i++) await dieAndAnswer(page, 0);
  await expect(page.locator('.kit-end')).toContainText('Game over');
  await page.waitForTimeout(500);
  const sent = await ended(page);
  expect(sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ type: 'gameEnd', game: 'kingspigs', won: false });
  expect(errors).toEqual([]);
});

test('kings and pigs: beating the King Pig in the throne room wins the game, reported once', async ({ page }) => {
  const errors = await openKP(page, 9);
  await spy(page);
  expect(await kp(page, () => __kp.state().bossHp)).toBe(12);
  await kp(page, () => __kp.killAll());
  await expect(page.locator('.kit-end')).toContainText('You win!', { timeout: 6000 });
  expect(await kp(page, () => __kp.state().mode)).toBe('won');
  await page.waitForTimeout(500);
  const sent = await ended(page);
  expect(sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ type: 'gameEnd', game: 'kingspigs', won: true });
  expect(errors).toEqual([]);
});

test('kings and pigs: a box breaks and drops its diamond, the diamond is picked up, and a bomb hurts the King', async ({ page }) => {
  const errors = await openKP(page);
  await kp(page, () => __kp.killAll());
  await page.waitForTimeout(300);
  await kp(page, () => __kp.ents().forEach(e => { if (/^(box|diamond|heart)$/.test(e.t)) e.dead = true; }));   // only this test's box and diamond
  await page.waitForTimeout(100);
  const d0 = await kp(page, () => __kp.state().diamonds);
  await kp(page, () => { const p = __kp.player(); window.__box = KP.spawn({ t: 'box', x: p.x + p.face * 20, y: p.y, drop: 'diamond' }); });
  await tap(page, 'x');
  await expect.poll(() => kp(page, () => __box.dead)).toBe(true);
  await expect.poll(() => kp(page, d0 => __kp.ents().some(e => e.t === 'diamond') || __kp.state().diamonds > d0, d0)).toBe(true);
  await kp(page, () => __kp.ents().filter(e => e.t === 'diamond').forEach(e => { const p = __kp.player(); e.x = p.x; e.y = p.y; e.vx = 0; }));
  await expect.poll(() => kp(page, () => __kp.state().diamonds)).toBe(d0 + 1);
  await page.waitForTimeout(1300);                       // the hammer's i-frames and the pickup are over
  await kp(page, () => { const p = __kp.player(); KP.spawn({ t: 'bomb', x: p.x + 10, y: p.y, vx: 0, vy: 0 }); });
  await expect.poll(() => kp(page, () => __kp.state().hearts), { timeout: 4000 }).toBe(2);
  expect(errors).toEqual([]);
});

test('kings and pigs: pixel font for the game, the quiz pop-up keeps its normal font, and no emoji', async ({ page }) => {
  const errors = await openGame(page, 'kingspigs');
  await page.waitForFunction(() => window.__kp && window.__kp.ready);
  expect(await page.locator('#playBtn').evaluate(el => getComputedStyle(el).fontFamily)).toContain('Press Start');
  const emoji = /\p{Extended_Pictographic}/u;
  expect(emoji.test(await page.evaluate(() => document.body.innerText))).toBe(false);
  await kp(page, () => { __kp.start(); __kp.goRoom(0); });
  await page.waitForFunction(() => __kp.player().onGround);
  await kp(page, () => __kp.hurt(3));
  await expect(page.locator('.quiz-box')).toBeVisible({ timeout: 5000 });
  expect(await page.locator('.quiz-box').evaluate(el => getComputedStyle(el).fontFamily)).not.toContain('Press Start');
  expect(emoji.test(await page.evaluate(() => document.body.innerText))).toBe(false);
  expect(errors).toEqual([]);
});

test('kings and pigs: fits the screen with whole-number pixel scaling, no page scroll', async ({ page }) => {
  const errors = await openGame(page, 'kingspigs');
  await page.waitForFunction(() => window.__kp && window.__kp.ready);
  await kp(page, () => { __kp.start(); __kp.goRoom(0); });
  for (const [width, height] of [[1280, 800], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    const m = await kp(page, () => { const c = document.querySelector('canvas'), r = c.getBoundingClientRect(), d = document.documentElement;
      return { sx: d.scrollWidth - innerWidth, sy: d.scrollHeight - innerHeight, kx: r.width / c.width, ky: r.height / c.height }; });
    expect(m.sx).toBeLessThanOrEqual(0); expect(m.sy).toBeLessThanOrEqual(0);
    expect(Number.isInteger(m.kx) && m.kx >= 2).toBe(true); expect(m.ky).toBe(m.kx);
  }
  expect(errors).toEqual([]);
});

test('kings and pigs: on a phone the touch buttons show, Hammer swings, and leaving the page lets go of held buttons', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'phone only');
  const errors = await openKP(page);
  for (const id of ['#bL', '#bR', '#bJ', '#bA']) await expect(page.locator(id)).toBeVisible();
  await kp(page, () => __kp.killAll());
  const p0 = await kp(page, () => __kp.state().power);
  await page.dispatchEvent('#bA', 'pointerdown'); await page.waitForTimeout(100); await page.dispatchEvent('#bA', 'pointerup');
  await expect.poll(() => kp(page, () => __kp.state().power)).toBe(p0 - 1);
  await page.dispatchEvent('#bR', 'pointerdown');
  expect(await kp(page, () => __kp.keys.r)).toBe(true);
  await kp(page, () => window.dispatchEvent(new Event('blur')));
  expect(await kp(page, () => __kp.keys.r)).toBe(false);
  expect(errors).toEqual([]);
});
