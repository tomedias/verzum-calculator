// Verzum upgrade maths. Pure functions, no React and no DOM.

// Cost of one of each scroll: [Blessing, War, Handbook, Noble, Magic]
export function scrollCosts(cfg) {
  var price = function (ing) {
    if (ing === "Yang") return 1;
    if (ing === "Gaya") return +cfg.gaya || 0;
    return +cfg.prices[ing] || 0;
  };
  var c = [+cfg.rules.bless || 0, 0, 0, 0, 0];
  var detail = [null, null, null, null, null];
  cfg.recipes.forEach(function (r) {
    var opts = r.opts.map(function (o) {
      return o.reduce(function (s, x) { return s + (+x[1] || 0) * price(x[0]); }, 0);
    });
    var best = 0;
    for (var i = 1; i < opts.length; i++) if (opts[i] < opts[best]) best = i;
    var own = cfg.own && cfg.own[r.s];
    var useOwn = own !== undefined && own !== null && own !== "" && isFinite(+own);
    c[r.s] = useOwn ? +own : opts[best];
    detail[r.s] = { opts: opts, best: best, own: useOwn };
  });
  return { c: c, detail: detail };
}

// The extra upgrade chance from an upgrade event and a guild bonus, as a fraction (15% = 0.15).
// boost: { event: [on, percent], guild: [on, percent] }. Each percent is added to every step's chance.
export function bonusOf(boost) {
  var b = 0;
  ["event", "guild"].forEach(function (k) {
    var e = boost && boost[k];
    if (Array.isArray(e) && e[0] && +e[1] > 0) b += Math.min(100, +e[1]) / 100;
  });
  return Math.min(1, b);
}

// Extra chance a Noble Scroll gets for every Noble fail in a row on the same level (rules.nobleRamp, default 2%).
export function nobleRamp(R) {
  var v = R && R.nobleRamp;
  return v !== undefined && v !== null && v !== "" && isFinite(+v) && +v >= 0 ? +v : 0.02;
}

// One level tried with a scroll whose chance starts at p and rises by `ramp` after every fail, until it passes.
// n >= 1: after n fails in a row the next try is guaranteed (it is not counted here).
// s: fails already counted on this level when it starts (a level drop from the level above adds 1), each also +ramp.
// Returns A: average tries with the scroll, q: chance of reaching the guaranteed try,
// most: the most tries with the scroll before it must pass (Infinity when there is no limit),
// sure: true when the chance reaches 100% before the guarantee.
export function rampTries(p, ramp, n, s) {
  s = s > 0 ? s : 0;
  var lim = n >= 1 ? n - s : Infinity;
  if (n >= 1 && lim <= 0) return { A: 0, q: 1, most: 0, sure: false };
  p = Math.min(1, p + (ramp > 0 ? ramp * s : 0));
  if (!(ramp > 0)) {
    if (p >= 1) return { A: 1, q: 0, most: 1, sure: true };
    if (lim === Infinity) return { A: p > 0 ? 1 / p : Infinity, q: 0, most: Infinity, sure: false };
    var q0 = Math.pow(1 - p, lim);
    return { A: (1 - q0) / p, q: q0, most: lim, sure: false };
  }
  var S = 1, A = 0;
  for (var i = 0; i < lim; i++) {
    var pi = Math.min(1, p + ramp * i);
    A += S;
    if (pi >= 1) return { A: A, q: 0, most: i + 1, sure: true };
    S *= 1 - pi;
  }
  return { A: A, q: S, most: lim, sure: false };
}

