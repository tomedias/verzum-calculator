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

// item: {lv,mx,steps:[[yang,gaya,p,[[matIndex,qty]]]],ev}
// sel: {frm,to,evo}  plan: {picks:{level:scroll}, pity:{level:n}}
// cfg.bonus: extra chance added to every step (see bonusOf); tools (noScroll) do not get it.
export function compute(item, mats, cfg, sel, plan) {
  var R = cfg.rules, c = item.noScroll ? [0, 0, 0, 0, 0] : scrollCosts(cfg).c, gp = +cfg.gaya || 0;
  var bonus = item.noScroll ? 0 : Math.max(0, +cfg.bonus || 0);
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
    var q4 = n >= 1 ? Math.pow(1 - p, n) : 0;
    var A4 = n >= 1 ? (1 - q4) / p : 1 / p;
    var E = function (kk, prev) {
      if (!pos[kk]) return Infinity;
      if (kk === 3 || (kk === 4 && R.magicPity)) return A4 * (m + c[kk]) + q4 * (m + c[0]);
      if (kk === 4) return (m + c[4]) / p;
      if (j === 0) return (m + c[kk] + (1 - pk[kk]) * prevCost) / pk[kk];
      return (m + c[kk] + (1 - pk[kk]) * prev) / pk[kk];
    };
    var eu = [], eo = [];
    for (k = 0; k < 5; k++) { eu.push(E(k, EuPrev)); eo.push(E(k, EoPrev)); }
    var minu = Math.min.apply(null, eu), rec = eu.indexOf(minu);
    var ko = eo.indexOf(Math.min.apply(null, eo)), Eom;
    if (ko === 3 || (ko === 4 && R.magicPity)) Eom = vadd({}, st[3], A4 + q4);
    else if (ko === 4) Eom = vadd({}, st[3], 1 / p);
    else Eom = vadd(vscale(j === 0 ? pvVec : rows[j - 1].Eom, (1 - pk[ko]) / pk[ko]), st[3], 1 / pk[ko]);
    var pick = picks[j]; pick = (pick === undefined || pick === null || pick === "") ? -1 : +pick;
    var pickok = pick < 0 || pos[pick];
    var used = pick >= 0 && pickok ? pick : rec;
    var pu = pk[used], cu = c[used], back = used <= 2;
    var pcase = used === 3 || (used === 4 && R.magicPity);
    var tpp = pcase ? A4 + q4 : 1 / pu;
    var flag = 0;
    if (pick >= 0) {
      if (!pickok) flag = 2;
      else if (j < eff && eu[pick] > minu * (1 + thr) + 1e-6) flag = 1;
    }
    var maxc = pu >= 1 ? m + cu : (n >= 1 && pcase ? n * (m + cu) + m + c[0] : null);
    rows.push({
      j: j, p: p, pk: pk, yang: st[0], gaya: st[1], mat: mat, m: m, mats: st[3], pos: pos,
      rec: rec, pick: pick, pickok: pickok, used: used, pu: pu, cu: cu, back: back,
      pcase: pcase, pity: n, A4: A4, q4: q4, tpp: tpp, flag: flag, maxc: maxc,
      extra: pick >= 0 && pickok ? eu[pick] - minu : 0,
      f: back && j > 0 ? (1 - pu) / pu : 0,
      f0: back && j === 0 && pv ? (1 - pu) / pu : 0,
      inr: j >= frm && j < eff ? 1 : 0, Eo: Math.min.apply(null, eo), Eom: Eom,
      maxk: pu >= 1 ? 1 : (n >= 1 && pcase ? n + 1 : 0)
    });
    EuPrev = eu[used]; EoPrev = rows[j].Eo;
  }
  for (j = mx - 1; j >= 0; j--) {
    var r = rows[j];
    r.W = r.inr + (j + 1 < mx ? rows[j + 1].f * rows[j + 1].W : 0);
    r.N = r.W * r.tpp;
    r.ns = r.pcase ? r.W * r.A4 : r.N;
    r.nb = r.pcase ? r.W * r.q4 : 0;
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
