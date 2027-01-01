// The main things teachers and students do. Each test runs on a desktop screen and a phone screen.
const { test, expect } = require('@playwright/test');
const { openApp, fakeAI, createClass, addStudents, becomeStudentAndJoin } = require('./helpers');

test('app opens with no errors and fits the screen', async ({ page }) => {
  const errors = await openApp(page);
  await expect(page.locator('#firstClass')).toBeVisible();
  await expect(page).toHaveTitle('QuizSpill');
  await expect(page.locator('.nav-brand')).toHaveText('QuizSpill');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('teacher creates a class and gets a join code', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page);
  const code = await page.evaluate(() => classes[0].code);
  expect(code).toMatch(/^[A-Z0-9]{10}$/);
  await expect(page.locator('#joinBtn')).toContainText(code);
  expect(errors).toEqual([]);
});

test('assigning a quiz with a due date shows the due badge and progress', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page);
  await addStudents(page, [{ id: 's1', name: 'Ava' }, { id: 's2', name: 'Ben' }]);
  await page.click('#classView [data-tab="assignments"]');
  await page.click('#assignQuizBtn');
  await page.click('#qsPick [data-qsid="qs_preset"]');
  await page.fill('#dueIn', '2020-01-01');
  await page.click('#modal [data-ag=""]');
  const post = page.locator('#classView .post').first();
  await expect(post).toContainText('Overdue');
  await expect(post).toContainText('0 of 2 done');
  expect(errors).toEqual([]);
});

test('teacher renames and removes students', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page);
  await addStudents(page, [{ id: 's1', name: 'jimmy123' }, { id: 's2', name: 'Bob' }]);
  await page.evaluate(() => showSettings());
  await page.click('#sr');
  await page.click('#modal [data-rn="s1"]');
  await page.fill('#ask', 'Jimmy K');
  await page.click('#modal [data-ok]');
  await expect(page.locator('#modal .roster-name').first()).toContainText('Jimmy K');
  await page.click('#modal [data-rm="s2"]');
  const state = await page.evaluate(() => ({ ids: classes[0].students.map(s => s.id), removed: Object.keys(classes[0].removed || {}) }));
  expect(state).toEqual({ ids: ['s1'], removed: ['s2'] });
  expect(errors).toEqual([]);
});

test('student joins, sees To-do and marks work done', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page);
  await page.click('#classView [data-tab="assignments"]');
  await page.click('#assignTextBtn');
  await page.fill('#ask', 'Read chapter 4');
  await page.click('#modal [data-ok]');
  await becomeStudentAndJoin(page);
  await page.click('[data-student-tab="assignments"]');
  await expect(page.locator('.todo-h').first()).toContainText('To-do 1');
  await page.click('[data-tick]');
  await expect(page.locator('.todo-h').nth(1)).toContainText('Done 1');
  expect(errors).toEqual([]);
});

test('a game opens with the quiz and closes again', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => openGame('tetris', qsets.find(x => x.id === 'qs_preset')));
  await expect(page.locator('#battleWrap')).toHaveClass(/show/);
  await expect(page.locator('#battleFrame')).toHaveAttribute('src', /games\//);
  await page.click('#battleClose');
  await expect(page.locator('#battleWrap')).not.toHaveClass(/show/);
  expect(errors).toEqual([]);
});

test('Tower Defence replaced Connect 4 in the games list; old Connect 4 results keep their name', async ({ page }) => {
  const errors = await openApp(page);
  const ids = await page.evaluate(() => GAMES.map(g => g.id));
  expect(ids).toContain('towerdefense');
  expect(ids).not.toContain('connect4');
  expect(await page.evaluate(() => gameName('connect4'))).toBe('Connect 4');
  await page.evaluate(() => openGame('connect4', qsets.find(x => x.id === 'qs_preset')));    // an old assignment
  await expect(page.locator('#battleFrame')).toHaveAttribute('src', /games\/towerdefense\.html/);
  expect(errors).toEqual([]);
});

test('the Farm is gone; old Farm assignments open Tower Defence and old results keep their name', async ({ page }) => {
  const errors = await openApp(page);
  expect(await page.evaluate(() => GAMES.map(g => g.id))).not.toContain('farm');
  expect(await page.evaluate(() => gameName('farm'))).toBe('Farm');
  await page.evaluate(() => openGame('farm', qsets.find(x => x.id === 'qs_preset')));    // an old assignment
  await expect(page.locator('#battleFrame')).toHaveAttribute('src', /games\/towerdefense\.html/);
  expect(errors).toEqual([]);
});

test('Platformer replaced Tetris in the games list; old Tetris results keep their name', async ({ page }) => {
  const errors = await openApp(page);
  const ids = await page.evaluate(() => GAMES.map(g => g.id));
  expect(ids).toContain('platformer');
  expect(ids).not.toContain('tetris');
  expect(await page.evaluate(() => gameName('tetris'))).toBe('Tetris');
  await page.evaluate(() => openGame('tetris', qsets.find(x => x.id === 'qs_preset')));    // an old assignment
  await expect(page.locator('#battleFrame')).toHaveAttribute('src', /games\/platformer\.html/);
  expect(errors).toEqual([]);
});

