// Kings and Pigs: the 10 castle rooms, how they are drawn, and the rule checker (plan section 1.3 / 3.3).
window.KP = window.KP || {};
(function (KP) {
  'use strict';

  KP.ROOMS = [{
    name: 'Gatehouse',
    grid: [
      '########################',
      '#......................#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#............###########',
      '########################'],
    doorIn: [2, 7], doorOut: [21, 6],
    ents: [{ t: 'box', x: 5, y: 7, drop: 'diamond' }, { t: 'pig', x: 9, y: 7 }, { t: 'box', x: 15, y: 6, drop: 'heart' }, { t: 'pig', x: 18, y: 6 }],
    deco: [{ k: 'window', x: 4, y: 2 }, { k: 'banner', x: 10, y: 1 }, { k: 'window2', x: 16, y: 2 }]
  }, {
    name: 'Barracks',
    grid: [
      '##############################',
      '#............................#',
      '#............................#',
      '#............................#',
      '#.............====...........#',
      '#............................#',
      '#.........====......=====....#',
      '#............................#',
      '#.....====...................#',
      '#............................#',
      '##############################'],
    doorIn: [2, 9], doorOut: [27, 9],
    ents: [{ t: 'pig', x: 8, y: 7 }, { t: 'pig', x: 15, y: 9 }, { t: 'pig', x: 15.5, y: 3 }, { t: 'box', x: 22, y: 5, drop: 'diamonds' }],
    deco: [{ k: 'banner', x: 4, y: 1 }, { k: 'window', x: 9, y: 2 }, { k: 'window2', x: 21, y: 2 }, { k: 'banner', x: 18, y: 1 }]
  }, {
    name: 'Storeroom',
    grid: [
      '##############################',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#....................#########',
      '#....................#########',
      '#.................############',
      '#..............###############',
      '##############################'],
    doorIn: [2, 9], doorOut: [27, 5],
    ents: [{ t: 'box', x: 5, y: 9, drop: 'diamond' }, { t: 'pig', x: 9, y: 9 }, { t: 'box', x: 12, y: 9 }, { t: 'pig', x: 16, y: 8 },
      { t: 'box', x: 19, y: 7, drop: 'heart' }, { t: 'boxpig', x: 24, y: 5 }],
    deco: [{ k: 'window', x: 4, y: 3 }, { k: 'banner', x: 12, y: 1 }, { k: 'window2', x: 16, y: 2 }, { k: 'banner', x: 25, y: 1 }]
  }, {
    name: 'Powder room',
    grid: [
      '############################',
      '#..........................#',
      '#..........................#',
      '#..........................#',
      '#..........................#',
      '#.................##########',
      '#.................##########',
      '#........========..........#',
      '#..........................#',
      '#...====...................#',
      '#..........................#',
      '############################'],
    doorIn: [2, 10], doorOut: [25, 4],
    ents: [{ t: 'pig', x: 11, y: 10 }, { t: 'pig', x: 22, y: 10 }, { t: 'bombpig', x: 21, y: 4 }],
    deco: [{ k: 'banner', x: 3, y: 1 }, { k: 'window', x: 10, y: 2 }, { k: 'window2', x: 21, y: 7 }, { k: 'banner', x: 14, y: 1 }]
  }, {
    name: 'Crate hall',
    grid: [
      '##############################',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#.....##..........##.........#',
      '#.....##....###...##....##...#',
      '##############################'],
    doorIn: [2, 8], doorOut: [27, 8],
    ents: [{ t: 'box', x: 4, y: 8, drop: 'diamond' }, { t: 'boxhide', x: 11, y: 8 }, { t: 'box', x: 13, y: 7, drop: 'heart' }, { t: 'boxhide', x: 21, y: 8 },
      { t: 'box', x: 18.5, y: 6, drop: 'diamonds' }, { t: 'boxhide', x: 27, y: 8 }],
    deco: [{ k: 'window', x: 4, y: 2 }, { k: 'banner', x: 11, y: 1 }, { k: 'banner', x: 19, y: 1 }, { k: 'window2', x: 23, y: 2 }]
  }, {
    name: 'Gun deck',
    grid: [
      '####################################',
      '#..................................#',
      '#..................................#',
      '#..................................#',
      '#..................................#',
      '#..........=====.........=====.....#',
      '#..................................#',
      '#.....====..........====...........#',
      '#..................................#',
      '####################################'],
    doorIn: [2, 8], doorOut: [34, 8],
    ents: [{ t: 'pig', x: 13, y: 4 }, { t: 'pig', x: 27, y: 4 }, { t: 'cannon', x: 31, y: 8, face: -1 }, { t: 'box', x: 8, y: 6, drop: 'diamond' }],
    deco: [{ k: 'window', x: 6, y: 1 }, { k: 'banner', x: 18, y: 1 }, { k: 'window2', x: 21, y: 1 }, { k: 'banner', x: 32, y: 1 }]
  }, {
    name: 'Armoury',
    grid: [
      '################################',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#.........#############........#',
      '#..............................#',
      '#......###.....................#',
      '#......###.....................#',
      '################################'],
    doorIn: [2, 10], doorOut: [29, 10],
    ents: [{ t: 'pig', x: 13, y: 6 }, { t: 'bombpig', x: 20, y: 6 }, { t: 'pig', x: 15, y: 10 }, { t: 'boxpig', x: 26, y: 10 },
      { t: 'box', x: 4, y: 10, drop: 'heart' }],
    deco: [{ k: 'window', x: 3, y: 2 }, { k: 'banner', x: 8, y: 1 }, { k: 'window2', x: 15, y: 2 }, { k: 'banner', x: 26, y: 1 }]
  }, {
    name: 'Tower stairs',
    grid: [
      '##################',
      '#................#',
      '#................#',
      '#................#',
      '#................#',
      '#########........#',
      '#................#',
      '#.........=====..#',
      '#................#',
      '#...=====........#',
      '#................#',
      '#.........=====..#',
      '#................#',
      '#...=====........#',
      '#................#',
      '#.........=====..#',
      '#................#',
      '##################'],
    doorIn: [2, 16], doorOut: [2, 4],
    ents: [{ t: 'box', x: 14, y: 16, drop: 'heart' }, { t: 'pig', x: 6, y: 12 }, { t: 'box', x: 13, y: 10, drop: 'diamonds' },
      { t: 'pig', x: 6.5, y: 8 }, { t: 'bombpig', x: 7, y: 4 }],
    deco: [{ k: 'window', x: 12, y: 1 }, { k: 'banner', x: 4, y: 1 }, { k: 'window2', x: 1, y: 9 }, { k: 'banner', x: 15, y: 1 }, { k: 'window', x: 6, y: 14 }]
  }, {
    name: 'Great hall',
    grid: [
      '########################################',
      '#......................................#',
      '#......................................#',
      '#......................................#',
      '#......................................#',
      '#......................................#',
      '#.............................##########',
      '#..........................===.........#',
      '#......................................#',
      '#.............############.............#',
      '#.............############.............#',
      '########################################'],
    doorIn: [2, 10], doorOut: [37, 10],
    ents: [{ t: 'box', x: 6, y: 10, drop: 'heart' }, { t: 'boxhide', x: 10, y: 10 }, { t: 'pig', x: 18, y: 8 }, { t: 'cannon', x: 24, y: 8, face: -1 },
      { t: 'boxhide', x: 29, y: 10 }, { t: 'cannon', x: 32, y: 5, face: -1 }, { t: 'bombpig', x: 36, y: 5 }],
    deco: [{ k: 'window', x: 4, y: 2 }, { k: 'banner', x: 10, y: 1 }, { k: 'window2', x: 15, y: 2 }, { k: 'banner', x: 20, y: 1 },
      { k: 'window', x: 25, y: 2 }, { k: 'banner', x: 35, y: 1 }, { k: 'window2', x: 32, y: 7 }]
  }, {
    name: 'Throne room',
    grid: [
      '################################',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#.....====...........====...####',
      '#...........................####',
      '################################'],
    doorIn: [2, 10], doorOut: null,
    ents: [{ t: 'box', x: 7, y: 8, drop: 'heart' }, { t: 'box', x: 23, y: 8, drop: 'heart' }, { t: 'kingpig', x: 22, y: 10, adds: [9, 17] }],
    deco: [{ k: 'banner', x: 5, y: 1 }, { k: 'window', x: 8, y: 2 }, { k: 'banner', x: 12, y: 1 }, { k: 'window2', x: 15, y: 2 },
      { k: 'banner', x: 19, y: 1 }, { k: 'window', x: 22, y: 2 }, { k: 'banner', x: 26, y: 1 }]
  }];

  var T = 32;
  // tiles/decorations.png regions in px: x, y, w, h
  var DECO = { window: [64, 96, 64, 64], window2: [128, 96, 64, 64], banner: [32, 32, 32, 96] };
  // terrain tile by matching-neighbour mask U=1 D=2 L=4 R=8 (plan 3.3); the back wall uses the same tiles 6 rows lower
  var AUTO = [[5, 5], [5, 3], [5, 1], [5, 2], [3, 5], [3, 3], [3, 1], [3, 2], [1, 5], [1, 3], [1, 1], [1, 2], [2, 5], [2, 3], [2, 1], [2, 2]];

  function tileAt(g, x, y) { return y < 0 || y >= g.length || x < 0 || x >= g[0].length ? '#' : g[y][x]; }

  KP.renderRoom = function (room) {
    var g = room.grid, W = g[0].length, H = g.length;
    var cv = document.createElement('canvas'); cv.width = W * T; cv.height = H * T;
    var ctx = cv.getContext('2d'), ter = KP.img('tiles/terrain'), dec = KP.img('tiles/decorations');
    ctx.imageSmoothingEnabled = false;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var solid = g[y][x] === '#';
      var same = function (dx, dy) { return (tileAt(g, x + dx, y + dy) === '#') === solid; };
      var m = (same(0, -1) ? 1 : 0) | (same(0, 1) ? 2 : 0) | (same(-1, 0) ? 4 : 0) | (same(1, 0) ? 8 : 0), c = AUTO[m];
      if (m === 15) c = !same(1, 1) ? [7, 1] : !same(-1, 1) ? [8, 1] : !same(1, -1) ? [7, 2] : !same(-1, -1) ? [8, 2] : c;
      ctx.drawImage(ter, c[0] * T, (c[1] + (solid ? 0 : 6)) * T, T, T, x * T, y * T, T, T);
    }
    (room.deco || []).forEach(function (d) { var r = DECO[d.k]; ctx.drawImage(dec, r[0], r[1], r[2], r[3], d.x * T, d.y * T, r[2], r[3]); });
    // planks last so a window's light never covers them
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (g[y][x] === '=') {
      var l = g[y][x - 1] === '=', r = g[y][x + 1] === '=';
      // the steel-capped row-2 planks read far better than the thin row-1 shelf
      ctx.drawImage(dec, (l && r ? 3 : l ? 4 : r ? 2 : 5) * T, 2 * T, T, T, x * T, y * T, T, T);
    }
    return cv;
  };

  // Every rule from plan 1.3, including that the whole room can be finished with the King's real moves.
  KP.checkRoom = function (room) {
    var g = room.grid || [], H = g.length, W = H ? g[0].length : 0, p = [];
    if (!H) return ['no grid'];
    g.forEach(function (row, y) {
      if (row.length !== W) p.push('row ' + y + ' is ' + row.length + ' wide, not ' + W);
      if (/[^#.=]/.test(row)) p.push('row ' + y + ' has an unknown tile');
    });
    if (p.length) return p;
    if (W < 16 || W > 40) p.push('width ' + W + ' not 16-40');
    if (H < 9 || H > 20) p.push('height ' + H + ' not 9-20');
    var at = function (x, y) { return tileAt(g, x, y); };
    var clear = function (x, y) { return at(x, y) !== '#'; };
    var stand = function (x, y) { return clear(x, y) && at(x, y + 1) !== '.'; };
    for (var x = 0; x < W; x++) if (g[0][x] !== '#' || g[H - 1][x] !== '#') p.push('border open at column ' + x);
    for (var y = 0; y < H; y++) if (g[y][0] !== '#' || g[y][W - 1] !== '#') p.push('border open at row ' + y);

    var doors = [['entry door', room.doorIn]];
    if (room.doorOut) doors.push(['exit door', room.doorOut]);
    doors.forEach(function (d) {
      var c = d[1];
      if (!c || at(c[0], c[1] + 1) !== '#' || at(c[0], c[1]) !== '.' || at(c[0], c[1] - 1) !== '.') p.push(d[0] + ' not on a floor with 2 tiles of air');
    });
    if (room.doorOut && Math.hypot(room.doorOut[0] - room.doorIn[0], room.doorOut[1] - room.doorIn[1]) < 6) p.push('doors closer than 6 tiles');
    if (p.length) return p;

    // Where the King can stand next, from a tile he stands in. Walk or drop off a side, drop through a plank,
    // or jump: up to 2 tiles high and 2 across at full height, or 3 across up to 1 tile high (jump vy -460, run 150).
    var land = function (x, y) { while (y < H && clear(x, y) && !stand(x, y)) y++; return stand(x, y) ? y : -1; };
    function next(x, y) {
      var out = [];
      [-1, 1].forEach(function (s) { if (clear(x + s, y)) out.push([x + s, land(x + s, y)]); });
      if (at(x, y + 1) === '=') out.push([x, land(x, y + 1)]);
      for (var up = 1; up <= 2 && clear(x, y - up); up++) {
        for (var s = -1; s <= 1; s += 2) for (var d = 1; d <= (up === 2 ? 2 : 3) && clear(x + s * d, y - up); d++) out.push([x + s * d, land(x + s * d, y - up)]);
      }
      return out.filter(function (c) { return c[1] >= 0; });
    }
    function reach(x, y) {
      var seen = {}, todo = [[x, y]]; seen[x + ',' + y] = 1;
      while (todo.length) next.apply(null, todo.pop()).forEach(function (c) { if (!seen[c]) { seen[c] = 1; todo.push(c); } });
      return seen;
    }
    var fromIn = reach(room.doorIn[0], room.doorIn[1]), exit = room.doorOut && room.doorOut.join(',');
    if (exit && !fromIn[exit]) p.push('exit door cannot be reached');

    // each spawn: on a floor, reachable from the entry, and (no dead ends) the exit is reachable from it
    var spots = [];
    (room.ents || []).forEach(function (e) {
      var tx = Math.floor(e.x);
      spots.push([e.t, tx, e.y]);
      if (e.t === 'cannon') spots.push(['matchpig', Math.floor((tx * T + T / 2 - (e.face || -1) * 24) / T), e.y]);
      (e.adds || []).forEach(function (ax) { spots.push(['kingpig add', ax, e.y]); });
    });
    spots.forEach(function (s) {
      var key = s[1] + ',' + s[2];
      if (!stand(s[1], s[2])) p.push(s[0] + ' at ' + key + ' not on a floor');
      else if (!fromIn[key]) p.push(s[0] + ' at ' + key + ' cannot be reached');
      else if (exit && !reach(s[1], s[2])[exit]) p.push('exit cannot be reached from ' + s[0] + ' at ' + key);
    });
    (room.deco || []).forEach(function (d) {
      var r = DECO[d.k];
      if (!r) { p.push('unknown deco ' + d.k); return; }
      for (var y = d.y; y < d.y + r[3] / T; y++) for (var x = d.x; x < d.x + r[2] / T; x++) if (!clear(x, y)) p.push(d.k + ' at ' + d.x + ',' + d.y + ' covers a wall');
    });
    return p;
  };
})(window.KP);
