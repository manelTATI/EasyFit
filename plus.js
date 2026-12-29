/*
 * EasyFit Plus: how rested each muscle is, "How do you feel today?", new bests, the week in review and the programs.
 * Only calculations, no page. plan.js still decides what is safe: nothing here can add weight, sets or an exercise that plan.js left out.
 * It runs in the browser (window.EasyPlus) and in the tests (Node).
 */
globalThis.EasyPlus = (function () {
  'use strict';
  var P = globalThis.EasyPlan;
  // The muscles of the 3D body: name, and the hours a hard session needs (an estimate, big muscles take longer).
  var MUSCLES = {
    chest: ['Chest', 60], shoulders: ['Shoulders', 48], biceps: ['Biceps', 48], triceps: ['Triceps', 48], abs: ['Abs', 36], upperback: ['Upper back', 60], lats: ['Lats', 60],
    lowerback: ['Lower back', 72], glutes: ['Glutes', 72], quads: ['Quads', 72], hamstrings: ['Back of thighs', 72], calves: ['Calves', 48]
  };
  // How much of each set goes to each muscle: 1 is the main muscle, less is a helper.
  var WORK = {
    'chest-press': { chest: 1, triceps: 0.5, shoulders: 0.5 }, 'chest-fly': { chest: 1, shoulders: 0.3 }, 'wall-push-up': { chest: 0.6, triceps: 0.3, shoulders: 0.3 }, 'incline-push-up': { chest: 1, triceps: 0.5, shoulders: 0.4, abs: 0.2 },
    'knee-push-up': { chest: 1, triceps: 0.5, shoulders: 0.4, abs: 0.2 }, 'db-floor-press': { chest: 1, triceps: 0.6, shoulders: 0.4 },
    'lat-pulldown': { lats: 1, biceps: 0.5, upperback: 0.5 }, 'seated-row': { upperback: 1, lats: 0.6, biceps: 0.5 }, 'supported-row': { upperback: 1, lats: 0.6, biceps: 0.5 }, 'band-row': { upperback: 0.8, lats: 0.4, biceps: 0.4 }, 'db-row': { upperback: 1, lats: 0.7, biceps: 0.5 },
    'shoulder-press': { shoulders: 1, triceps: 0.5 }, 'rear-fly': { shoulders: 0.8, upperback: 0.6 }, 'band-rotation': { shoulders: 0.5 }, 'band-pull-apart': { shoulders: 0.6, upperback: 0.6 }, 'db-side-raise': { shoulders: 1 },
    'biceps-curl': { biceps: 1 }, 'db-curl': { biceps: 1 }, 'triceps-pushdown': { triceps: 1 },
    'leg-press': { quads: 1, glutes: 0.7, hamstrings: 0.3 }, 'leg-extension': { quads: 1 }, 'leg-curl': { hamstrings: 1, calves: 0.2 }, 'hip-abduction': { glutes: 0.8 }, 'glute-bridge': { glutes: 1, hamstrings: 0.4 }, clamshell: { glutes: 0.5 },
    'seated-calf': { calves: 1 }, 'calf-raise': { calves: 1 }, 'chair-squat': { quads: 0.8, glutes: 0.6 }, 'step-up': { quads: 1, glutes: 0.7, calves: 0.3 }, 'wall-sit': { quads: 1, glutes: 0.3 }, 'side-leg-lift': { glutes: 0.5 }, 'standing-leg-lift': { glutes: 0.5 },
    'db-goblet-squat': { quads: 1, glutes: 0.8, abs: 0.2 }, 'pallof-press': { abs: 1 }, 'dead-bug': { abs: 1 }, 'bird-dog': { lowerback: 0.8, abs: 0.5, glutes: 0.3 }, plank: { abs: 1, shoulders: 0.2 },
    // Cardio: for each 10 minutes.
    bike: { quads: 0.8, glutes: 0.3 }, walk: { calves: 0.3 }, elliptical: { quads: 0.5, glutes: 0.4 }, march: { quads: 0.4 }, 'jumping-jacks': { calves: 0.8, quads: 0.5 }, run: { calves: 1, quads: 0.8, hamstrings: 0.6 }, 'incline-walk': { glutes: 0.8, calves: 0.8 },
    rowing: { upperback: 0.8, lats: 0.5, quads: 0.6, lowerback: 0.5 }, stairs: { quads: 1, glutes: 0.8, calves: 0.4 }
  };
  var FULL = 9; // this many sets for one muscle in a workout is a hard session

  function dose(entry) {
    var out = {};
    if (entry.kind === 'stretch') return out;
    (entry.items || []).forEach(function (i) {
      var w = WORK[i.id], n = i.mins ? i.mins / 10 : i.done || 0; if (!w || !n) return;
      Object.keys(w).forEach(function (m) { out[m] = (out[m] || 0) + w[m] * n; });
    });
    return out;
  }
  /** How tired each muscle is now, from 0 (rested) to 1. An entry has only a day, so a past day counts from 6 in the evening. */
  function tired(log, now) {
    now = now || new Date(); var out = {}, k, today = P.day(now), from = P.plus(today, -6);
    for (k in MUSCLES) out[k] = 0;
    (log || []).forEach(function (e) {
      if (e.date < from || e.date > today) return;
      var d = dose(e), hours = e.date === today ? 0 : Math.max(0, (now - P.dateOf(e.date, '18:00')) / 36e5), more = e.feel === 'hard' ? 1.2 : e.feel === 'easy' ? 0.85 : 1;
      Object.keys(d).forEach(function (m) { var start = Math.min(1, d[m] / FULL * more), need = MUSCLES[m][1] * (0.4 + 0.6 * start), left = start * Math.max(0, 1 - hours / need); out[m] = Math.min(1, out[m] + left); });
    });
    for (k in out) out[k] = Math.round(out[k] * 100) / 100;
    return out;
  }
  function word(k) { return k < 0.15 ? 'Rested' : k < 0.5 ? 'Recovering' : 'Tired'; }
  /** Hours until this muscle is rested again, for the text on the page. */
  function wait(m, k) { return k < 0.15 ? 0 : Math.ceil(MUSCLES[m][1] * (0.4 + 0.6 * k) * (1 - 0.15 / k)); }
  /** The exercises for a muscle, the main ones first. */
  function forMuscle(m) { return P.EX.filter(function (e) { return e.kind !== 'cardio' && WORK[e.id] && WORK[e.id][m] >= 0.5; }).sort(function (a, b) { return WORK[b.id][m] - WORK[a.id][m]; }).map(function (e) { return e.id; }); }

  // ---- "How do you feel today?" It can only make a workout lighter. ----
  /** feel: { e: 'great' | 'ok' | 'tired', sore: ['quads'] }. Returns { items, notes }. */
  function lighter(items, feel) {
    var sore = feel && feel.sore || [], low = feel && feel.e === 'tired', notes = [], out = [], cut = 0;
    if (!sore.length && !low) return { items: items, notes: notes };
    var main = function (i) { var w = WORK[i.id] || {}; return sore.filter(function (m) { return (w[m] || 0) >= 0.7; })[0]; };
    var free = items.filter(function (i) { return !main(i); }).length;
    items.forEach(function (i) {
      var m = main(i), n = Object.assign({}, i);
      if (P.BY[i.id].kind === 'cardio' || P.BY[i.id].kind === 'stretch') { out.push(n); return; }
      if (m && free >= 3) { cut++; return; } // enough left without the sore muscles
      if ((low || m) && n.sets > 1) n.sets--;
      if (low) n.rest = Math.min(300, (n.rest || 0) + 30);
      out.push(n);
    });
    if (low) notes.push('One set less and 30 seconds more rest for each exercise');
    if (cut) notes.push(cut + (cut === 1 ? ' exercise' : ' exercises') + ' for sore muscles left out');
    else if (sore.length && !low) notes.push('One set less for your sore muscles');
    return { items: out, notes: notes };
  }

  // ---- New bests ----
  function best(id, log) {
    var b = { kg: 0, reps: 0, mins: 0, n: 0 };
    (log || []).forEach(function (l) {
      l.items.forEach(function (i) {
        if (i.id !== id || !(i.done || i.mins)) return; b.n++; b.kg = Math.max(b.kg, i.kg || 0); b.mins = Math.max(b.mins, i.mins || 0);
        P.working(i.list).forEach(function (r) { b.kg = Math.max(b.kg, r.kg || 0); b.reps = Math.max(b.reps, r.reps || 0); });
      });
    });
    return b;
  }
  /** What this workout did better than all before. The first time of an exercise is not a record. entry has items like the log. */
  function records(entry, log) {
    var out = [];
    (entry.items || []).forEach(function (i) {
      var e = P.BY[i.id], was = best(i.id, log), now = best(i.id, [entry]); if (!e || !was.n || e.kind === 'stretch') return;
      if (e.kg) { if (now.kg > was.kg && was.kg) out.push({ id: i.id, k: 'kg', now: now.kg, was: was.kg }); }
      else if (e.mins) { if (now.mins > was.mins && was.mins) out.push({ id: i.id, k: 'mins', now: now.mins, was: was.mins }); }
      else if (now.reps > was.reps && was.reps) out.push({ id: i.id, k: e.secs ? 'secs' : 'reps', now: now.reps, was: was.reps });
    });
    return out;
  }
  function recordText(r) { return r.now + { kg: ' kg', mins: ' min', secs: ' s', reps: ' reps' }[r.k]; }

  // ---- The week in review ----
  function sum(log, from, to) {
    var s = { n: 0, secs: 0, kg: 0, sets: 0, muscles: {}, days: {} };
    (log || []).forEach(function (l) {
      if (l.date < from || l.date > to) return; s.n++; s.days[l.date] = 1; s.secs += l.secs || 0; var d = dose(l);
      l.items.forEach(function (i) { s.kg += P.volume(i.id, i.list); if (!i.mins && !l.kind) s.sets += i.done || 0; });
      Object.keys(d).forEach(function (m) { s.muscles[m] = (s.muscles[m] || 0) + d[m]; });
    });
    s.top = Object.keys(s.muscles).sort(function (a, b) { return s.muscles[b] - s.muscles[a]; }).slice(0, 3); s.dayCount = Object.keys(s.days).length;
    return s;
  }
  /** back: 0 is this week, 1 the week before. Weeks start on Monday. */
  function week(log, today, back) {
    var mon = P.plus(today, -P.weekday(today) - 7 * (back || 0)), end = P.plus(mon, 6), before = (log || []).filter(function (l) { return l.date < mon; }), recs = [], seen = before.slice();
    (log || []).forEach(function (l) { if (l.date < mon || l.date > end) return; recs = recs.concat(records(l, seen)); seen.push(l); });
    var byId = {}; recs.forEach(function (r) { byId[r.id] = r; });
    return { from: mon, to: end, now: sum(log, mon, end), was: sum(log, P.plus(mon, -7), P.plus(mon, -1)), records: Object.keys(byId).map(function (k) { return byId[k]; }) };
  }

  // ---- Programs: some weeks with a clear plan. They only fill the schedule; every workout is still made by plan.js. ----
  var F = function (n) { return { k: 'easy', n: n }; }, C = function (act, mins) { return { k: 'cardio', act: act, mins: mins }; }, S = function (n) { return { k: 'stretch', n: n }; };
  var PROGRAMS = [
    { id: 'start', name: 'First month', weeks: 4, sub: 'Learn the machines, slowly and safely', pic: 'leg-press', at: 'gym', week: [F('Full body A'), 0, F('Full body B'), 0, F('Full body A'), 0, 0] },
    { id: 'muscle', name: 'Build muscle', weeks: 8, sub: 'Upper and lower body, twice a week each', pic: 'chest-press', at: 'gym', week: [F('Upper body A'), F('Lower body A'), 0, F('Upper body B'), F('Lower body B'), 0, 0] },
    { id: 'lean', name: 'Lose fat, keep muscle', weeks: 6, sub: 'Three workouts and two easy walks', pic: 'incline-walk', at: 'gym', week: [F('Full body A'), C('walk', 20), F('Full body B'), C('incline-walk', 20), F('Full body A'), 0, 0] },
    { id: 'home', name: 'Fit at home', weeks: 6, sub: 'No gym. Your body, and what you have', pic: 'knee-push-up', at: 'home', week: [F('Home A'), 0, F('Home B'), 0, F('Home A'), C('march', 10), 0] },
    { id: 'move', name: 'Move and stretch', weeks: 4, sub: 'Gentle: easy walks and stretching', pic: 'cat-cow', at: '', week: [S('Full body stretch'), 0, C('walk', 15), 0, S('Full body stretch'), 0, C('walk', 15)] }
  ];
  function program(id) { return PROGRAMS.filter(function (p) { return p.id === id; })[0]; }
  /**
   * The schedule with this program in every week, from today. c is the check-up: people with limits keep a rest day after each
   * session (P.clashes), so days are taken out until that is true. Cardio that is not safe becomes stretching. Returns { sch, left }.
   */
  function join(p, sch, c, h, st, today) {
    var n = JSON.parse(JSON.stringify(sch)), left = 0, list = p.week.map(function (x) {
      if (!x) return [];
      var s = Object.assign({ t: sch.time, at: p.at }, x);
      if (s.k === 'cardio' && P.blocked(s.act, c, st.hurt)) s = { k: 'stretch', n: 'Full body stretch', t: s.t, at: '' };
      if (s.k === 'cardio') { s.at = ''; s.mins = Math.min(s.mins, P.cardioMins(h, c).slice(-1)[0]); }
      return [s];
    });
    n.rev = (n.rev || 1) + 1; n.week = list; n.over = {}; n.since = today;
    if (c.limited) for (var d = 0; d < 7; d++) if (n.week[d].length && n.week[(d + 6) % 7].length) { n.week[d] = []; left++; }
    return { sch: n, left: left };
  }
  /** Where they are: { p, week, weeks, done, all, over }. on: { id, from }. done counts days with a workout since the start. */
  function where(on, sch, log, today) {
    var p = on && program(on.id); if (!p) return null;
    var days = Math.round((P.dateOf(today) - P.dateOf(on.from)) / 864e5), per = sch.week.reduce(function (n, l) { return n + l.length; }, 0), seen = {}, end = P.plus(on.from, p.weeks * 7 - 1);
    (log || []).forEach(function (l) { if (l.date >= on.from && l.date <= end) seen[l.date] = 1; });
    var all = Math.max(1, per * p.weeks), done = Math.min(all, Object.keys(seen).length);
    return { p: p, week: Math.min(p.weeks, Math.floor(days / 7) + 1), weeks: p.weeks, done: done, all: all, over: days >= p.weeks * 7, end: end };
  }

  // ---- What the voice says ----
  function voice(k, x) {
    if (k === 'ready') return x.name + '. ' + (x.mins ? x.mins + ' minutes.' : 'Set ' + x.set + ' of ' + x.of + '. ' + (x.secs ? 'Hold ' + x.secs + ' seconds.' : x.reps + ' reps' + (x.kg ? ', ' + x.kg + ' kilos' : '') + '.'));
    if (k === 'rest') return x.last ? 'Well done. Next, ' + x.next + '.' : 'Well done. Rest ' + x.secs + ' seconds.';
    if (k === 'go') return 'Go.';
    if (k === 'soon') return 'Ten seconds.';
    if (k === 'half') return 'Half way.';
    if (k === 'over') return 'Last one done.';
    if (k === 'end') return 'Workout finished. Well done.';
    return '';
  }
  return { MUSCLES: MUSCLES, WORK: WORK, PROGRAMS: PROGRAMS, dose: dose, tired: tired, word: word, wait: wait, forMuscle: forMuscle, lighter: lighter, best: best, records: records, recordText: recordText, week: week, program: program, join: join, where: where, voice: voice };
})();