test('Asteroids is hidden from students on a phone (computer or iPad only); teachers still see it', async ({ page, isMobile }) => {
  const errors = await openApp(page);
  await page.evaluate(() => openGamePicker('preset'));
  await expect(page.locator('#modal [data-g="asteroids"]')).toHaveCount(1);   // teacher: every game, on any device
  await page.evaluate(() => { closeModal(); uiMode = 'student'; openGamePicker('preset'); });
  await expect(page.locator('#modal [data-g="asteroids"]')).toHaveCount(isMobile ? 0 : 1);
  await expect(page.locator('#modal [data-g="battleship"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('Block Blast, Bubble Shooter, Hangman and Kings and Pigs are gone; old results keep their names', async ({ page }) => {
  const errors = await openApp(page);
  expect(await page.evaluate(() => GAMES.map(g => g.id))).toEqual(['battleship', 'asteroids', 'platformer', 'match3', 'checkers', 'towerdefense']);
  expect(await page.evaluate(() => ['blockblast', 'bubble', 'hangman', 'kingspigs'].map(gameName))).toEqual(['Block Blast', 'Bubble Shooter', 'Hangman', 'Kings and Pigs']);
  await page.evaluate(() => openGame('hangman', qsets.find(x => x.id === 'qs_preset')));    // an old link opens the first game
  await expect(page.locator('#battleFrame')).toHaveAttribute('src', /games\/battleship\.html/);
  expect(errors).toEqual([]);
});

test('a crash shows the friendly message, not a red debug bar', async ({ page }) => {
  await openApp(page);
  await page.route('**/boom.js', r => r.fulfill({ contentType: 'text/javascript', body: "setTimeout(function(){ throw new Error('boom') }, 0)" }));
  await page.addScriptTag({ url: '/boom.js' });
  await expect(page.locator('#__errbar')).toContainText('stopped working');
});

test('student reviews mistakes and a right answer in a review game clears one', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page);
  await becomeStudentAndJoin(page);
  await page.evaluate(() => {
    const cid = classes[0].id;
    recordScore(cid, 'tetris', 'qs_preset', false, 3, [{ qIdx: 0, correct: false }, { qIdx: 1, correct: false }, { qIdx: 2, correct: true }], false);
  });
  await page.click('[data-student-tab="mistakes"]');
  await expect(page.locator('.mk-item')).toHaveCount(2);
  await page.click('#mkPractice');
  await page.click('#modal [data-g="platformer"]');
  await expect(page.locator('#battleWrap')).toHaveClass(/show/);
  const quizId = await page.evaluate(() => gameRun.quizId);
  expect(quizId).toMatch(/^review:/);
  await page.evaluate(() => gameRun.answers.push({ qIdx: 0, correct: true }));
  await page.click('#battleClose');
  await expect(page.locator('.mk-item')).toHaveCount(1);
  // practice games aren't counted as scores
  const games = await page.evaluate(() => getStudentScores(classes[0].id, studentIdentity.id).length);
  expect(games).toBe(1);
  expect(errors).toEqual([]);
});

test('the app can be installed (manifest, icons, service worker)', async ({ page, request }) => {
  const errors = await openApp(page);
  const href = await page.getAttribute('link[rel="manifest"]', 'href');   // may carry a ?v= cache-buster
  const manifest = await (await request.get('/' + href)).json();
  expect(manifest.display).toBe('standalone');
  for (const icon of manifest.icons) expect((await request.get('/' + icon.src)).ok()).toBe(true);
  expect((await request.get('/sw.js')).ok()).toBe(true);
  await page.evaluate(() => openProfile());
  await page.click('#pfInstall');
  await expect(page.locator('#modal .inst li')).toHaveCount(3);
  await expect(page.locator('#modal')).toContainText(/Create shortcut|Open as Web App/);   // school devices: a shortcut that opens in a tab
  expect(errors).toEqual([]);
});

test('the install steps for a school iPad say to turn off Open as Web App', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' }));
  const errors = await openApp(page);
  await page.evaluate(() => openProfile());
  await page.click('#pfInstall');
  await expect(page.locator('#modal')).toContainText('Open as Web App');
  await expect(page.locator('#modal')).toContainText('school iPad');
  expect(errors).toEqual([]);
});

test('a device clock set a year ahead still uses the real date', async ({ page }) => {
  const year = 365 * 864e5;
  await page.addInitScript(y => { const real = Date.now.bind(Date); Date.now = () => real() + y; }, year);
  const errors = await openApp(page);
  await page.waitForFunction(() => Clock.offset() < -300 * 864e5);       // learned the real time from the server
  const realNow = Date.now();                                              // the test runner's own (correct) clock
  expect(Math.abs(await page.evaluate(() => Clock.now()) - realNow)).toBeLessThan(60000);
  await createClass(page);
  expect(Math.abs(await page.evaluate(() => classes[0].created) - realNow)).toBeLessThan(60000);
  expect(errors).toEqual([]);
});

test('teacher exports grades as a spreadsheet', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page);
  await addStudents(page, [{ id: 's1', name: 'Ava' }, { id: 's2', name: '=Bob' }]);
  await page.click('#classView [data-tab="assignments"]');
  await page.click('#assignQuizBtn');
  await page.click('#qsPick [data-qsid="qs_preset"]');
  await page.click('#modal [data-ag=""]');
  // Ava finishes the quiz with 2 of 3 right (her scores are stored the way the cloud delivers them)
  await page.evaluate(() => {
    const c = classes[0];
    cloudScores[c.id] = [{ sid: 's1', name: 'Ava', game: 'tetris', quizId: 'qs_preset', won: true, quit: false, score: 9, time: Date.now() + 1000, answers: [{ qIdx: 0, correct: true }, { qIdx: 1, correct: true }, { qIdx: 2, correct: false }] }];
  });
  await page.evaluate(() => render());                // Export grades sits on the Assignments tab (and on Analytics)
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#exportGrades')]);
  expect(download.suggestedFilename()).toMatch(/^Period-3-grades-.*\.csv$/);
  const text = require('fs').readFileSync(await download.path(), 'utf8').replace(/^﻿/, '');
  const lines = text.split('\r\n');
  expect(lines[0]).toContain('"Student","Games played","Questions answered","Correct","% correct"');
  expect(lines[0]).toContain('Preset Quiz');
  expect(lines[1]).toMatch(/^"Ava","1","3","2","67%",".*","67%"$/);
  expect(lines[2]).toMatch(/^"'=Bob","0","0","0","","","Not done"$/);   // formula-looking names are made safe
  expect(errors).toEqual([]);
});

test('questions export for Blooket (.csv) and Kahoot (.xlsx)', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => goNav('questions'));
  await page.click('[data-export="qs_preset"]');
  const [blooket] = await Promise.all([page.waitForEvent('download'), page.click('#modal [data-exp="blooket"]')]);
  expect(blooket.suggestedFilename()).toBe('Preset-Quiz-blooket.csv');
  const csv = require('fs').readFileSync(await blooket.path(), 'utf8').replace(/^﻿/, '').split('\r\n');
  const preset = await page.evaluate(() => PRESET_QUESTIONS);
  expect(csv[1]).toContain('"Question #","Question Text","Answer 1"');
  expect(csv.length).toBe(preset.length + 2);
  expect(csv[2]).toContain(`"${preset[0].question.replace(/"/g, '""')}"`);
  expect(csv[2].endsWith(`"${preset[0].correct + 1}"`)).toBe(true);

  await page.click('[data-export="qs_preset"]');
  const [kahoot] = await Promise.all([page.waitForEvent('download'), page.click('#modal [data-exp="kahoot"]')]);
  expect(kahoot.suggestedFilename()).toBe('Preset-Quiz-kahoot.xlsx');
  const bytes = require('fs').readFileSync(await kahoot.path());
  expect(bytes.subarray(0, 2).toString()).toBe('PK');                       // it's a zip, like every .xlsx
  const raw = bytes.toString('utf8');
  expect(raw).toContain('xl/worksheets/sheet1.xml');
  expect(raw).toContain('Question - max 120 characters');
  expect(raw).toContain('<c r="A9"><v>1</v></c>');                         // first question on row 9
  expect(errors).toEqual([]);
});

