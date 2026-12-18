// Kings and Pigs core: sprites, loop, input, the King, rooms and doors, camera, HUD, screens and the questions.
// Contract: docs/kingspigs-plan.md sections 1.1, 2, 3.4, 3.7, 3.8, 4. Rooms come from rooms.js, everything else
// that moves from enemies.js (KP.makeEntity).
window.KP = window.KP || {};
(function () {
  'use strict';
  var KP = window.KP, T = KP.T = 32;
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d'), VW = 320, VH = 200, padB = 0;
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('coarse');

  // ---------- sprites (plan 3.6) ----------
  var SHEETS = KP.SHEETS = {}, IMGS = {};
  function sheets(dir, names, w, h, ns, fps, ox, oy) {
    names.forEach(function (n, i) { SHEETS[dir + '/' + n] = { w: w, h: h, n: ns[i], fps: fps[i] || 0, ox: ox, oy: oy }; });
  }
  var BODY = ['idle', 'run', 'jump', 'fall', 'ground', 'attack', 'hit', 'dead'], PIGFPS = [10, 12, 0, 0, 0, 14, 10, 8];
  sheets('king', BODY.concat('door-in', 'door-out'), 78, 58, [11, 8, 1, 1, 1, 3, 2, 4, 8, 8], [10, 12, 0, 0, 0, 10, 10, 8, 12, 12], 31, 44);
  sheets('pig', BODY, 34, 28, [11, 6, 1, 1, 1, 5, 2, 4], PIGFPS, 20, 28);
  sheets('kingpig', BODY, 38, 28, [12, 6, 1, 1, 1, 5, 2, 4], PIGFPS, 20, 28);
  sheets('boxpig', ['idle', 'throw'], 26, 30, [9, 5], [10, 12], 14, 30);
  sheets('bombpig', ['idle', 'pick', 'throw'], 26, 26, [10, 4, 5], [10, 12, 12], 13, 26);
  sheets('boxhide', ['look', 'anticipate', 'jump', 'fall', 'ground'], 26, 20, [3, 2, 2, 1, 1], [8, 10, 10], 13, 20);
  sheets('matchpig', ['match-on', 'light-match', 'light-cannon'], 26, 18, [3, 3, 3], [8, 10, 10], 13, 18);
  sheets('cannon', ['idle', 'shoot'], 44, 28, [1, 4], [0, 12], 29, 25);
  sheets('cannon', ['ball'], 44, 28, [1], [], 29, 19);
  sheets('bomb', ['off', 'on', 'boom'], 52, 56, [1, 4, 6], [0, 12, 14], 26, 39);
  sheets('box', ['idle', 'hit'], 22, 16, [1, 1], [], 11, 16);
  sheets('box', ['piece1', 'piece2', 'piece3', 'piece4'], 10, 10, [1, 1, 1, 1], [], 5, 5);
  sheets('door', ['idle', 'opening', 'closing'], 46, 56, [1, 5, 3], [0, 12, 12], 23, 56);
  sheets('items', ['diamond', 'diamond-hit', 'heart', 'heart-hit'], 18, 14, [10, 2, 8, 2], [12, 10, 12, 10], 11, 13);
  sheets('hud', ['heart', 'heart-hit', 'diamond'], 18, 14, [8, 2, 8], [12, 10, 12], 0, 0);
  sheets('hud', ['live-bar'], 66, 34, [1], [], 0, 0);
  sheets('hud', ['numbers'], 6, 8, [10], [], 0, 0);
  sheets('hud', ['logo'], 134, 14, [1], [], 0, 0);
  ['bang', 'attack', 'boom', 'dead', 'hello', 'hi', 'question', 'loser', 'no', 'wtf'].forEach(function (k) {
    sheets('bubble', [k + '-in', k + '-out'], 34, 16, [3, 2], [10, 10], 9, 16);
  });
  sheets('tiles', ['terrain', 'decorations'], 32, 32, [1, 1], [], 0, 0);

  KP.img = function (key) { return IMGS[key]; };
  KP.frameAt = function (key, t) { var s = SHEETS[key]; return Math.floor(t * s.fps) % s.n; };
  KP.frameOnce = function (key, t) { var s = SHEETS[key]; return Math.min(s.n - 1, Math.floor(t * s.fps)); };
  KP.drawFrame = function (g, key, frame, x, y, flip, scale) {
    var s = SHEETS[key], im = IMGS[key];
    if (!s || !im || !im.complete || !im.naturalWidth) return;
    scale = scale || 1; frame = ((frame % s.n) + s.n) % s.n;
    var dw = s.w * scale, dh = s.h * scale, dx = Math.round(x - (flip ? s.w - s.ox : s.ox) * scale), dy = Math.round(y - s.oy * scale);
    if (!flip) return g.drawImage(im, frame * s.w, 0, s.w, s.h, dx, dy, dw, dh);
    g.save(); g.translate(dx + dw, dy); g.scale(-1, 1);
    g.drawImage(im, frame * s.w, 0, s.w, s.h, 0, 0, dw, dh);
    g.restore();
  };

  // ---------- tiles and shared physics ----------
  function tile(tx, ty) { var g = KP.room.grid; return ty < 0 || ty >= g.length || tx < 0 || tx >= g[0].length ? '#' : g[ty][tx]; }
  KP.solidAt = function (x, y) { return tile(Math.floor(x / T), Math.floor(y / T)) === '#'; };
  KP.platformAt = function (x, y) { return tile(Math.floor(x / T), Math.floor(y / T)) === '='; };
  function rowHits(ty, x0, x1, plank) {
    for (var tx = Math.floor(x0 / T); tx <= Math.floor((x1 - 0.001) / T); tx++) { var c = tile(tx, ty); if (c === '#' || (plank && c === '=')) return true; }
    return false;
  }
  function colHits(tx, y0, y1) {
    for (var ty = Math.floor(y0 / T); ty <= Math.floor((y1 - 0.001) / T); ty++) if (tile(tx, ty) === '#') return true;
    return false;
  }
  // x then y; one step moves under 9 px, so only the tile row/column the leading edge enters needs checking
  KP.moveBody = function (e, dt) {
    if (!e.noGrav) e.vy = Math.min(e.vy + 1400 * dt, 520);
    var hw = e.w / 2, nx = e.x + e.vx * dt, ny, c;
    e.hitWall = 0; e.hitCeil = false; e.onGround = false;
    if (e.vx > 0 && colHits(c = Math.floor((nx + hw - 0.001) / T), e.y - e.h, e.y)) { nx = c * T - hw; e.hitWall = 1; }
    else if (e.vx < 0 && colHits(c = Math.floor((nx - hw) / T), e.y - e.h, e.y)) { nx = (c + 1) * T + hw; e.hitWall = -1; }
    e.x = nx; ny = e.y + e.vy * dt;
    if (e.vy > 0) {
      c = Math.floor((ny - 0.001) / T);
      // planks only stop feet that were above the plank's top before this move
      if (e.y <= c * T + 0.01 && rowHits(c, e.x - hw, e.x + hw, !(e.dropT > 0))) { ny = c * T; e.vy = 0; e.onGround = true; }
    } else if (e.vy < 0) {
      c = Math.floor((ny - e.h) / T);
      if (rowHits(c, e.x - hw, e.x + hw, false)) { ny = (c + 1) * T + e.h; e.vy = 0; e.hitCeil = true; }
    }
    e.y = ny;
  };
  function overlap(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }

  // ---------- game state ----------
  var P = KP.player = { x: 0, y: 0, vx: 0, vy: 0, w: 18, h: 26, face: 1, hp: 3, maxHp: 3, inv: 0, onGround: false, dead: false, dropT: 0,
    bbox: function () { return { x: this.x - 9, y: this.y - 26, w: 18, h: 26 }; } };
  var RUN = { play: 1, door: 1, dead: 1, won: 1 };
  var mode = 'title', pausedFrom = 'play', wonT = 0, score = 0, diamonds = 0, shakeT = 0, reviving = false;
  var anim = 'idle', animT = 0, coyote = 0, jumpBuf = 0, jumpCut = true, swingT = 9, swingCd = 0, swingHit = [],
      hitT = 0, fallT = 0, groundT = 0, door = null, doorT = 0, deadT = 0;
  var doorIn = null, doorOut = null, cleared = false, roomCv = null, roomCvs = [], cam = { x: 0, y: 0, look: 0 };
  KP.ents = []; KP.boss = null; KP.time = 0;

  KP.spawn = function (spec) { var e = KP.makeEntity(spec); if (e) KP.ents.push(e); return e || null; };
  KP.addDiamonds = function (n) { diamonds += n; score += 10 * n; };
  KP.addHeart = function () { if (P.hp < P.maxHp) { P.hp++; return true; } score += 20; return false; };
  KP.addScore = function (n) { score += n; };
  KP.shake = function (s) { shakeT = Math.max(shakeT, s); };
  KP.onBossDead = function () { if (mode !== 'won' && !K.over) { mode = 'won'; wonT = 1.2; } };
  KP.hurtPlayer = function (dmg, fromX) {
    if (P.inv > 0 || P.dead || mode !== 'play') return false;
    P.hp = Math.max(0, P.hp - dmg); swingT = 9; jumpCut = true; KP.shake(0.2);
    if (!P.hp) { P.dead = true; deadT = 0; P.vx = 0; mode = 'dead'; return true; }
    hitT = 0.3; P.inv = 1.5; P.vx = P.x < fromX ? -180 : 180; P.vy = -220;
    return true;
  };

  // ---------- questions (plan 2) ----------
  var qOpen = false, qIdx = 0;
  var K = GameKit({ id: 'kingspigs', ammo: 12, gainCorrect: 8, gainWrong: 3, maxWrong: 5, onUpdate: function () {},
                    getScore: function () { return score; }, restart: restart });
  function quiz(o) {
    return makeQuizModal({
      title: o.title, sub: o.sub, feedback: o.feedback, gainCorrect: o.right, gainWrong: o.wrong,
      isOpen: function () { return qOpen; }, setOpen: function (v) { qOpen = v; },
      getIdx: function () { return qIdx; }, setIdx: function (v) { qIdx = v; },
      getAmmo: o.get, setAmmo: o.set, onUpdate: function () {},
      onAnswer: function (q, c) { K.answers.push({ qIdx: q, correct: c }); if (!c && o.counted) K.wrong++; }
    });
  }
  var getPower = function () { return K.ammo; }, setPower = function (v) { K.ammo = v; };
  var gold = function (s) { return '<b style="color:#f0c14b">' + s + '</b>'; };
  var powerQ = quiz({ title: 'Out of Power!', sub: 'Right = <b>+8 Power</b> &nbsp;&middot;&nbsp; Wrong = +3 Power and a strike',
    right: 8, wrong: 3, get: getPower, set: setPower, counted: true,
    feedback: function (ok) { return ok ? gold('+8 Power') : '+3 Power. That is a strike.'; } });
  var reviveQ = quiz({ title: 'The King has fallen!', sub: 'Right = <b>3 hearts</b> &nbsp;&middot;&nbsp; Wrong = 1 heart and a strike',
    right: 3, wrong: 1, get: function () { return P.hp; }, set: function (v) { P.hp = Math.min(P.maxHp, v); }, counted: true,
    feedback: function (ok) { return ok ? gold('Back with 3 hearts') : 'Back with 1 heart. That is a strike.'; } });
  var doorQ = quiz({ title: 'Unlock the door', sub: 'Right = <b>+4 Power and 5 diamonds</b>. Wrong answers here are not strikes.',
    right: 4, wrong: 0, get: getPower, set: setPower,
    feedback: function (ok) { return ok ? gold('+4 Power, +5 diamonds') : 'No bonus this time.'; } });
  // the world is frozen while a question is open (mode 'quiz' runs no steps); then() picks the next mode
  function ask(q, counted, then) {
    if (K.over) return;
    clearKeys(); mode = 'quiz';
    q(function (ok) { if (counted && K.wrong >= 5) { mode = 'over'; K.end(false); } else then(ok); });
  }

  // ---------- rooms and doors ----------
  function makeDoor(td, s) { return td && { x: td[0] * T + 16, y: (td[1] + 1) * T, s: s, t: 0 }; }
  function doorOpen() { return !!doorOut && doorOut.s === 'opening'; }
  function loadRoom(n) {
    var R = KP.room = KP.ROOMS[n];
    KP.roomIndex = n; KP.time = 0; KP.boss = null; KP.ents = [];
    roomCv = roomCvs[n] || (roomCvs[n] = KP.renderRoom(R));
    doorIn = makeDoor(R.doorIn, 'open'); doorOut = makeDoor(R.doorOut, 'shut'); cleared = false;
    // pushed one by one: a cannon spawns its match pig into KP.ents while it is being made
    R.ents.forEach(function (s) {
      var x = s.x * T + 16;
      KP.spawn(Object.assign({}, s, { x: x, y: (s.y + 1) * T, face: s.face || (x < doorIn.x ? 1 : -1) }));
    });
    fit(); arrive();
  }
  function arrive() {                                       // the King steps out of the entry door
    P.x = doorIn.x; P.y = doorIn.y; P.vx = P.vy = 0; P.dead = false; P.face = doorOut && doorOut.x < doorIn.x ? -1 : 1;
    doorIn.s = 'open'; door = 'out'; doorT = 0; swingT = 9; hitT = 0; mode = 'door';
    camera(0, true);
  }
  function goRoom(n, m) { loadRoom(n); door = null; doorIn.s = 'closing'; doorIn.t = 1; mode = m || 'play'; }
  function drawDoor(d) {
    if (!d) return;
    var key = d.s === 'shut' ? 'door/idle' : d.s === 'closing' ? 'door/closing' : 'door/opening';
    KP.drawFrame(ctx, key, d.s === 'open' ? 4 : KP.frameOnce(key, d.t), d.x, d.y);
  }

  // ---------- the King (plan 1.1) ----------
  function onPlank() {
    var y = P.y + 1;
    return !KP.solidAt(P.x - 8, y) && !KP.solidAt(P.x + 8, y) && (KP.platformAt(P.x - 8, y) || KP.platformAt(P.x + 8, y));
  }
  function king(dt) {
    // presses are latched until a step reads them, so a tap shorter than one step still counts
    var ctl = mode === 'play' && hitT <= 0, jumpHeld = keys.jump || keys.u;
    var jumpHit = taps.jump || taps.u, atkHit = taps.attack;
    taps = {};
    swingT += dt; swingCd -= dt; hitT -= dt; groundT -= dt; jumpBuf -= dt; P.dropT -= dt; P.inv -= dt;
    var dir = ctl ? (keys.r ? 1 : 0) - (keys.l ? 1 : 0) : 0;
    if (dir) { P.vx = Math.max(-150, Math.min(150, P.vx + dir * (P.onGround ? 1800 : 1200) * dt)); P.face = dir; }
    else if (hitT <= 0) { var dv = (P.onGround ? 2200 : 1200) * dt; P.vx = P.vx > 0 ? Math.max(0, P.vx - dv) : Math.min(0, P.vx + dv); }
    if (ctl) {
      if (jumpHit) {
        if (P.onGround && doorOpen() && overlap(P.bbox(), { x: doorOut.x - 12, y: doorOut.y - 40, w: 24, h: 40 })) {
          door = 'in'; doorT = 0; mode = 'door'; P.x = doorOut.x; P.vx = 0; swingT = 9;
        } else jumpBuf = 0.12;
      }
      if (jumpBuf > 0 && coyote > 0) {
        jumpBuf = 0;
        if (keys.d && onPlank()) P.dropT = 0.2;
        else { P.vy = -460; jumpCut = false; coyote = 0; }
      }
      if (!jumpHeld && P.vy < 0 && !jumpCut) { P.vy *= 0.45; jumpCut = true; }
      if (atkHit && swingCd <= 0) {
        if (K.ammo <= 0) return ask(powerQ, true, function () { mode = 'play'; });
        K.ammo--; swingT = 0; swingCd = 0.35; swingHit = [];
      }
    }
    var was = P.onGround;
    KP.moveBody(P, dt);
    if (P.hitWall) P.vx = 0;
    if (P.onGround) { if (!was && fallT > 0.25) groundT = 0.1; fallT = 0; coyote = 0.1; }
    else { coyote -= dt; if (P.vy >= 0) fallT += dt; }

    if (mode === 'dead' && (deadT += dt) >= 0.5 + 0.6) ask(reviveQ, true, function () { reviving = true; arrive(); });
    if (door && (doorT += dt) >= 8 / 12) {
      if (door === 'in') ask(doorQ, false, function (ok) { if (ok) KP.addDiamonds(5); loadRoom(KP.roomIndex + 1); });
      else {
        door = null; if (mode === 'door') mode = 'play'; doorIn.s = 'closing'; doorIn.t = 0;   // never undo 'won'
        if (reviving) { P.inv = 2; reviving = false; }
      }
    }
    var a = P.dead ? 'dead' : door ? 'door-' + door : hitT > 0 ? 'hit' : swingT < 0.3 ? 'attack' :
      !P.onGround ? (P.vy < 0 ? 'jump' : 'fall') : groundT > 0 ? 'ground' : Math.abs(P.vx) > 1 ? 'run' : 'idle';
    if (a !== anim) { anim = a; animT = 0; } else animT += dt;
  }
  function hammer() {                                       // hit box is live in the swing's first two frames
    if (swingT >= 0.2) return;
    var b = { x: P.face > 0 ? P.x + 6 : P.x - 40, y: P.y - 40, w: 34, h: 40 };
    KP.ents.forEach(function (e) {
      if (e.hitBy && swingHit.indexOf(e) < 0 && overlap(b, e.bbox())) { swingHit.push(e); e.hitBy(b, P.face); }
    });
  }
  function drawKing() {
    if (mode === 'play' && P.inv > 0 && hitT <= 0 && Math.floor(P.inv / 0.08) % 2) return;
    var k = 'king/' + anim, once = /attack|hit|dead|door/.test(anim);
    KP.drawFrame(ctx, k, once ? KP.frameOnce(k, animT) : KP.frameAt(k, animT), P.x, P.y, P.face < 0 && !door);
  }

  // ---------- one fixed step (plan 3.7) ----------
  function step(dt) {
    KP.time += dt;
    king(dt);
    if (!RUN[mode]) return;                                 // a question just opened
    hammer();
    KP.ents.slice().forEach(function (e) { e.update(dt); });
    if (!P.dead && !door) {
      var pb = P.bbox();
      KP.ents.forEach(function (e) { if (e.touch && !e.dead && overlap(pb, e.bbox())) e.touch(P); });
    }
    KP.ents = KP.ents.filter(function (e) { return !e.dead; });
    if (doorOut && !cleared && !KP.ents.some(function (e) { return e.enemy && !e.dead && e.hp > 0; })) {
      cleared = true; doorOut.s = 'opening'; doorOut.t = 0; score += 100;
    }
    if (doorIn) doorIn.t += dt;
    if (doorOut) doorOut.t += dt;
    camera(dt); shakeT -= dt;
    if (mode === 'won' && wonT > 0 && (wonT -= dt) <= 0) K.end(true);
  }
  // deadzone 1/4 view wide and 1/3 tall around a look-ahead point; the view never shows past the room
  function camera(dt, snap) {
    cam.look += (P.face * 48 - cam.look) * (snap ? 1 : Math.min(1, dt * 3));
    var fx = P.x + cam.look - VW / 2, fy = P.y - 13 - VH / 2;
    if (snap) { cam.x = fx; cam.y = fy; }
    cam.x = Math.min(Math.max(cam.x, fx - VW / 8), fx + VW / 8);
    cam.y = Math.min(Math.max(cam.y, fy - VH / 6), fy + VH / 6);
    cam.x = Math.max(0, Math.min(roomCv.width - VW, cam.x));
    cam.y = Math.max(0, Math.min(roomCv.height - VH + padB, cam.y));
  }

  // ---------- drawing ----------
  function draw(now) {
    ctx.fillStyle = '#3f3851'; ctx.fillRect(0, 0, VW, VH);
    if (!roomCv) return;
    var sh = shakeT > 0 && RUN[mode] ? 2 : 0;
    ctx.save();
    ctx.translate(Math.round((Math.random() * 2 - 1) * sh) - Math.round(cam.x), Math.round((Math.random() * 2 - 1) * sh) - Math.round(cam.y));
    ctx.drawImage(roomCv, 0, 0);
    drawDoor(doorIn); drawDoor(doorOut);
    KP.ents.forEach(function (e) { if (!e.top) e.draw(ctx); });
    drawKing();
    KP.ents.forEach(function (e) { if (e.top) e.draw(ctx); });
    ctx.restore();
    if (mode !== 'title') hud(now / 1000);
  }
  function text(s, x, y, c) {
    ctx.font = '8px "Press Start 2P"'; ctx.textBaseline = 'top'; ctx.fillStyle = '#3f3851';
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (o) { ctx.fillText(s, x + o[0], y + o[1]); });
    ctx.fillStyle = c; ctx.fillText(s, x, y);
  }
  function hud(t) {
    KP.drawFrame(ctx, 'hud/live-bar', 0, 4, 4);
    for (var i = 0; i < P.hp; i++) KP.drawFrame(ctx, 'hud/heart', KP.frameAt('hud/heart', t), 15 + i * 11, 14);
    KP.drawFrame(ctx, 'hud/diamond', KP.frameAt('hud/diamond', t), 8, 40);
    // the pack's digit strip runs 1 to 9, then 0; white digits get an ink plate or they vanish over pale wall tiles
    ctx.fillStyle = '#3f3851'; ctx.fillRect(26, 42, String(diamonds).length * 6 + 1, 10);
    String(diamonds).split('').forEach(function (d, i) { KP.drawFrame(ctx, 'hud/numbers', (+d + 9) % 10, 27 + i * 6, 43); });
    text('POWER ' + K.ammo, 74, 10, K.ammo > 0 ? '#f6f5fa' : '#d25654');
    text('X ' + K.wrong + '/5', 74, 24, '#fbca97');
    var b = KP.boss;
    if (b && !b.dead && b.hp > 0) {
      var w = Math.min(VW - 48, 128), x = (VW - w) >> 1, y = VH - 14;
      text('KING PIG', (VW >> 1) - 32, y - 14, '#ffeab7');
      ctx.fillStyle = '#3f3851'; ctx.fillRect(x - 2, y - 1, w + 4, 8); ctx.fillRect(x - 1, y - 2, w + 2, 10);
      ctx.fillStyle = '#6e5967'; ctx.fillRect(x, y, w, 6);
      ctx.fillStyle = '#d25654'; ctx.fillRect(x, y, Math.round(w * b.hp / b.maxHp), 6);
    }
  }

  // integer scale only: s art pixels per CSS pixel, view no bigger than the room (plan 4)
  function fit() {
    var st = $('stage'), aw = st.clientWidth, ah = st.clientHeight, s = Math.max(2, Math.floor(Math.min(aw / 320, ah / 180)));
    VW = Math.floor(aw / s); VH = Math.floor(ah / s);
    // sideways phone: the touch buttons float over the bottom 80 CSS px, so let the camera lift the floor above them
    padB = document.body.classList.contains('coarse') && matchMedia('(orientation: landscape)').matches ? Math.max(0, Math.ceil(96 / s) - T) : 0;
    if (KP.room) { VW = Math.min(VW, KP.room.grid[0].length * T); VH = Math.min(VH, KP.room.grid.length * T); }
    cv.width = VW; cv.height = VH; ctx.imageSmoothingEnabled = false;
    cv.style.width = VW * s + 'px'; cv.style.height = VH * s + 'px';
    if (roomCv) camera(0, true);
  }
  addEventListener('resize', fit);

  var acc = 0, last = 0;
  function loop(now) {
    acc += Math.min(100, now - (last || now)); last = now;
    while (acc >= 1000 / 60) { acc -= 1000 / 60; if (RUN[mode]) step(1 / 60); }
    draw(now); requestAnimationFrame(loop);
  }

  // ---------- input (plan 4) ----------
  var keys = { l: false, r: false, u: false, d: false, jump: false, attack: false }, taps = {};
  var KEYMAP = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ' ': 'jump', z: 'jump',
                 ArrowDown: 'd', s: 'd', x: 'attack', j: 'attack', k: 'attack', Enter: 'attack' };
  function keyOf(e) { return KEYMAP[e.key.length === 1 ? e.key.toLowerCase() : e.key]; }
  function clearKeys() {
    for (var k in keys) keys[k] = false;
    taps = {};
    Array.prototype.forEach.call(document.querySelectorAll('.pad .on'), function (b) { b.classList.remove('on'); });
  }
  addEventListener('keydown', function (e) {
    if (qOpen || K.over || mode === 'title') return;
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); return pause(mode !== 'paused'); }
    var k = keyOf(e);
    if (k && mode !== 'paused') { keys[k] = true; if (!e.repeat) taps[k] = true; e.preventDefault(); }
  });
  addEventListener('keyup', function (e) { var k = keyOf(e); if (k) keys[k] = false; });
  addEventListener('blur', clearKeys);
  addEventListener('touchcancel', clearKeys);
  document.addEventListener('visibilitychange', function () { clearKeys(); if (document.hidden) pause(true); });
  [['bL', 'l'], ['bR', 'r'], ['bJ', 'jump'], ['bA', 'attack']].forEach(function (b) {
    var el = $(b[0]);
    function set(v) {
      return function (e) {
        e.preventDefault();
        if (v && (qOpen || !RUN[mode])) return;
        keys[b[1]] = v; if (v) taps[b[1]] = true; el.classList.toggle('on', v);
      };
    }
    el.addEventListener('pointerdown', set(true));
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { el.addEventListener(ev, set(false)); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });

  // ---------- screens ----------
  function pause(on) {
    if (on && RUN[mode] && mode !== 'won') { pausedFrom = mode; mode = 'paused'; clearKeys(); $('pause').hidden = false; $('resumeBtn').focus(); }
    else if (!on && mode === 'paused') { mode = pausedFrom; $('pause').hidden = true; }
  }
  $('pauseBtn').onclick = function () { pause(true); };
  $('resumeBtn').onclick = function () { pause(false); };
  function start() { $('title').hidden = true; clearKeys(); loadRoom(0); }
  $('playBtn').onclick = start;
  function restart() { score = diamonds = 0; P.hp = 3; P.inv = 0; reviving = false; clearKeys(); goRoom(0); }

  // ---------- boot: every sheet and the font, then the title over room 1 ----------
  var names = Object.keys(SHEETS), left = names.length + 1;
  function loaded() {
    if (--left) return;
    goRoom(0, 'title');
    $('title').hidden = false; $('playBtn').focus();
    window.__kp.ready = true;
  }
  names.forEach(function (k) { var im = IMGS[k] = new Image(); im.onload = im.onerror = loaded; im.src = 'kingspigs/img/' + k + '.png'; });
  document.fonts.load('8px "Press Start 2P"').then(loaded, loaded);
  requestAnimationFrame(loop);

  // for tests (plan 3.8)
  window.__kp = {
    ready: false, start: start, keys: keys,
    room: function () { return KP.roomIndex; }, goRoom: function (n) { $('title').hidden = true; goRoom(n); },
    player: function () { return P; }, ents: function () { return KP.ents; },
    killAll: function () { KP.ents.forEach(function (e) { if (e.enemy && !e.dead && e.kill) e.kill(); }); },
    hurt: function (n) { P.inv = 0; return KP.hurtPlayer(n, P.x - 1); },
    state: function () {
      return { mode: mode, room: KP.roomIndex, hearts: P.hp, power: K.ammo, diamonds: diamonds, score: score, strikes: K.wrong,
               doorOpen: doorOpen(), bossHp: KP.boss ? KP.boss.hp : null };
    }
  };
})();
