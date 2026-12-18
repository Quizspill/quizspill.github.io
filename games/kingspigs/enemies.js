// Kings and Pigs: every entity type (pigs, boss, cannon, bombs, crates, pickups) and speech bubbles.
// Contract: docs/kingspigs-plan.md sections 1.2, 3.4, 3.5. Uses only the core world API; no timers, no DOM.
window.KP = window.KP || {};
(function () {
  'use strict';
  var KP = window.KP;

  // Anims that play once: [frames, seconds per frame] (timings from plan 1.2). Every other sheet loops via KP.frameAt.
  var D = { 'boxpig/throw': [5, .08], 'bombpig/throw': [5, .08], 'bombpig/pick': [4, .08], 'boxhide/anticipate': [2, .1],
    'matchpig/light-match': [3, .1], 'matchpig/light-cannon': [3, .1], 'cannon/shoot': [4, .08], 'bomb/boom': [6, .07],
    'items/diamond-hit': [2, .1], 'items/heart-hit': [2, .1] };
  ['pig', 'kingpig'].forEach(function (s) { D[s + '/attack'] = [5, .07]; D[s + '/hit'] = [2, .1]; D[s + '/dead'] = [4, .125]; });
  ['bang', 'attack', 'boom', 'dead', 'hello', 'hi', 'question', 'loser', 'no', 'wtf'].forEach(function (k) {
    D['bubble/' + k + '-in'] = [3, .1]; D['bubble/' + k + '-out'] = [2, .1];
  });

  // Per-kind numbers for things that take hammer hits. h is the plain (box-less) hit box height.
  var PIG = { sk: 'pig', w: 18, h: 17, hp: 2, chase: 75, reach: 26, hitTo: 24, hitH: 20, cool: 1, knock: 140, inv: .25, sc: 1, see: 160 };
  var BOSS = { sk: 'kingpig', w: 36, h: 40, hp: 12, chase: 60, reach: 40, hitTo: 44, hitH: 40, cool: 1.2, knock: 60, inv: .4, sc: 2, see: 400 };
  var HIDE = { h: 18, knock: 140, inv: .25 }, MATCH = { h: 16, knock: 140, inv: .25 };

  function fr(e) { var d = D[e.a]; return d ? Math.min(d[0] - 1, Math.floor(e.at / d[1])) : KP.frameAt(e.a, e.at); }
  function done(e) { var d = D[e.a]; return !d || e.at >= d[0] * d[1]; }
  function setA(e, a) { if (e.a !== a) { e.a = a; e.at = 0; } }
  function ov(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }
  function approach(v, d) { return v > 0 ? Math.max(0, v - d) : Math.min(0, v + d); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function bbox() { return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h }; }
  function drawSelf(ctx) { KP.drawFrame(ctx, this.a, fr(this), this.x, this.y, this.face > 0, this.sc); }

  function base(spec, a, w, h, update) {
    return { t: spec.t, x: spec.x, y: spec.y, w: w, h: h, vx: spec.vx || 0, vy: spec.vy || 0, face: spec.face || -1,
      a: a, at: 0, sc: 1, enemy: false, dead: false, top: false, update: update, draw: drawSelf, bbox: bbox };
  }

  // Plan 1.2 "sees the player": in range and a clear straight line between chests, sampled every 16 px.
  function sees(e, range, dyMax) {
    var p = KP.player;
    if (!p || p.dead) return false;
    var ex = e.x, ey = e.y - e.h / 2, dx = p.x - ex, dy = p.y - p.h / 2 - ey;
    if (Math.abs(dx) >= range || Math.abs(dy) >= dyMax) return false;
    for (var n = Math.ceil(Math.hypot(dx, dy) / 16), i = 1; i < n; i++) if (KP.solidAt(ex + dx * i / n, ey + dy * i / n)) return false;
    return true;
  }

  function burst(e, n) { for (var i = 0; i < n; i++) KP.spawn({ t: 'piece', x: e.x, y: e.y - e.h / 2 }); }
  function drop(e, t, n) { for (var i = 0; i < n; i++) KP.spawn({ t: t, x: e.x, y: e.y - 2, vx: n > 1 ? (i - 1) * 60 : 0 }); }

  // Wall or ledge (no floor 2 px past the front foot) ahead.
  function blocked(e) {
    var fx = e.x + e.face * (e.w / 2 + 2);
    return KP.solidAt(fx, e.y - 4) || !KP.solidAt(fx, e.y + 1) && !KP.platformAt(fx, e.y + 1);
  }

  // ---- damage and death, shared by every pig kind ----
  function hitBy(box, dir) {
    var e = this, c = e.c;
    if (e.hp <= 0 || e.ignore > 0) return false;
    if (e.carry === 'box') burst(e, 4);
    e.carry = null; e.h = c.h;   // a box or bomb pig drops its load and fights on as a plain pig (no hit sheet of its own)
    e.hp--; e.ignore = c.inv; e.hitT = .3; e.atk = false; e.alert = true; e.lost = 0;
    e.vx = c.knock * dir; e.vy = -160;
    if (e.hp <= 0) die(e);
    else if (c === BOSS) {
      if (!e.wtf) { e.wtf = true; KP.bubble(e, 'wtf'); }
      if (e.hp === 3) KP.bubble(e, 'no');
      if (e.hp <= 6 && !e.added) {
        e.added = true;
        e.adds.forEach(function (tx) { var x = tx * 32 + 16; KP.spawn({ t: 'pig', x: x, y: e.y, face: x < e.x ? 1 : -1 }); });
      }
    }
    return true;
  }

  function die(e) {
    if (e.dying) return;
    e.dying = true; e.hp = 0; e.atk = false; e.carry = null; e.h = e.c.h;
    if (e.c === BOSS) return;   // boss scores when its dead anim ends
    KP.addScore(25);
    if (e.t === 'boxhide' || e.t === 'matchpig') { burst(e, e.t === 'boxhide' ? 4 : 2); e.dead = true; }
    if (e.t === 'boxhide' || Math.random() < .5) drop(e, 'diamond', 1);
  }

  function makePig(spec, c, carry) {
    var e = base(spec, carry ? carry + 'pig/idle' : c.sk + '/idle', c.w, carry === 'box' ? 26 : carry ? 20 : c.h, pigUpdate);
    e.c = c; e.carry = carry; e.enemy = true; e.hp = e.maxHp = c.hp; e.sc = c.sc;
    e.hitT = e.ignore = e.cd = e.lost = e.jt = 0; e.alert = c === BOSS; e.atk = false;
    e.hitBy = hitBy; e.kill = function () { die(e); };
    return e;
  }

  function pigUpdate(dt) {
    var e = this, c = e.c;
    e.at += dt; e.ignore -= dt; e.hitT -= dt; e.cd -= dt;
    if (c === BOSS && !e.hi) { e.hi = true; KP.bubble(e, 'hello'); }
    if (e.hp <= 0) {
      setA(e, c.sk + '/dead');
      if (done(e) && !e.dead) { e.dead = true; if (c === BOSS) { KP.addScore(500); KP.onBossDead(); } }
    } else if (e.hitT > 0) setA(e, c.sk + '/hit');
    else if (e.carry) carry(e);
    else if (e.atk) strike(e);
    else brain(e, dt);
    if (e.onGround && (e.hp <= 0 || e.hitT > 0)) e.vx = approach(e.vx, 600 * dt);
    KP.moveBody(e, dt);
    if (e.hp > 0 && e.hitT <= 0 && !e.carry && !e.atk)
      setA(e, c.sk + (!e.onGround ? (e.vy < 0 ? '/jump' : '/fall') : Math.abs(e.vx) > 1 ? '/run' : '/idle'));
  }

  function brain(e, dt) {
    var c = e.c, p = KP.player, dx = p.x - e.x, s = sees(e, c.see, 48), boss = c === BOSS;
    if (s) { if (!e.alert) KP.bubble(e, 'bang'); e.alert = true; e.lost = 0; }
    else if (!boss && e.alert && (e.lost += dt) >= 2) { e.alert = false; KP.bubble(e, 'question'); }
    if (!e.onGround) return;
    if (!e.alert) { if (blocked(e)) e.face = -e.face; e.vx = 45 * e.face; return; }
    if (Math.abs(dx) > 2) e.face = dx < 0 ? -1 : 1;
    if (s && Math.abs(dx) < c.reach && e.cd <= 0) { e.atk = true; e.struck = false; e.vx = 0; setA(e, c.sk + '/attack'); }
    else if (boss && (e.jt += dt) >= 4) { e.jt = 0; e.vx = 140 * e.face; e.vy = -380; }
    else e.vx = Math.abs(dx) < c.reach || blocked(e) ? 0 : (boss && e.hp <= 6 ? 85 : c.chase) * e.face;
  }

  // Attack anim; the damage box is live on frames 2-3 only, so frames 0-1 are the telegraph.
  function strike(e) {
    var c = e.c, f = fr(e);
    if (e.onGround) e.vx = 0;
    if (!e.struck && f >= 2 && f <= 3) {
      var x0 = e.face > 0 ? e.x + 4 : e.x - c.hitTo;
      if (ov({ x: x0, y: e.y - c.hitH, w: c.hitTo - 4, h: c.hitH }, KP.player.bbox())) {
        e.struck = true;
        if (KP.hurtPlayer(1, e.x) && c === BOSS) KP.bubble(e, 'loser');
      }
    }
    if (done(e)) { e.atk = false; e.cd = c.cool; }
  }

  // Box pig and bomb pig before they lose their load.
  function carry(e) {
    var k = e.carry, dx = KP.player.x - e.x, s = sees(e, k === 'box' ? 220 : 260, 160);
    if (e.a === k + 'pig/throw') {
      if (!e.thrown && fr(e) >= 3) {
        e.thrown = true;
        if (k === 'box') KP.spawn({ t: 'thrownbox', x: e.x + e.face * 8, y: e.y - 24, vx: 160 * e.face, vy: -220 });
        else KP.spawn({ t: 'bomb', x: e.x + e.face * 8, y: e.y - 18, vx: Math.max(-200, Math.min(200, dx * 1.1)), vy: -260 });
      }
      if (done(e)) { if (k === 'box') { e.carry = null; e.h = PIG.h; e.alert = true; } else setA(e, 'bombpig/pick'); }
    } else if (e.a === 'bombpig/pick') { if (done(e)) setA(e, 'bombpig/idle'); }
    else {
      if (Math.abs(dx) > 2) e.face = dx < 0 ? -1 : 1;
      if (!s) e.cd = Math.max(e.cd, .5);   // a short wind-up after first sight, so the first throw is never instant
      else if (e.cd <= 0) {
        e.thrown = false; e.cd = 2.4; setA(e, k + 'pig/throw');
        if (k === 'bomb' && Math.random() < .3) KP.bubble(e, 'boom');
      }
    }
  }

  // ---- pig hiding in a box ----
  function hideUpdate(dt) {
    var e = this;
    e.at += dt; e.ignore -= dt; e.hitT -= dt; e.st -= dt;
    if (e.hitT > 0) { e.s = 'rest'; e.st = .8; e.hop = false; }
    else if (e.s === 'idle') {
      setA(e, 'boxhide/look');
      if (sees(e, 120, 48)) { e.face = KP.player.x < e.x ? -1 : 1; e.s = 'ant'; e.st = .2; setA(e, 'boxhide/anticipate'); }
    } else if (e.s === 'ant') { if (e.st <= 0) { e.s = 'air'; e.hop = true; e.vy = -300; e.vx = 110 * e.face; } }
    else if (e.s === 'rest') { setA(e, e.st > .8 ? 'boxhide/ground' : 'boxhide/look'); if (e.st <= 0) e.s = 'idle'; }
    if (e.onGround && !e.hop) e.vx = approach(e.vx, 600 * dt);
    KP.moveBody(e, dt);
    if (e.s === 'air') {
      setA(e, e.vy < 0 ? 'boxhide/jump' : 'boxhide/fall');
      if (e.onGround) { e.s = 'rest'; e.st = .95; e.hop = false; e.vx = 0; }
    }
  }
  function hideDraw(ctx) {
    if (this.ignore > 0 && Math.floor(this.ignore * 20) % 2) return;   // blink: the box has no hit sheet
    var t = this.at % 2, f = this.a === 'boxhide/look' ? (t < .375 ? Math.floor(t / .125) : 0) : fr(this);
    KP.drawFrame(ctx, this.a, f, this.x, this.y, this.face > 0, 1);
  }

  // ---- cannon, fired by its match pig ----
  function cannonUpdate(dt) {
    var e = this, m = e.mp, p = KP.player;
    e.at += dt;
    // Spawned here, not in makeEntity: core builds the room's entity list from makeEntity's return values.
    if (!m) m = e.mp = KP.spawn({ t: 'matchpig', x: e.x - e.face * 24, y: e.y, face: e.face });
    if (e.a === 'cannon/shoot') {
      if (!e.fired && fr(e) >= 1) { e.fired = true; KP.spawn({ t: 'ball', x: e.x + e.face * 12, y: e.y - 4, vx: 240 * e.face }); }
      if (done(e)) setA(e, 'cannon/idle');
    }
    if (!m || m.hp <= 0) return;
    if (e.lt > 0) {
      if ((e.lt -= dt) <= .3) setA(m, 'matchpig/light-cannon');
      if (e.lt <= 0) { setA(m, 'matchpig/match-on'); setA(e, 'cannon/shoot'); e.fired = false; }
    } else if (sees(e, 400, 24) && (p.x - e.x) * e.face > 0) {
      if ((e.cd -= dt) <= 0) { e.cd = 3; e.lt = .6; setA(m, 'matchpig/light-match'); }
    } else e.cd = Math.max(e.cd, .5);
  }

  // ---- bombs ----
  function bombUpdate(dt) {
    var e = this, vx = e.vx;
    e.at += dt;
    if (e.a === 'bomb/boom') { if (done(e)) e.dead = true; return; }
    KP.moveBody(e, dt);
    if (e.hitWall) e.vx = -vx * .5;
    if (e.onGround) e.vx = approach(e.vx, 400 * dt);
    if ((e.fuse -= dt) <= 0) {
      setA(e, 'bomb/boom'); e.top = true; e.vx = e.vy = 0;
      var p = KP.player, cy = e.y - 8, blast = { x: e.x - 40, y: cy - 40, w: 80, h: 80 };
      if (Math.hypot(p.x - e.x, p.y - p.h / 2 - cy) < 40) KP.hurtPlayer(1, e.x);
      KP.ents.forEach(function (o) { if (o !== e && o.hitBy && ov(o.bbox(), blast)) o.hitBy(blast, o.x < e.x ? -1 : 1); });
      KP.shake(.25);
    }
  }

  function smash(e) { if (!e.dead) { burst(e, 4); e.dead = true; } }

  function pickup(spec) {
    var e = base(spec, 'items/' + spec.t, 12, 10, function (dt) {
      e.at += dt;
      if (e.got) { if (done(e)) e.dead = true; return; }
      KP.moveBody(e, dt);
      if (e.onGround) e.vx = approach(e.vx, 400 * dt);
    });
    if (spec.vy == null) e.vy = -200;
    e.touch = function () {
      if (e.got) return;
      e.got = true; setA(e, 'items/' + e.t + '-hit');
      if (e.t === 'diamond') KP.addDiamonds(1); else KP.addHeart();
    };
    return e;
  }

  var MAKE = {
    pig: function (s) { return makePig(s, PIG); },
    boxpig: function (s) { return makePig(s, PIG, 'box'); },
    bombpig: function (s) { return makePig(s, PIG, 'bomb'); },
    kingpig: function (s) { var e = makePig(s, BOSS); e.adds = s.adds || []; KP.boss = e; return e; },
    boxhide: function (s) {
      var e = base(s, 'boxhide/look', 20, 18, hideUpdate);
      e.c = HIDE; e.enemy = true; e.hp = e.maxHp = 3; e.hitT = e.ignore = e.st = 0; e.s = 'idle';
      e.hitBy = hitBy; e.kill = function () { die(e); }; e.draw = hideDraw;
      e.touch = function () { if (e.hop && e.hp > 0) KP.hurtPlayer(1, e.x); };
      return e;
    },
    matchpig: function (s) {
      var e = base(s, 'matchpig/match-on', 18, 16, function (dt) { e.at += dt; e.ignore -= dt; KP.moveBody(e, dt); });
      e.c = MATCH; e.enemy = true; e.hp = e.maxHp = 1; e.ignore = 0;
      e.hitBy = hitBy; e.kill = function () { die(e); };
      return e;
    },
    cannon: function (s) { var e = base(s, 'cannon/idle', 24, 18, cannonUpdate); e.cd = .5; e.lt = 0; return e; },
    ball: function (s) {
      var e = base(s, 'cannon/ball', 12, 12, function (dt) {
        KP.moveBody(e, dt);
        if (e.hitWall) { burst(e, 2); e.dead = true; }
      });
      e.noGrav = true;
      e.touch = function () { KP.hurtPlayer(1, e.x); e.dead = true; };
      e.draw = function (ctx) { KP.drawFrame(ctx, 'cannon/ball', 0, e.x, e.y - 6, false); };
      return e;
    },
    bomb: function (s) {
      var e = base(s, 'bomb/on', 12, 12, bombUpdate);
      e.fuse = 1.6;
      e.hitBy = function (box, dir) {
        if (e.a === 'bomb/boom') return false;
        e.vx = 240 * dir; e.vy = -220; return true;
      };
      return e;
    },
    thrownbox: function (s) {
      var e = base(s, 'box/idle', 18, 14, function (dt) {
        KP.moveBody(e, dt);
        if (e.hitWall || e.hitCeil || e.onGround) smash(e);
      });
      e.touch = function () { KP.hurtPlayer(1, e.x); smash(e); };
      e.hitBy = function () { smash(e); return true; };
      return e;
    },
    box: function (s) {
      var e = base(s, 'box/idle', 20, 16, function (dt) {
        if (e.hp > 0 || (e.bt -= dt) > 0) return;
        smash(e);
        if (s.drop === 'heart') drop(e, 'heart', 1); else if (s.drop) drop(e, 'diamond', s.drop === 'diamonds' ? 3 : 1);
      });
      e.hp = e.maxHp = 1;
      e.hitBy = function () {
        if (e.hp <= 0) return false;
        e.hp = 0; e.bt = .1; setA(e, 'box/hit'); return true;
      };
      return e;
    },
    diamond: pickup,
    heart: pickup,
    piece: function (s) {
      var e = base(s, 'box/piece' + (1 + Math.floor(Math.random() * 4)), 6, 6, function (dt) {
        KP.moveBody(e, dt);
        if (e.onGround) e.vx = approach(e.vx, 300 * dt);
        if ((e.life -= dt) <= 0) e.dead = true;
      });
      e.vx = rnd(40, 120) * (Math.random() < .5 ? -1 : 1); e.vy = -rnd(120, 220); e.life = .8;
      e.draw = function (ctx) {
        ctx.save(); ctx.globalAlpha = Math.max(0, e.life / .8);
        KP.drawFrame(ctx, e.a, 0, e.x, e.y - 3, false);
        ctx.restore();
      };
      return e;
    },
    bubble: function (s) {
      var o = s.owner, k = 'bubble/' + s.kind, e = base({ t: 'bubble', x: o.x, y: o.y - o.h - 2 }, k + '-in', 0, 0, function (dt) {
        e.at += dt; e.x = o.x; e.y = o.y - o.h - 2;   // tail tip 2 px above the owner's head
        if (e.a === k + '-in') { if (e.at >= 1.3) setA(e, k + '-out'); } else if (done(e)) e.dead = true;
      });
      e.owner = o; e.top = true;
      return e;
    }
  };

  KP.makeEntity = function (spec) { return MAKE.hasOwnProperty(spec.t) ? MAKE[spec.t](spec) : null; };

  // One bubble per owner: a new one replaces the old.
  KP.bubble = function (owner, kind) {
    if (owner.bub) owner.bub.dead = true;
    owner.bub = KP.spawn({ t: 'bubble', owner: owner, kind: kind });
  };
})();