test('teacher sees which students ticked off a written assignment', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page);
  await page.click('#classView [data-tab="assignments"]');
  await page.click('#assignTextBtn');
  await page.fill('#ask', 'Read chapter 4');
  await page.click('#modal [data-ok]');
  const id = await page.evaluate(() => classes[0].assignments[0].id);
  // as it arrives from the cloud roster: Ava ticked it off, Ben didn't
  await addStudents(page, [{ id: 's1', uid: 'u1', name: 'Ava', done: [id] }, { id: 's2', uid: 'u2', name: 'Ben', done: [] }]);
  await expect(page.locator('#classView .post').first()).toContainText('1 of 2 done');
  expect(errors).toEqual([]);
});

test('removing a student blocks them, and the teacher can let them back in', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page);
  await addStudents(page, [{ id: 's1', uid: 'u1', name: 'Ava' }, { id: 's2', uid: 'u2', name: 'Ben' }]);
  await page.evaluate(() => showSettings());
  await page.click('#sr');
  await page.click('#modal [data-rm="s2"]');
  expect(await page.evaluate(() => classes[0].blocked)).toEqual(['u2']);
  await expect(page.locator('#modal [data-unblock="u2"]')).toBeVisible();
  await expect(page.locator('#modal')).toContainText('Ben');
  await page.click('#modal [data-unblock="u2"]');
  expect(await page.evaluate(() => classes[0].blocked)).toEqual([]);
  await expect(page.locator('#modal [data-unblock]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the seesaw logo does nothing for normal accounts', async ({ page }) => {
  const errors = await openApp(page);
  await page.locator('[data-devtoggle]:visible').first().click();
  await expect(page.locator('body')).not.toHaveClass(/dev-on/);
  await expect(page.locator('#devView')).not.toHaveClass(/\bon\b/);
  expect(errors).toEqual([]);
});

test('developer account: tapping the seesaw flips it and opens the developer page', async ({ page }) => {
  const errors = await openApp(page);
  const day = k => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10);
  await page.evaluate(([d0, d1]) => {
    Cloud.isDev = () => true;
    Cloud.devStats = async () => [
      { role: 'teacher', device: 'computer', installed: false, firstSeen: Date.now() - 40 * 864e5, lastSeen: Date.now(), plays: 3, games: { tetris: 3 }, days: { [d0]: 3 }, classes: 2, sets: 4, aiQuizzes: 1, reads: { [d0]: 120 }, writes: { [d0]: 9 } },
      { role: 'student', device: 'phone', installed: true, firstSeen: Date.now() - 864e5, lastSeen: Date.now() - 864e5, plays: 6, games: { tetris: 1, hangman: 5 }, days: { [d1]: 6 } },
      { role: 'student', device: 'phone', installed: false, firstSeen: Date.now() - 60 * 864e5, lastSeen: Date.now() - 50 * 864e5, plays: 0, games: {}, days: {} }
    ];
  }, [day(0), day(1)]);
  await page.locator('[data-devtoggle]:visible').first().click();
  await expect(page.locator('body')).toHaveClass(/dev-on/);
  await expect(page.locator('#devView')).toHaveClass(/\bon\b/);
  const stats = page.locator('#devView .tstat');
  await expect(stats.filter({ hasText: 'unique accounts' })).toContainText('3');
  await expect(stats.filter({ hasText: 'active this week' })).toContainText('2');
  await expect(stats.filter({ hasText: 'games played' })).toContainText('9');
  await expect(stats.filter({ hasText: 'installed the app' })).toContainText('1');
  await expect(page.locator('#devView .dev-row').first()).toContainText('Hangman');
  await expect(stats.filter({ hasText: 'reads today' })).toContainText('120');
  await expect(stats.filter({ hasText: 'writes today' })).toContainText('9');
  // the seesaw tips to the other side (CSS plank rotation flips sign). Wait for the tip-over animation to settle:
  // a single read can land mid-swing on a slow machine.
  const plank = page.locator('.seesaw:visible .ss-plank').first();
  await expect.poll(() => plank.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).b)).toBeGreaterThan(0.15);
  // tap again: back to normal
  await page.locator('[data-devtoggle]:visible').first().click();
  await expect(page.locator('body')).not.toHaveClass(/dev-on/);
  await expect(page.locator('#devView')).not.toHaveClass(/\bon\b/);
  expect(errors).toEqual([]);
});

test.describe('loading screen', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('QUIZSPILL writes itself out, then the loading screen goes away', async ({ page }) => {
    await page.route(/gstatic\.com\/firebasejs|cdn\.jsdelivr\.net/, r => r.abort());
    await page.goto('/index.html');
    await expect(page.locator('#splash .worm')).toBeVisible();
    await expect(page.locator('#splash .worm path')).toHaveCount(9);            // one stroke per letter
    // letters start hidden and finish fully drawn
    await page.waitForFunction(() => {                                     // checked every frame, so it can't miss it
      const el = document.querySelector('#splash .worm path:last-child');
      return el && /^0(px)?$/.test(getComputedStyle(el).strokeDashoffset);
    }, null, { polling: 'raf', timeout: 3000 });
    await expect(page.locator('#splash')).toHaveCount(0, { timeout: 5000 });
  });

  test('the loading screen stays up while account data is still loading', async ({ page }) => {
    await page.route(/gstatic\.com\/firebasejs|cdn\.jsdelivr\.net/, r => r.abort());
    // pretend the first class data takes 3.5 s to arrive
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => window.Splash.wait(new Promise(r => setTimeout(r, 3500)))));
    await page.goto('/index.html');
    await page.waitForTimeout(2900);                                      // name finished writing long ago
    await expect(page.locator('#splash')).toHaveCount(1);                 // ...but still waiting for data
    await expect(page.locator('#splash.slow .splash-msg')).toBeVisible(); // "Loading your account…"
    await expect(page.locator('#splash')).toHaveCount(0, { timeout: 4000 });
  });


  test('if the server never answers, the loading screen says so with a Reload button', async ({ page }) => {
    test.setTimeout(30000);
    await page.route(/cdn\.jsdelivr\.net/, r => r.abort());
    await page.route(/gstatic\.com\/firebasejs/, () => {});              // Firebase never arrives
    page.goto('/index.html').catch(() => {});
    await expect(page.locator('#splash .splash-retry')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#splash .splash-msg')).toContainText('Can’t reach QuizSpill');
  });
});

