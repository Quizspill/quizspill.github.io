/* platformer-engine.js — the rules of the Platformer game, kept apart from drawing so tests can run levels fast.
   PlatEngine.load(level) makes a world; PlatEngine.step(world, input) moves it on by one frame (60 per second).
   input = { dir: -1 | 0 | 1, jump: true while the jump key is held, press: true on the frame it was pressed }.
   step() returns a list of events for the game to react to: fruit, hurt, checkpoint, end, bounce, land, stomp.
   Ice levels (level.world 'ice') are slippery: you speed up and slow down gradually.
   Crabs (R) walk back and forth on their ledge; land on top to stomp one, touch it any other way and it hurts. */
var PlatEngine = (function () {
  'use strict';
  var T = 16;                                   // one tile is 16 x 16 art pixels
  var PW = 16, PH = 24;                         // the player's hit box (the sprite is 32 x 32)
  var RUN = 1.7, GRAV = 0.27, MAXFALL = 6, SLIDE = 1.3;
  var JUMP = 5.2, DJUMP = 4.8, WJUMP_Y = 5, WJUMP_X = 2.2, BOUNCE = 8.2;
  var FIRE_CYCLE = 240, FIRE_WARN = 150, FIRE_ON = 170;   // off, then warning flicker, then burning

  function load(L) {
    var rows = L.map, H = rows.length, W = rows[0].length, ents = [], start = { x: T, y: 0 };
    var solid = rows.map(function (r) { return r.split('').map(function (c) { return c === '#' || c === 'F'; }); });
    rows.forEach(function (r, ty) {
      r.split('').forEach(function (c, tx) {
        var x = tx * T, y = ty * T;
        if (c === 'S') start = { x: x, y: y + T - PH };
        else if (c === 'o') ents.push({ k: 'fruit', x: x, y: y, got: false });
        else if (c === '^') ents.push({ k: 'spike', x: x, y: y });
        else if (c === 'C') ents.push({ k: 'cp', x: x, y: y, on: false, t: 0 });
        else if (c === 'E') ents.push({ k: 'end', x: x, y: y, hit: false, t: 0 });
        else if (c === 'T') ents.push({ k: 'tramp', x: x, y: y, t: 99 });
        else if (c === 'F') ents.push({ k: 'fire', x: x, y: y - T, ph: (tx * 37) % FIRE_CYCLE });
        else if (c === 'X' || c === 'Y' || c === 'Z')
          ents.push({ k: 'saw', x0: x + T / 2, y0: y + T / 2, ax: c === 'X' ? 'x' : c === 'Y' ? 'y' : '', range: c === 'Y' ? 3 * T : 4 * T, spd: 0.8, x: x + T / 2, y: y + T / 2 });
        else if (c === 'M' || c === 'V')
          ents.push({ k: 'plat', x0: x, y0: y, ax: c === 'M' ? 'x' : 'y', range: 4 * T, spd: 0.6, x: x, y: y, dx: 0, dy: 0, w: 32, h: 8 });
        else if (c === '_') ents.push({ k: 'fall', x0: x, y0: y, x: x, y: y, w: 32, h: 10, t: 0, vy: 0, state: 0 });
        else if (c === 'R') ents.push({ k: 'crab', x0: x, x: x, y: y + T - 14, w: 22, h: 14, vx: -0.5, dead: 0 });
        else if (c === 'P') ents.push({ k: 'deco', x: x, y: y });
      });
    });
    var w = { W: W, H: H, ice: L.world === 'ice', solid: solid, ents: ents, t: 0, start: start, cp: { x: start.x, y: start.y }, fruit: 0, done: false };
    w.p = fresh(start);
    return w;
  }
  function fresh(at) {
    return { x: at.x, y: at.y, vx: 0, vy: 0, onG: false, on: null, jumps: 0, coyote: 0, buf: 0, lock: 0,
             wall: 0, face: 1, dj: 0, dead: 0, hitT: 0 };
  }

  function isSolid(w, tx, ty) {
    if (tx < 0 || tx >= w.W) return true;       // the level edges are walls
    if (ty < 0) return false;
    if (ty >= w.H) return false;                // falling off the bottom is a pit
    return w.solid[ty][tx];
  }
  function boxHitsSolid(w, x, y, bw, bh) {
    var x0 = Math.floor(x / T), x1 = Math.floor((x + bw - 0.01) / T), y0 = Math.floor(y / T), y1 = Math.floor((y + bh - 0.01) / T);
    for (var ty = y0; ty <= y1; ty++) for (var tx = x0; tx <= x1; tx++) if (isSolid(w, tx, ty)) return true;
    return false;
  }
  function overlap(ax, ay, aw, ah, bx, by, bw, bh) { return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by; }
  function pingpong(t, range, spd) { var d = (t * spd) % (2 * range); return d < range ? d : 2 * range - d; }

  function moveEnts(w) {
    w.ents.forEach(function (e) {
      if (e.k === 'saw' && e.ax) { var o = pingpong(w.t, e.range, e.spd); e.x = e.x0 + (e.ax === 'x' ? o : 0); e.y = e.y0 + (e.ax === 'y' ? o : 0); }
      else if (e.k === 'plat') {
        var o2 = pingpong(w.t, e.range, e.spd), nx = e.x0 + (e.ax === 'x' ? o2 : 0), ny = e.y0 - (e.ax === 'y' ? o2 : 0);
        e.dx = nx - e.x; e.dy = ny - e.y; e.x = nx; e.y = ny;
      } else if (e.k === 'fall') {
        if (e.state === 1 && ++e.t > 30) e.state = 2;                     // shakes for half a second, then drops
        if (e.state === 2) { e.vy = Math.min(e.vy + 0.2, 5); e.y += e.vy; }
      } else if (e.k === 'tramp' && e.t < 99) e.t++;
      else if ((e.k === 'cp' || e.k === 'end') && (e.on || e.hit)) e.t++;
      else if (e.k === 'crab') {
        if (e.dead) { e.dead++; return; }
        var nx2 = e.x + e.vx, ahead = e.vx < 0 ? nx2 : nx2 + e.w, feet = Math.floor((e.y + e.h + 2) / T);
        if (boxHitsSolid(w, nx2, e.y, e.w, e.h) || !isSolid(w, Math.floor(ahead / T), feet)) e.vx = -e.vx; else e.x = nx2;
      }
    });
  }
  function fireOn(w, e) { return (w.t + e.ph) % FIRE_CYCLE >= FIRE_ON; }
  function fireState(w, e) { var c = (w.t + e.ph) % FIRE_CYCLE; return c >= FIRE_ON ? 2 : c >= FIRE_WARN ? 1 : 0; }

  function step(w, inp) {
    var ev = [], p = w.p;
    w.t++;
    moveEnts(w);
    if (p.dead) { p.dead++; return ev; }
    if (w.done) return ev;

    // ride a moving platform
    if (p.on && p.on.k === 'plat') { p.x += p.on.dx; if (!boxHitsSolid(w, p.x, p.y + p.on.dy, PW, PH)) p.y += p.on.dy; }
    if (p.on && p.on.k === 'fall' && p.on.state === 0) p.on.state = 1;

    // sideways
    if (p.lock > 0) p.lock--;
    else if (w.ice) p.vx += (inp.dir * RUN - p.vx) * (p.onG ? 0.05 : 0.1);    // slippery
    else p.vx = inp.dir * RUN;
    if (inp.dir) p.face = inp.dir;

    // jumping: a short grace time after leaving a ledge, and a jump pressed just before landing still counts
    p.buf = inp.press ? 7 : Math.max(0, p.buf - 1);
    p.coyote = p.onG ? 6 : Math.max(0, p.coyote - 1);
    var wallL = !p.onG && boxHitsSolid(w, p.x - 1, p.y + 2, 1, PH - 4), wallR = !p.onG && boxHitsSolid(w, p.x + PW, p.y + 2, 1, PH - 4);
    p.wall = (wallL && inp.dir < 0) ? -1 : (wallR && inp.dir > 0) ? 1 : 0;
    if (p.buf) {
      if (p.coyote > 0) { p.vy = -JUMP; p.jumps = 1; p.coyote = 0; p.buf = 0; ev.push('jump'); }
      else if (wallL || wallR) { var d = wallL ? 1 : -1; p.vy = -WJUMP_Y; p.vx = d * WJUMP_X; p.face = d; p.lock = 12; p.jumps = 1; p.buf = 0; ev.push('jump'); }
      else if (p.jumps < 2) { p.vy = -DJUMP; p.jumps = 2; p.dj = 18; p.buf = 0; ev.push('jump'); }
    }
    if (!inp.jump && p.vy < -2.5 && !p.bounced) p.vy = -2.5;           // let go early for a small hop
    if (p.vy >= 0) p.bounced = false;
    p.vy = Math.min(p.vy + GRAV, p.wall && p.vy > 0 ? SLIDE : MAXFALL);
    if (p.dj) p.dj--;

    // move and collide, one axis at a time
    p.x += p.vx;
    if (boxHitsSolid(w, p.x, p.y, PW, PH)) {
      if (p.vx > 0) p.x = Math.floor((p.x + PW) / T) * T - PW; else if (p.vx < 0) p.x = Math.floor(p.x / T + 1) * T;
      p.vx = 0;
    }
    var prevBottom = p.y + PH, wasG = p.onG;
    p.y += p.vy; p.onG = false; p.on = null;
    if (boxHitsSolid(w, p.x, p.y, PW, PH)) {
      if (p.vy > 0) { p.y = Math.floor((p.y + PH) / T) * T - PH; p.onG = true; }
      else p.y = Math.floor(p.y / T + 1) * T;
      p.vy = 0;
    }
    if (p.vy >= 0) w.ents.forEach(function (e) {                         // platforms you can jump up through
      if ((e.k !== 'plat' && e.k !== 'fall') || p.onG) return;
      if (e.k === 'fall' && e.state === 2 && e.y > e.y0 + 40) return;
      if (prevBottom <= e.y + 1 + Math.max(0, e.dy || 0) && p.y + PH >= e.y && p.x + PW > e.x + 2 && p.x < e.x + e.w - 2) {
        p.y = e.y - PH; p.vy = 0; p.onG = true; p.on = e;
      }
    });
    if (p.onG) { p.jumps = 0; if (!wasG) ev.push('land'); }

    // things you touch
    var cx = p.x, cy = p.y;
    for (var i = 0; i < w.ents.length; i++) {
      var e = w.ents[i];
      if (e.k === 'fruit' && !e.got && overlap(cx, cy, PW, PH, e.x + 3, e.y + 3, 10, 10)) { e.got = true; e.gotT = w.t; w.fruit++; ev.push('fruit'); }
      else if (e.k === 'spike' && overlap(cx, cy, PW, PH, e.x + 3, e.y + 9, 10, 7)) hurt();
      else if (e.k === 'saw' && overlap(cx + 2, cy + 2, PW - 4, PH - 4, e.x - 15, e.y - 15, 30, 30)) hurt();
      else if (e.k === 'fire' && fireOn(w, e) && overlap(cx, cy, PW, PH, e.x + 3, e.y + 3, 10, 13)) hurt();
      else if (e.k === 'tramp' && p.vy >= 0 && overlap(cx, cy, PW, PH, e.x + 1, e.y + 6, 14, 10)) {
        p.vy = -BOUNCE; p.bounced = true; p.jumps = 1; p.onG = false; e.t = 0; ev.push('bounce');
      }
      else if (e.k === 'cp' && !e.on && overlap(cx, cy, PW, PH, e.x + 2, e.y - 24, 12, 40)) {
        e.on = true; e.t = 0; w.cp = { x: e.x, y: e.y + T - PH }; ev.push('checkpoint');
      }
      else if (e.k === 'crab' && !e.dead && overlap(cx, cy, PW, PH, e.x, e.y, e.w, e.h)) {
        if (p.vy > 0 && cy + PH - p.vy <= e.y + 6) { e.dead = 1; p.vy = -4.5; p.bounced = true; p.jumps = 1; ev.push('stomp'); }
        else hurt();
      }
      else if (e.k === 'end' && !e.hit && overlap(cx, cy, PW, PH, e.x - 4, e.y - 16, 24, 32)) { e.hit = true; e.t = 0; w.done = true; ev.push('end'); }
      if (p.dead) break;
    }
    if (p.y > w.H * T + 8) hurt();
    function hurt() { if (p.dead) return; p.dead = 1; p.vx = 0; p.vy = 0; ev.push('hurt'); }
    return ev;
  }

  // back to the last checkpoint; falling platforms go back up
  function respawn(w) {
    w.p = fresh(w.cp);
    w.ents.forEach(function (e) {
      if (e.k === 'fall') { e.x = e.x0; e.y = e.y0; e.t = 0; e.vy = 0; e.state = 0; }
      if (e.k === 'crab' && !e.dead && Math.abs(e.x - w.cp.x) < 48) e.x = e.x0;     // don't come back right on top of a crab
    });
  }

  return { T: T, PW: PW, PH: PH, load: load, step: step, respawn: respawn, fireState: fireState };
})();