// item: {lv,mx,steps:[[yang,gaya,p,[[matIndex,qty]]]],ev}
// sel: {frm,to,evo}  plan: {picks:{level:scroll}, pity:{level:n}}
// cfg.bonus: extra chance added to every step (see bonusOf); tools (noScroll) do not get it.
export function compute(item, mats, cfg, sel, plan) {
  var R = cfg.rules, c = item.noScroll ? [0, 0, 0, 0, 0] : scrollCosts(cfg).c, gp = +cfg.gaya || 0;
  var bonus = item.noScroll ? 0 : Math.max(0, +cfg.bonus || 0);
  var ramp = item.noScroll ? 0 : nobleRamp(R);
  var mx = item.mx;
  var frm = Math.max(0, Math.min(sel.frm | 0, mx));
  var evoOn = !!(sel.evo && item.ev);
  var eff = evoOn ? mx : Math.max(0, Math.min(sel.to | 0, mx));
  var thr = +cfg.thr || 0;
  var picks = (!item.noScroll && plan && plan.picks) || {}, pity = (!item.noScroll && plan && plan.pity) || {};
  var matCost = function (list) {
    return list.reduce(function (s, x) { return s + x[1] * (+cfg.prices[mats[x[0]]] || 0); }, 0);
  };
  // An evolved item that fails at +0 with a scroll that drops a level turns back into the previous item,
  // so the evolution (and its Blessing Scroll) has to be paid again.
  var pv = item.prev ? item.prev.ev : null;
  var prevCost = pv ? pv[0] + pv[1] * gp + matCost(pv[3]) + c[0] : 0;
  // Materials, by material number, behind each best-plan cost (Eo): the same sums as E() below, on amounts instead of Yang.
  var vadd = function (v, list, a) { list.forEach(function (x) { v[x[0]] = (v[x[0]] || 0) + a * x[1]; }); return v; };
  var vscale = function (v, a) { var o = {}; for (var x in v) o[x] = v[x] * a; return o; };
  var pvVec = pv ? vadd({}, pv[3], 1) : {};
  var rows = [], EuPrev = 0, EoPrev = 0, j, k;
  for (j = 0; j < mx; j++) {
    var st = item.steps[j], p = Math.min(1, st[2] + bonus);
    var mat = matCost(st[3]);
    var m = st[0] + st[1] * gp + mat;
    var pos = [true, j + 1 <= R.warMax, true, (item.lv || 0) <= R.nobleMax, true];
    var pk = [p, Math.min(1, +R.warP + bonus), Math.min(1, p + (+R.hb)), p, p];
    var n = +pity[j]; n = n >= 1 ? Math.floor(n) : -1;
    // Noble: +ramp after every Noble fail on this level. Magic (when it uses the guarantee): a flat chance.
    // A fail that drops the item from the level above adds 1 to this level's count, so every pass after the
    // first (the item fell back here) starts with 1 fail counted: N3b and N4b.
    var N3 = rampTries(p, ramp, n), N4 = rampTries(p, 0, n);
    var N3b = rampTries(p, ramp, n, 1), N4b = rampTries(p, 0, n, 1);
    var E = function (kk, prev, again) {
      if (!pos[kk]) return Infinity;
      var a3 = again ? N3b : N3, a4 = again ? N4b : N4;
      if (kk === 3) return a3.A * (m + c[3]) + a3.q * (m + c[0]);
      if (kk === 4 && R.magicPity) return a4.A * (m + c[4]) + a4.q * (m + c[0]);
      if (kk === 4) return (m + c[4]) / p;
      if (j === 0) return (m + c[kk] + (1 - pk[kk]) * prevCost) / pk[kk];
      return (m + c[kk] + (1 - pk[kk]) * prev) / pk[kk];
    };
    var eu = [], eo = [];
    for (k = 0; k < 5; k++) { eu.push(E(k, EuPrev)); eo.push(E(k, EoPrev)); }
    var minu = Math.min.apply(null, eu), rec = eu.indexOf(minu);
    var ko = eo.indexOf(Math.min.apply(null, eo)), Eom, Eom1;
    // Eom: materials for the first pass of this level; Eom1: for a pass after falling back here
    if (ko === 3) { Eom = vadd({}, st[3], N3.A + N3.q); Eom1 = vadd({}, st[3], N3b.A + N3b.q); }
    else if (ko === 4 && R.magicPity) { Eom = vadd({}, st[3], N4.A + N4.q); Eom1 = vadd({}, st[3], N4b.A + N4b.q); }
    else if (ko === 4) Eom = Eom1 = vadd({}, st[3], 1 / p);
    else Eom = Eom1 = vadd(vscale(j === 0 ? pvVec : rows[j - 1].Eom1, (1 - pk[ko]) / pk[ko]), st[3], 1 / pk[ko]);
    var pick = picks[j]; pick = (pick === undefined || pick === null || pick === "") ? -1 : +pick;
    var pickok = pick < 0 || pos[pick];
    var used = pick >= 0 && pickok ? pick : rec;
    var pu = pk[used], cu = c[used], back = used <= 2;
    var pcase = used === 3 || (used === 4 && R.magicPity);
    var Nu = used === 3 ? N3 : N4, A4 = Nu.A, q4 = Nu.q, Nub = used === 3 ? N3b : N4b;
    var tpp = pcase ? A4 + q4 : 1 / pu;
    // the most tries on this level: Noble's rising chance can reach 100% before the guarantee
    var mostK = pu >= 1 ? 1 : !pcase ? 0 : Nu.sure ? Nu.most : n >= 1 ? n + 1 : 0;
    var flag = 0;
    if (pick >= 0) {
      if (!pickok) flag = 2;
      else if (j < eff && eu[pick] > minu * (1 + thr) + 1e-6) flag = 1;
    }
    var maxc = pu >= 1 ? m + cu : !pcase ? null : Nu.sure ? Nu.most * (m + cu) : n >= 1 ? n * (m + cu) + m + c[0] : null;
    rows.push({
      j: j, p: p, pk: pk, yang: st[0], gaya: st[1], mat: mat, m: m, mats: st[3], pos: pos,
      rec: rec, pick: pick, pickok: pickok, used: used, pu: pu, cu: cu, back: back,
      pcase: pcase, pity: n, A4: A4, q4: q4, A4b: Nub.A, q4b: Nub.q, tpp: tpp, flag: flag, maxc: maxc,
      extra: pick >= 0 && pickok ? eu[pick] - minu : 0,
      f: back && j > 0 ? (1 - pu) / pu : 0,
      f0: back && j === 0 && pv ? (1 - pu) / pu : 0,
      inr: j >= frm && j < eff ? 1 : 0, Eo: Math.min.apply(null, eo), Eom: Eom, Eom1: Eom1,
      maxk: mostK, sure: pcase && Nu.sure
    });
    // what falling back to this level costs (it starts with 1 fail counted), for the level above
    EuPrev = pcase ? E(used, EuPrev, true) : eu[used];
    EoPrev = ko === 3 || (ko === 4 && R.magicPity) ? E(ko, EoPrev, true) : rows[j].Eo;
  }
  for (j = mx - 1; j >= 0; j--) {
    var r = rows[j];
    r.W = r.inr + (j + 1 < mx ? rows[j + 1].f * rows[j + 1].W : 0);
    // the first pass starts at 0 fails counted, every later pass (after a level drop from above) at 1
    var again = r.W - r.inr;
    r.ns = r.pcase ? r.inr * r.A4 + again * r.A4b : r.W * r.tpp;
    r.nb = r.pcase ? r.inr * r.q4 + again * r.q4b : 0;
    r.N = r.pcase ? r.ns + r.nb : r.W * r.tpp;
    r.scost = r.ns * r.cu + r.nb * c[0];
    r.avg = r.N * r.m + r.scost;
  }
  var T = {
    nofail: { yang: 0, gaya: 0, mat: 0, scroll: 0 },
    avg: { yang: 0, gaya: 0, mat: 0, scroll: 0 }, best: 0, max: 0, maxOpen: false
  };
  var use = [0, 0, 0, 0, 0], need = {};
  // need[material] = { q: no fails, avg: your plan's average, best: the best plan's average, max: your plan's worst case }
  var entry = function (k) { return need[k] || (need[k] = { q: 0, avg: 0, best: 0, max: 0 }); };
  var addMat = function (list, a, b, bb, mx) {
    list.forEach(function (x) {
      var e = entry(x[0]);
      e.q += a * x[1]; e.avg += b * x[1]; e.best += (bb || 0) * x[1]; e.max += (mx || 0) * x[1];
    });
  };
  rows.forEach(function (r) {
    T.nofail.yang += r.inr * r.yang; T.nofail.gaya += r.inr * r.gaya * gp;
    T.nofail.mat += r.inr * r.mat; T.nofail.scroll += r.inr * r.cu;
    T.avg.yang += r.N * r.yang; T.avg.gaya += r.N * r.gaya * gp;
    T.avg.mat += r.N * r.mat; T.avg.scroll += r.scost;
    T.best += r.inr * r.Eo;
    if (r.inr) { if (r.maxc === null) T.maxOpen = true; else T.max += r.maxc; }
    use[r.used] += r.ns; use[0] += r.nb;
    addMat(r.mats, r.inr, r.N, 0, r.inr * r.maxk);
    if (r.inr) for (var x in r.Eom) entry(x).best += r.Eom[x];
  });
  var redo = rows.length ? rows[0].f0 * rows[0].W : 0;
  if (redo > 0) {
    T.avg.yang += redo * pv[0]; T.avg.gaya += redo * pv[1] * gp; T.avg.mat += redo * matCost(pv[3]); T.avg.scroll += redo * c[0];
    use[0] += redo; addMat(pv[3], 0, redo); rows[0].avg += redo * prevCost;
  }
  if (rows.length) { rows[0].redo = redo; rows[0].revert = !!pv && rows[0].back && rows[0].pu < 1; }
  var evo = null;
  if (evoOn) {
    var e = item.ev, em = matCost(e[3]);
    evo = { yang: e[0], gaya: e[1], mat: em, m: e[0] + e[1] * gp + em, cu: c[0], mats: e[3], p: e[2] };
    ["nofail", "avg"].forEach(function (key) {
      T[key].yang += evo.yang; T[key].gaya += evo.gaya * gp; T[key].mat += evo.mat; T[key].scroll += evo.cu;
    });
    T.best += evo.m + evo.cu; T.max += evo.m + evo.cu;
    use[0] += 1; addMat(evo.mats, 1, 1, 1, 1);
  }
  var sum = function (o) { return o.yang + o.gaya + o.mat + o.scroll; };
  T.nofail.total = sum(T.nofail); T.avg.total = sum(T.avg);
  if (T.maxOpen) T.max = null;
  if (item.noScroll) use = [0, 0, 0, 0, 0];
  return { prevCost: prevCost, rows: rows, evo: evo, totals: T, use: use, need: need, c: c, frm: frm, eff: eff, evoOn: evoOn, mx: mx };
}