test('wall: a student posts under their own name, not the teacher\'s', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page);
  await page.fill('#postBox', 'Welcome everyone');                   // teacher post
  await page.press('#postBox', 'Enter');
  await becomeStudentAndJoin(page);
  await page.evaluate(() => { studentIdentity.name = 'Ava'; });
  await page.click('[data-student-tab="posts"]');
  await page.fill('#stuPostBox', 'Hi class, Ava here');
  await page.click('#stuPostBtn');
  const posts = page.locator('#studentTabBody .student-post');
  await expect(posts).toHaveCount(2);
  await expect(posts.first()).toContainText('Ava');
  await expect(posts.first()).toContainText('Hi class, Ava here');
  await expect(posts.first()).toContainText('(you)');
  await expect(posts.nth(1)).toContainText('Welcome everyone');
  await expect(posts.nth(1)).toContainText('teacher');
  // the teacher sees the student's name on the student's post
  await page.evaluate(() => { uiMode = 'teacher'; tab = 'activity'; route(); render(); });
  const tposts = page.locator('#classView .post');
  await expect(tposts.filter({ hasText: 'Hi class, Ava here' })).toContainText('Ava');
  await expect(tposts.filter({ hasText: 'Hi class, Ava here' })).not.toContainText('Teacher');
  expect(errors).toEqual([]);
});

test('wall: no post box when the teacher turns student posts off; students can delete their own post', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page);
  await becomeStudentAndJoin(page);
  await page.click('[data-student-tab="posts"]');
  await page.fill('#stuPostBox', 'oops');
  await page.click('#stuPostBtn');
  await page.locator('#studentTabBody [data-delwall]').first().click();      // confirm() is auto-accepted
  await expect(page.locator('#studentTabBody .student-post')).toHaveCount(0);
  await page.evaluate(() => { classes[0].settings.studentsCanPost = false; save(); renderStudentClass(); });
  await expect(page.locator('#stuPostBox')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('teacher mode never shows a class you only joined as a student', async ({ page }) => {
  const errors = await openApp(page);
  // a class this account joined as a student (it belongs to another teacher, delivered from the cloud)
  await page.evaluate(() => {
    applyRemoteClass({ id: 'other1', name: 'Mr. Smith Science', code: 'SMITH00001', created: Date.now(), settings: { studentsCanPost: true, wallVisible: true },
      posts: [{ id: 1, text: 'Lab on Friday', time: Date.now() }], assignments: [], shared: [], qsets: [], teacher: { name: 'Mr. Smith', photo: '' } });
    activeId = 'other1'; uiMode = 'teacher'; route(); render();
  });
  await expect(page.locator('#ownedList')).not.toContainText('Mr. Smith Science');
  await expect(page.locator('#classList')).not.toContainText('Mr. Smith Science');
  await expect(page.locator('#classView')).not.toContainText('Lab on Friday');      // not opened, can't post or edit
  await expect(page.locator('#firstClass')).toBeVisible();                         // no classes of your own yet
  // with a class of your own, that one opens instead
  await createClass(page, 'My Class');
  await page.evaluate(() => { activeId = 'other1'; render(); });
  await expect(page.locator('#classView h1')).toHaveText('My Class');
  await expect(page.locator('#ownedList .cls')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('AI quiz: the written-out answer decides which option is correct; untrustworthy questions are dropped', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => parseQuizJSON(JSON.stringify({ questions: [
    { question: 'Which fishing method is older?', options: ['Hook and line', 'Spearfishing', 'Trawling', 'Fly fishing'], answer: 'Spearfishing', correct: 0 },
    { question: '2 + 2?', options: ['3', '4', '5', '6'], correct: 1 },
    { question: 'Answer matches nothing', options: ['a', 'b', 'c', 'd'], answer: 'zebra', correct: 0 },
    { question: 'Two options the same', options: ['x', 'x', 'y', 'z'], answer: 'y', correct: 2 }
  ] })).questions.map(q => q.options[q.correct]));
  expect(r).toEqual(['Spearfishing', '4']);
  expect(errors).toEqual([]);
});

test('market: points from right answers buy a pack; the cube is kept, equipped, and saved on the device', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page);
  await becomeStudentAndJoin(page);
  await page.evaluate(() => renderMarket());          // the Market tab is hidden for now; its code stays
  await expect(page.locator('#mkPoints')).toHaveText('0');
  await expect(page.locator('#mkOpen')).toBeDisabled();
  await expect(page.locator('.mk-item.locked')).toHaveCount(14);
  await page.evaluate(() => { Market.addPoints(2); renderMarket(); });
  await expect(page.locator('#mkPoints')).toHaveText('2');
  await page.click('#mkOpen');
  await expect(page.locator('#modal .pack-reveal h3')).toContainText('Cube');
  await page.click('#modal [data-x]');
  await expect(page.locator('#mkPoints')).toHaveText('1');
  await expect(page.locator('.mk-item:not(.locked)')).toHaveCount(1);
  await expect(page.locator('.mk-item.on')).toHaveCount(1);                       // first cube is equipped
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('qs_market_local')));
  expect(saved.p).toBe(1);
  expect(Object.values(saved.c)).toEqual([1]);
  expect(errors).toEqual([]);
});

test('market: the account is only written when the student leaves, once a minute at most, and only if something changed', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => {
    window.__saves = 0;
    Cloud.enabled = true; Cloud.saveMarket = async () => { window.__saves++; return true; };
    window.__leave = () => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
  });
  for (let i = 0; i < 20; i++) await page.evaluate(() => { Market.addPoints(1); Market.openPack(); });   // lots of changes...
  expect(await page.evaluate(() => window.__saves)).toBe(0);                                      // ...no writes yet
  await page.evaluate(() => window.__leave());
  expect(await page.evaluate(() => window.__saves)).toBe(1);                                      // one write on leaving
  await page.evaluate(() => { Market.addPoints(1); window.__leave(); window.__leave(); });
  expect(await page.evaluate(() => window.__saves)).toBe(1);                                      // not again within a minute
  expect(errors).toEqual([]);
});

test('AI unreachable: the badge says so and the connection check names the address the network blocks', async ({ page }) => {
  const errors = await openApp(page);
  await expect(page.locator('#authText')).toHaveText('AI ready');
  await page.route('https://ai.test/**', r => r.abort());                                // the school filter blocks the AI helper
  await page.evaluate(() => checkAI());
  await expect(page.locator('#authText')).toHaveText('AI unreachable');
  await page.evaluate(() => goNav('ai')); await page.click('[data-maker="ai"]');   // opening the AI maker runs the check on its own
  await expect(page.locator('.ai-check li.bad b')).toHaveText('ai.test');
  await page.evaluate(() => closeAuthPopup());
  await page.click('#authBadge');                                                    // and the badge reopens it
  await expect(page.locator('.ai-check li.bad b')).toHaveText('ai.test');
  await expect(page.locator('.ai-advice')).toContainText('allow ai.test');
  expect(errors).toEqual([]);
});

