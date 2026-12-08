// Opens QuizSpill in "this device only" mode: Firebase and Motion are blocked and the AI helper is a fake one at https://ai.test,
// so tests never touch the real database and run the same every time.
const { expect } = require('@playwright/test');

// aiReply: what the AI sends back when asked to write a quiz or clues. chat: its JSON answer to a chat message
// (by default it says "making it now" for a 10 question quiz on "test topic").
async function openApp(page, { aiReply, chat } = {}) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.route(/gstatic\.com\/firebasejs/, r => r.abort());
  await page.route(/cdn\.jsdelivr\.net\/npm\/motion/, r => r.abort());
  await page.route(/\.workers\.dev\//, r => r.abort());              // never call the real AI helper from tests
  await page.addInitScript(([reply, sorted]) => {
    localStorage.setItem('adminhub_tour_done_teacher', '1');
    localStorage.setItem('adminhub_tour_done_student', '1');
  }, [aiReply || null, chat || null]);
  // The fake AI helper: a chat turn (prompt starting "CHAT") gets `chat`, anything else gets `aiReply`. Every prompt is kept in page.aiPrompts.
  page.aiPrompts = [];
  await fakeAI(page, p => p.startsWith('CHAT')
    ? (chat || JSON.stringify({ reply: 'Great, making it now!', action: 'make', asking: '', topic: 'test topic', grade: 'Any', count: 10, difficulty: '' }))
    : (aiReply || ''));
  await page.goto('/index.html');
  await page.waitForFunction(() => typeof render === 'function' && document.querySelector('#classView').children.length > 0);
  await page.evaluate(() => { Cloud.aiUrl = 'https://ai.test'; return checkAI(); });
  await page.waitForSelector('#splash', { state: 'detached' });     // loading screen gone
  return errors;
}

// Answers requests to the fake AI helper. answer(prompt) returns the AI's text, or { status, body } for an error reply.
async function fakeAI(page, answer, delay = 0) {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS' };
  await page.route('https://ai.test/**', async route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (req.url().endsWith('/ping')) return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"ok":true}' });
    const prompt = String((req.postDataJSON() || {}).prompt || '');
    (page.aiPrompts = page.aiPrompts || []).push(prompt);
    if (delay) await new Promise(r => setTimeout(r, delay));
    const a = await answer(prompt);
    if (a && typeof a === 'object') return route.fulfill({ status: a.status, headers: cors, contentType: 'application/json', body: JSON.stringify(a.body) });
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ text: a }) });
  });
}

async function createClass(page, name = 'Period 3') {
  await page.click('#firstClass');
  await page.fill('#ask', name);
  await page.click('#modal [data-ok]');
  await expect(page.locator('#classView h1')).toHaveText(name);
}

// Pretend students have joined (normally they arrive from the cloud).
async function addStudents(page, students) {
  await page.evaluate(list => { classes[0].students = list; save(); render(); }, students);
}

async function becomeStudentAndJoin(page) {
  const code = await page.evaluate(() => classes[0].code);
  await page.evaluate(() => { uiMode = 'student'; route(); });
  await page.fill('#joinCodeInput', code);
  await page.click('#joinCodeBtn');
  await expect(page.locator('[data-student-tab="assignments"]')).toBeVisible();
}

module.exports = { openApp, fakeAI, createClass, addStudents, becomeStudentAndJoin };