// How much Yang the items the user already has take off each total. have: { material name: amount }.
// Every total only counts an item up to the amount that total uses.
export function haveCover(need, mats, prices, have) {
  var s = { nofail: 0, avg: 0, best: 0, max: 0 };
  for (var k in need) {
    var n = mats[k], h = +(have && have[n]) || 0, p = +prices[n] || 0, e = need[k];
    if (h <= 0 || !p) continue;
    s.nofail += Math.min(h, e.q) * p; s.avg += Math.min(h, e.avg) * p;
    s.best += Math.min(h, e.best) * p; s.max += Math.min(h, e.max) * p;
  }
  return s;
}

// The item and the items it evolves into, in order: [item, its evolution, that one's evolution, ...].
// Only evolutions with a known cost (ev) and an item in the list are followed.
export function evoChain(item, byName) {
  var chain = [item], seen = {};
  seen[item.n] = 1;
  for (var cur = item; cur.ev && cur.evo && byName[cur.evo] && !seen[cur.evo]; cur = byName[cur.evo]) {
    seen[cur.evo] = 1; chain.push(byName[cur.evo]);
  }
  return chain;
}

// Upgrade from +sel.frm on chain[0] to +sel.to on chain[sel.evo] (sel.evo = how many evolutions).
// Every item before the last is taken to its maximum level and evolved. planFor(item) gives { picks, pity }.
// Returns { segs: [{ item, r }], totals, use, need, c, frm, to, hops, noRange }.
export function computeChain(chain, mats, cfg, sel, planFor) {
  var hops = Math.max(0, Math.min(sel.evo === true ? 1 : (sel.evo | 0), chain.length - 1));
  var segs = [];
  for (var i = 0; i <= hops; i++) {
    var it = chain[i], last = i === hops;
    var s = { frm: i ? 0 : sel.frm, to: last ? sel.to : it.mx, evo: !last };
    segs.push({ item: it, r: compute(it, mats, cfg, s, planFor(it)) });
  }
  var T = {
    nofail: { yang: 0, gaya: 0, mat: 0, scroll: 0, total: 0 },
    avg: { yang: 0, gaya: 0, mat: 0, scroll: 0, total: 0 }, best: 0, max: 0
  };
  var use = [0, 0, 0, 0, 0], need = {};
  segs.forEach(function (g) {
    var t = g.r.totals;
    ["nofail", "avg"].forEach(function (key) { for (var f in T[key]) T[key][f] += t[key][f]; });
    T.best += t.best;
    T.max = T.max === null || t.max === null ? null : T.max + t.max;
    for (var k = 0; k < 5; k++) use[k] += g.r.use[k];
    for (var x in g.r.need) {
      var e = need[x] || (need[x] = { q: 0, avg: 0, best: 0, max: 0 }), o = g.r.need[x];
      e.q += o.q; e.avg += o.avg; e.best += o.best; e.max += o.max;
    }
  });
  var first = segs[0].r, end = segs[hops].r;
  return {
    segs: segs, totals: T, use: use, need: need, c: first.c, frm: first.frm, to: end.eff, hops: hops,
    noRange: hops === 0 && end.eff <= first.frm
  };
}