test('AI: no Puter anywhere, no popups, and the teacher\'s sign-in token is the only pass the AI helper gets', async ({ page }) => {
  const reply = JSON.stringify({ title: 'Rivers', questions: [{ question: 'Longest river in Africa?', options: ['Nile', 'Congo', 'Niger', 'Zambezi'], answer: 'Nile', correct: 0 }] });
  const errors = await openApp(page, { aiReply: reply });
  expect(await page.evaluate(() => [...document.scripts].some(s => /puter/i.test(s.src)) || 'puter' in window)).toBe(false);
  await expect(page.locator('#puterLogout')).toHaveCount(0);
  const auth = [];
  page.on('request', r => { if (r.url() === 'https://ai.test/chat') auth.push(r.headers()['authorization'] || ''); });
  await page.evaluate(() => { Cloud.idToken = async () => 'teacher-token'; });
  let popups = 0; page.on('popup', () => popups++);
  await page.evaluate(() => goNav('ai')); await page.click('[data-maker="ai"]');
  await expect(page.locator('#authScrim')).not.toHaveClass(/show/);
  await page.fill('#aiInput', 'a rivers quiz'); await page.click('#aiSend');
  await expect.poll(() => page.evaluate(() => qsets.some(q => q.title === 'Rivers'))).toBe(true);
  expect(auth.length).toBeGreaterThan(0);
  expect(auth.every(a => a === 'Bearer teacher-token')).toBe(true);
  expect(popups).toBe(0);
  expect(errors).toEqual([]);
});

test('AI: when today\'s allowance is used up, the teacher is told plainly and the badge shows it', async ({ page }) => {
  const errors = await openApp(page);
  await fakeAI(page, () => ({ status: 429, body: { error: 'daily_limit', message: 'The AI has reached today’s free limit for the school. It resets at midnight UTC.' } }));
  await page.evaluate(() => { goNav('ai'); showMaker('ai'); });
  await page.fill('#aiInput', 'a quiz on maps'); await page.click('#aiSend');
  await expect(page.locator('#chatLog .msg.bot').last()).toContainText('today’s free limit');
  await expect(page.locator('#authText')).toHaveText('AI limit reached today');
  expect(errors).toEqual([]);
});

test('AI: before the AI helper is switched on, the Quiz Maker says so and points to the manual maker', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => { Cloud.aiUrl = ''; return checkAI(); });
  await expect(page.locator('#authText')).toHaveText('AI not set up yet');
  await page.evaluate(() => { goNav('ai'); showMaker('ai'); });
  await page.fill('#aiInput', 'a quiz on maps'); await page.click('#aiSend');
  await expect(page.locator('#chatLog .msg.bot').last()).toContainText('Manual Question Maker');
  expect(errors).toEqual([]);
});

test('AI mode: a typed request goes straight to the AI, no step-by-step questions', async ({ page }) => {
  const reply = JSON.stringify({ title: 'Dinosaurs', questions: [{ question: 'Which dinosaur had three horns?', options: ['Triceratops', 'T. rex', 'Stegosaurus', 'Raptor'], answer: 'Triceratops', correct: 0 }] });
  const errors = await openApp(page, { aiReply: reply, chat: JSON.stringify({ reply: 'Great, making it now!', action: 'make', asking: '', topic: 'dinosaurs', grade: 'Grade 3', count: 12, difficulty: '' }) });
  const prompts = page.aiPrompts;
  await page.evaluate(() => goNav('ai'));
  await page.click('[data-maker="ai"]');
  await page.fill('#aiInput', 'please make me a dinosaur quiz with 12 questions for 3rd grade');
  await page.click('#aiSend');
  await expect.poll(() => page.evaluate(() => qsets.some(q => q.title === 'Dinosaurs'))).toBe(true);
  expect(prompts[0]).toMatch(/^CHAT/);                        // the chat turn decides it's ready, then the quiz is written
  expect(prompts[1]).toContain('EXACTLY 12 questions');
  expect(prompts[1]).toContain('dinosaur quiz');
  expect(prompts[1]).not.toContain('Hangman');
  const set = await page.evaluate(() => qsets.find(q => q.title === 'Dinosaurs'));
  expect(set.grade).toBe('Grade 3');
  await expect(page.locator('#chatLog')).not.toContainText('What grade level');
  expect(await page.evaluate(() => parseRequest('a dinosaur quiz').count)).toBe(10);
  expect(errors).toEqual([]);
});

async function writeManualSet(page) {
  // Manual sets never need the AI: pretend it isn't switched on.
  await page.evaluate(async () => { Cloud.aiUrl = ''; await checkAI(); goNav('ai'); await new Promise(r => setTimeout(r, 50)); closeAuthPopup(); });
  await page.click('[data-maker="manual"]');
  await expect(page.locator('#qeScrim')).toHaveClass(/show/);
  await expect(page.locator('#qeSaveBtn')).toContainText('Finish');
  await page.fill('#qeTitle', 'My planets');
  const card = page.locator('#qeBodyEdit .qe-qcard').first();
  await card.locator('[data-field="question"]').fill('Which planet is red?');
  const opts = card.locator('[data-optval]');
  for (const [i, t] of ['Mars', 'Venus', 'Earth', 'Pluto'].entries()) await opts.nth(i).fill(t);
  await page.click('#qeSaveBtn');
}

test('Manual mode: Finish just saves, with no Hangman boxes and no AI needed', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => goNav('ai'));
  await writeManualSet(page);
  await expect.poll(() => page.evaluate(() => { const s = qsets.find(q => q.title === 'My planets'); return s && s.questions[0].options[s.questions[0].correct]; })).toBe('Mars');
  await expect(page.locator('#qeScrim')).not.toHaveClass(/show/);
  await expect(page.locator('#modal')).not.toContainText('Hangman');
  await page.evaluate(() => goNav('questions'));
  await expect(page.locator('#questionsView')).not.toContainText('Hangman');
  await page.click('[data-edit="qs_preset"]');
  await expect(page.locator('#qeBodyEdit .qe-qcard').first()).toBeVisible();
  await expect(page.locator('[data-field="hangmanClue"]')).toHaveCount(0);
  await page.evaluate(() => closeQuestionEditor());
  // Coming back shows the two cards again, with no AI sign-in popup
  await page.evaluate(() => { goNav('questions'); goNav('ai'); });
  await page.waitForTimeout(300);
  await expect(page.locator('#authScrim')).not.toHaveClass(/show/);
  await expect(page.locator('#makerPick')).toBeVisible();
  await expect(page.locator('#chatWrap')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Quiz Maker page: two cards; AI opens the chat and Back returns to the cards', async ({ page }) => {
  const errors = await openApp(page);
  await expect(page.locator('#sidebar li[data-view="ai"]')).toContainText('Quiz Maker');
  await page.evaluate(() => goNav('ai'));
  await expect(page.locator('#aiView h1')).toHaveText('Quiz Maker');
  await expect(page.locator('[data-maker="ai"]')).toContainText('AI Question Maker');
  await expect(page.locator('[data-maker="manual"]')).toContainText('Manual Question Maker');
  await expect(page.locator('#makerPick .mk-scene')).toHaveAttribute('data', 'media/maker-scene.svg');
  await expect(page.locator('[data-maker="ai"]')).toContainText('AI Question Maker');
  await expect(page.locator('[data-maker="manual"]')).toContainText('Manual Question Maker');
  await expect(page.locator('#chatWrap')).toBeHidden();
  await page.click('[data-maker="ai"]');
  await expect(page.locator('#chatWrap')).toBeVisible();
  await expect(page.locator('#makerPick')).toBeHidden();
  await page.click('#makerBack');
  await expect(page.locator('#makerPick')).toBeVisible();
  expect(errors).toEqual([]);
});

test('confetti: a burst plays over the page and then removes itself', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => celebrate(true));
  await expect(page.locator('.confetti.big img')).toBeVisible();
  await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 7000 });
  expect(errors).toEqual([]);
});

test('confetti: the leaderboard cheers once for a new top-3 spot, not on every visit', async ({ page }) => {
  await openApp(page);
  const cheers = await page.evaluate(() => {
    let n = 0; celebrate = () => { n++; };
    studentIdentity.id = 'me';
    const box = document.createElement('div'); box.id = 'studentTabBody'; document.body.appendChild(box);
    const c = { id: 'lbtest', remote: true, leaderboard: [
      { sid: 'a', name: 'Ann', correct: 9 }, { sid: 'me', name: 'Me', correct: 5 }, { sid: 'b', name: 'Bo', correct: 1 }] };
    renderStudentLeaderboard(c); renderStudentLeaderboard(c);          // 2nd place, seen twice: one cheer
    const first = n;
    c.leaderboard[1].correct = 10; c.leaderboard.sort((x, y) => y.correct - x.correct);
    renderStudentLeaderboard(c);                                       // moved up to 1st: cheer again
    return [first, n];
  });
  expect(cheers).toEqual([1, 2]);
});

test('AI mode: a loading animation shows while the AI makes questions, then goes away', async ({ page }) => {
  const reply = JSON.stringify({ title: 'Planets', questions: [{ question: 'Which planet is red?', options: ['Mars', 'Venus', 'Earth', 'Jupiter'], answer: 'Mars', correct: 0, hangmanClue: 'The red planet', hangmanAnswer: 'Mars' }] });
  const errors = await openApp(page);
  await fakeAI(page, p => p.startsWith('CHAT') ? JSON.stringify({ reply: 'Great, making it now!', action: 'make', asking: '', topic: 'planets', grade: 'Grade 4', count: 10, difficulty: '' }) : reply, 1500);   // a slow AI
  await page.evaluate(() => goNav('ai'));
  await page.click('[data-maker="ai"]');
  await page.fill('#aiInput', 'a planets quiz for 4th grade with 10 questions');
  await page.click('#aiSend');
  await expect(page.locator('#aiLoader')).toContainText('Making 10 questions');
  await expect(page.locator('#aiLoader .ai-loader-anim')).toBeVisible();
  await expect.poll(() => page.evaluate(() => qsets.some(q => q.title === 'Planets'))).toBe(true);
  await expect(page.locator('#aiLoader')).toHaveCount(0);
  expect(errors).toEqual([]);
});


test('AI chat: every message goes to the AI, which only makes quizzes and never answers other things', async ({ page }) => {
  const errors = await openApp(page, { chat: JSON.stringify({ reply: 'Hi! I only make quizzes. What topic should we use?', action: 'chat', asking: '', topic: '', grade: '', count: 0, difficulty: '' }) });
  const prompts = page.aiPrompts;
  await page.evaluate(() => { goNav('ai'); showMaker('ai'); });
  const before = await page.evaluate(() => qsets.length);
  await page.fill('#aiInput', 'hi');
  await page.click('#aiSend');
  await expect(page.locator('#chatLog .msg.bot').last()).toHaveText('Hi! I only make quizzes. What topic should we use?');
  await page.fill('#aiInput', 'what is the capital of France?');
  await page.click('#aiSend');
  await expect.poll(() => prompts.length).toBe(2);
  expect(prompts[1]).toContain('do NOT answer it');                     // the rules travel with every message
  expect(prompts[1]).toContain('Teacher: hi');                          // and so does the conversation so far
  expect(prompts[1]).toContain('Teacher: what is the capital of France?');
  expect(await page.evaluate(() => qsets.length)).toBe(before);         // nothing was made
  expect(errors).toEqual([]);
});

test('AI chat: it asks for topic, grade and count one at a time with tap buttons, then makes the quiz', async ({ page }) => {
  const reply = JSON.stringify({ title: 'Volcanoes', questions: [{ question: 'What comes out of a volcano?', options: ['Lava', 'Snow', 'Sand', 'Milk'], answer: 'Lava', correct: 0, hangmanClue: 'Melted rock', hangmanAnswer: 'Lava' }] });
  const errors = await openApp(page, { aiReply: reply });
  const turns = [
      { reply: 'Sure! What topic should it be on?', action: 'ask', asking: 'topic', topic: '', grade: '', count: 0 },
      { reply: 'Volcanoes, nice. What grade is it for?', action: 'ask', asking: 'grade', topic: 'volcanoes', grade: '', count: 0 },
      { reply: 'How many questions?', action: 'ask', asking: 'count', topic: 'volcanoes', grade: 'Grade 5', count: 0 },
      { reply: 'Great, making it now!', action: 'make', asking: '', topic: 'volcanoes', grade: 'Grade 5', count: 15 }];
  await fakeAI(page, p => p.startsWith('CHAT') ? JSON.stringify(turns.shift()) : reply);
  const prompts = page.aiPrompts;
  await page.evaluate(() => { goNav('ai'); showMaker('ai'); });
  const say = async t => { await page.fill('#aiInput', t); await page.click('#aiSend'); };
  await say('make me a quiz');
  await expect(page.locator('#chatLog .msg.bot').last()).toHaveText('Sure! What topic should it be on?');
  await expect(page.locator('#chatChips')).toContainText('The solar system');
  await say('volcanoes');
  await expect(page.locator('[data-chip="5th"]')).toBeVisible();
  await page.click('[data-chip="5th"]');
  await expect(page.locator('[data-chip="15"]')).toBeVisible();
  await page.click('[data-chip="15"]');
  await expect.poll(() => page.evaluate(() => qsets.some(q => q.title === 'Volcanoes'))).toBe(true);
  const gen = prompts.find(p => !p.startsWith('CHAT'));
  expect(gen).toContain('EXACTLY 15 questions');
  expect(gen).toContain('volcanoes');
  expect(gen).toContain('Grade 5');
  expect(await page.evaluate(() => qsets.find(q => q.title === 'Volcanoes').grade)).toBe('Grade 5');
  expect(errors).toEqual([]);
});

test('AI chat: if the quiz writer refuses an unsuitable topic, nothing is saved', async ({ page }) => {
  const errors = await openApp(page, { aiReply: '{"refuse":true}' });
  await page.evaluate(() => { goNav('ai'); showMaker('ai'); });
  const before = await page.evaluate(() => qsets.length);
  await page.fill('#aiInput', 'a quiz about something not for school, any grade, 10 questions');
  await page.click('#aiSend');
  await expect(page.locator('#chatLog .msg.bot').last()).toContainText("can't make a quiz on that topic");
  expect(await page.evaluate(() => qsets.length)).toBe(before);
  expect(errors).toEqual([]);
});


test('student tabs: Join class comes first, then each class; Practice and Market are gone', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page, 'Math');
  await becomeStudentAndJoin(page);
  await expect(page.locator('#studentClassTabs')).toBeHidden();              // no pill row at the top any more
  const tabs = page.locator('#studentNav li.sn-item');
  await expect(tabs.first()).toContainText('Join class');
  await expect(tabs.nth(1)).toContainText('Math');
  await expect(page.locator('[data-student-tab="practice"]')).toHaveCount(0);
  await expect(page.locator('[data-student-tab="market"]')).toHaveCount(0);
  await expect(page.locator('[data-student-tab="assignments"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('class icon: the teacher picks one (shortlist or search) and it shows for teacher and students', async ({ page, isMobile }) => {
  const errors = await openApp(page);
  await createClass(page, 'Science');
  await page.click('#gear');
  await page.click('#si');
  await expect(page.locator('#ipGrid [data-icon="bxs-flask"]')).toBeVisible();
  await page.fill('#ipSearch', 'planet');
  await expect(page.locator('#ipGrid [data-icon="bxs-planet"]')).toBeVisible();
  await page.click('#ipGrid [data-icon="bxs-planet"]');
  await expect(page.locator('#modal')).toContainText('Teacher settings');      // back to settings
  expect(await page.evaluate(() => classes[0].settings.icon)).toBe('bxs-planet');
  await expect(page.locator('#classView .ctop h1 i.bxs-planet')).toBeVisible();
  await page.evaluate(() => closeModal());
  await becomeStudentAndJoin(page);
  await expect(page.locator(isMobile ? '#bottomBar i.bxs-planet' : '#studentNav li.sn-item i.bxs-planet')).toBeVisible();
  expect(errors).toEqual([]);
});

test('student menu: tapping Join class and a class switches pages (side menu on computers, bottom bar on phones)', async ({ page, isMobile }) => {
  const errors = await openApp(page);
  await createClass(page, 'Math');
  await becomeStudentAndJoin(page);
  const item = id => isMobile ? page.locator(`#bottomBar [data-bb="${id}"]`) : page.locator(`#studentNav li[data-student-nav="${id}"] a`);
  await item('__join').click();
  await expect(page.locator('#joinCodeInput')).toBeVisible();
  const id = await page.evaluate(() => joinedIds[0]);
  await item(id).click();
  await expect(page.locator('[data-student-tab="assignments"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('class page: the Post button posts what was typed; Activity, Assignments and Analytics tabs; Students button opens the list', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page, 'Period 3');
  await expect(page.locator('#classView .tabs button')).toHaveText(['Activity', 'Assignments', 'Analytics']);
  await page.fill('#postBox', 'Test on Friday');
  await page.click('#classView .actions [data-act="post"]');
  await expect(page.locator('#classView')).toContainText('Test on Friday');
  await addStudents(page, [{ id: 's1', name: 'Ava' }]);
  await page.click('#classView [data-show-roster]');
  await expect(page.locator('#modal')).toContainText('Ava');
  await expect(page.locator('#modal')).toContainText('Not played yet');
  expect(errors).toEqual([]);
});

test('assignments: edit changes title and due date; delete asks first', async ({ page }) => {
  const errors = await openApp(page);
  page.removeAllListeners('dialog');
  let answer = false; page.on('dialog', d => answer ? d.accept() : d.dismiss());
  await createClass(page, 'Period 3');
  await page.evaluate(() => { classes[0].assignments.unshift({ id: 5, text: 'Read chapter 4', time: Date.now() }); save(); tab = 'assignments'; render(); });
  await page.click('[data-edit-asg="5"]');
  await page.fill('#ask', 'Read chapter 5');
  await page.fill('#dueIn', '2030-01-02');
  await page.click('#modal [data-ok]');
  await expect(page.locator('#classView .asg-title')).toHaveText('Read chapter 5');
  expect(await page.evaluate(() => new Date(classes[0].assignments[0].due).getDate())).toBe(2);
  await page.click('[data-del="assignments:5"]');                 // dismissed: still there
  await expect(page.locator('#classView .asg-title')).toHaveCount(1);
  answer = true;
  await page.click('[data-del="assignments:5"]');
  await expect(page.locator('#classView .asg-title')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('question editor: closing with unsaved changes asks first', async ({ page }) => {
  const errors = await openApp(page);
  page.removeAllListeners('dialog');
  let asked = 0; page.on('dialog', d => { asked++; d.dismiss(); });
  await page.evaluate(() => { goNav('questions'); editQuiz('qs_preset'); });
  await page.keyboard.press('Escape');                                // nothing changed: closes without asking
  await expect(page.locator('#qeScrim')).not.toHaveClass(/show/);
  expect(asked).toBe(0);
  await page.evaluate(() => editQuiz('qs_preset'));
  await page.fill('#qeTitle', 'Changed');
  await page.keyboard.press('Escape');                                // dismissed: stays open
  expect(asked).toBe(1);
  await expect(page.locator('#qeScrim')).toHaveClass(/show/);
  expect(errors).toEqual([]);
});

test('analytics: a tab on the class page with the 24-hour numbers and a Done column per quiz, no Analytics page in the menu', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page, 'Period 3');
  await addStudents(page, [{ id: 's1', name: 'Ava' }, { id: 's2', name: 'Ben' }]);
  await page.evaluate(() => {
    const c = classes[0];
    c.assignments.unshift({ id: 9, kind: 'quiz', quizId: 'qs_preset', text: 'Quiz: Preset', time: Date.now() - 1000 });
    cloudScores[c.id] = [{ sid: 's1', name: 'Ava', game: 'battleship', quizId: 'qs_preset', won: true, quit: false, score: 3, time: Date.now(), answers: [{ qIdx: 0, correct: true }, { qIdx: 1, correct: false }] }];
    save(); goNav('analytics');
  });
  await expect(page.locator('#classView [data-tab="analytics"]')).toHaveClass(/on/);
  await expect(page.locator('#sidebar li[data-view="analytics"]')).toHaveCount(0);
  await expect(page.locator('#classView .an-strip')).toContainText('1active today');
  const rows = page.locator('#classView .an-table tbody tr');
  await expect(rows.filter({ hasText: 'Ava' })).toContainText('Done');
  await expect(rows.filter({ hasText: 'Ben' })).toContainText('Not played');
  await page.click('[data-an-sort="name"]');
  await expect(rows.first()).toContainText('Ava');
  expect(errors).toEqual([]);
});

test('student: Next up comes first with a Play button, and closing a finished game shows a results card', async ({ page }) => {
  const errors = await openApp(page);
  await createClass(page, 'Period 3');
  await page.evaluate(() => { classes[0].assignments.unshift({ id: 7, kind: 'quiz', quizId: 'qs_preset', text: 'Planets quiz', time: Date.now() - 1000 }); save(); });
  await becomeStudentAndJoin(page);
  await page.click('[data-student-tab="home"]');
  await expect(page.locator('.sh-next h2')).toHaveText('Planets quiz');
  await expect(page.locator('.sh-next .playbtn')).toHaveText(/Play/);
  await page.evaluate(() => openGame('battleship', null));
  await page.evaluate(() => { const f = document.getElementById('battleFrame'); window.dispatchEvent(new MessageEvent('message', { data: { type: 'gameEnd', game: 'battleship', quizId: 'qs_preset', won: true, score: 3, answers: [{ qIdx: 0, correct: true }, { qIdx: 1, correct: false }] }, source: f.contentWindow })); });
  await page.click('#battleClose');
  await expect(page.locator('#modal h3')).toHaveText('1 of 2 right');
  await expect(page.locator('#modal')).toContainText('Planets quiz');
  await expect(page.locator('#modal [data-rv]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Quiz Maker and Questions: review the new AI quiz, duplicate a set, and pick the correct answer with a real radio button', async ({ page }) => {
  const reply = JSON.stringify({ title: 'Volcanoes', questions: [{ question: 'What is magma?', options: ['Molten rock', 'Ice', 'Sand', 'Water'], answer: 'Molten rock' }] });
  const errors = await openApp(page, { aiReply: reply });
  await page.evaluate(() => goNav('ai'));
  await page.click('[data-maker="ai"]');
  await page.fill('#aiInput', 'a volcano quiz');
  await page.click('#aiSend');
  await page.click('[data-review-qs]');
  await expect(page.locator('#qeScrim')).toHaveClass(/show/);
  await expect(page.locator('#qeTabPreview')).toHaveClass(/on/);
  await page.click('#qeTabEdit');
  const radios = page.locator('.qe-qcard').first().locator('input[type=radio]');
  await expect(radios).toHaveCount(4);
  await radios.nth(2).check();
  await expect(page.locator('.qe-qcard').first().locator('.qe-opt').nth(2)).toHaveClass(/is-correct/);
  await page.click('#qeSaveBtn');
  await page.evaluate(() => goNav('questions'));
  const before = await page.evaluate(() => qsets.length);
  await page.locator('[data-dupqs]').first().click();
  expect(await page.evaluate(() => qsets.length)).toBe(before + 1);
  await expect(page.locator('#qsList')).toContainText('(copy)');
  expect(errors).toEqual([]);
});

test('sign-in sheet: labelled boxes, and the hidden form cannot be reached', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => Gate.show('in'));
  await expect(page.locator('label[for="agInEmail"]')).toHaveText('Email');
  expect(await page.evaluate(() => document.querySelector('.ag-up').inert && !document.querySelector('.ag-in').inert && document.getElementById('content').inert)).toBe(true);
  await page.locator('[data-go="up"]:visible').click();   // the green side panel on computers, the text link on phones
  expect(await page.evaluate(() => !document.querySelector('.ag-up').inert && document.querySelector('.ag-in').inert)).toBe(true);
  await page.evaluate(() => Gate.hide());
  expect(await page.evaluate(() => document.getElementById('content').inert)).toBe(false);
  expect(errors).toEqual([]);
});

test('a class made by someone hostile cannot run code on a student\'s page, or break it', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => {
    const x = '"><img src=x onerror="window.__pwned=1">';
    uiMode = 'student';
    const d = { id: 'evil' + x, code: 'EVIL' + x, name: x, ownerUid: 'z', settings: { leaderboard: true, icon: x }, teacher: { name: x, photo: 'x" onerror="window.__pwned=1' },
      posts: [{ id: x, text: x, time: x }, null], assignments: [{ id: x, text: x, time: 1, due: x }, { id: 2, kind: 'quiz', quizId: 'q' + x, text: x, time: 1, game: x }],
      leaderboard: [{ sid: 'a', name: x, correct: x }], qsets: [{ id: 'q' + x, title: x, questions: [{ question: x, options: 'no', correct: x }] }] };
    const c = applyRemoteClass(d); joinedIds = [c.id]; openStudentClass(c.id); route();
  });
  for (const tab of ['home', 'posts', 'assignments', 'leaderboard', 'mistakes', 'scores']) {
    await page.evaluate(t => { studentTab = t; renderStudentClass(); }, tab);
    await expect(page.locator('#studentTabBody')).not.toBeEmpty();
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => window.__pwned), tab).toBeUndefined();
  }
  expect(errors).toEqual([]);
});
