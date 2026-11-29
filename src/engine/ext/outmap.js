/* ===== The Nafes map: an easier way to read the learning outcomes and indicators =====
 * Each learning outcome is a tile, coloured by the students' mastery; each indicator is a dot inside it
 * (green mastered, yellow close, red below 50%, blue ticked but not measured, grey not covered yet).
 * Tapping a tile opens it: the full outcome and indicators, who mastered each one and who has not, and the actions.
 * Above the map: the class's readiness for Nafes by level, with one button to send every student her own activity,
 * to her private page, in the indicators she has not mastered yet. */
const NLEVEL = [["مرتفع", "High", 80], ["متوسط", "Medium", 65], ["منخفض", "Low", 50], ["منخفض جدًا", "Very low", 0]];
const levelOf = (p) => NLEVEL.findIndex((l) => p >= l[2]);
/** Everything measured for one teacher: tests (newest first), her manual links, the skills she can be matched with. */
function measureFor({ subj, target, tests, links, skills }) {
  const rows0 = (NOUT || []).filter((o) => o.grade === target && o.subject === subj);
  const match = makeMatcher(rows0, subj, skills);
  const bySt = {};
  tests.slice().reverse().forEach((t) => Object.keys(t.results || {}).forEach((sid) => { const x = studentStats(t, sid); if (x) x.skills.forEach((o) => ((bySt[o.id] = bySt[o.id] || {})[sid] = o.pct)); }));
  const line = masteryLine(), meas = [];
  rows0.forEach((o) => o.indicators.forEach((t, i) => {
    const k = indKey(o, i), ids = ((links || {})[k] || match(t, fieldOf(o.domain)).map((x) => x.id)).filter((id) => bySt[id]);
    if (!ids.length) return;
    const acc = {}; ids.forEach((id) => Object.entries(bySt[id]).forEach(([sid, p]) => (acc[sid] = acc[sid] || []).push(p)));
    const per = Object.fromEntries(Object.entries(acc).map(([sid, a]) => [sid, a.reduce((x, y) => x + y, 0) / a.length]));
    const vals = Object.values(per), mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    meas.push({ o, i, k, t, ids, per, mean, below: Object.keys(per).filter((sid) => per[sid] < line), n: vals.length });
  }));
  const students = {};
  meas.forEach((m) => Object.entries(m.per).forEach(([sid, p]) => (students[sid] = students[sid] || []).push({ m, p })));
  const people = Object.entries(students).map(([sid, a]) => ({ sid, mean: a.reduce((x, y) => x + y.p, 0) / a.length, weak: a.filter((x) => x.p < line).sort((x, y) => x.p - y.p) }));
  return { rows0, meas, byKey: Object.fromEntries(meas.map((m) => [m.k, m])), people, line };
}
const shortText = (s, n = 9) => { const w = String(s).replace(/[.،]+$/, "").split(/\s+/); return w.slice(0, n).join(" ") + (w.length > n ? "…" : ""); };
const dotCls = (m, ticked, line) => (m ? (m.mean >= line ? "ok" : m.mean >= 50 ? "mid" : "low") : ticked ? "tick" : "none");

/* ---------- the expected Nafes report, in the same shape as the official card, from the students' results now ---------- */
/** The official card's sub-domain name for an outcome of the document. */
function cardDomain(subj, o) {
  const t = (o.domain || "") + " " + (o.subdomain || "");
  if (subj === "science") return { life: "علوم الحياة", earth: "علم الأرض والفلك", phys: "العلوم الفيزيائية والكيميائية" }[fieldOf(o.domain)] || o.domain;
  if (subj === "math") return /الأعداد|العمليات/.test(t) ? "الأعداد والعمليات عليها" : /الجبر/.test(t) ? "الجبر" : /الهندسة|القياس/.test(t) ? "الهندسة والقياس" : /الإحصاء|البيانات|الاحتمال/.test(t) ? "البيانات والاحتمالات" : o.domain;
  return /المفردات|الدلالات|الألفاظ/.test(t) ? "دلالات الألفاظ" : "استيعاب المقروء";
}
const PASS = 65; // passing the minimum mastery = the "high" and "medium" levels together, as on the official card
function expectedCard(M, c) {
  if (!M.meas.length) return "";
  const subj = c.subj, n = M.people.length, pctOf = (x) => Math.round((x / (n || 1)) * 1000) / 10;
  const dist = [0, 0, 0, 0]; M.people.forEach((p) => dist[levelOf(p.mean)]++);
  const pass = M.people.filter((p) => p.mean >= PASS).length, mean = M.people.reduce((a, p) => a + p.mean, 0) / (n || 1);
  // per card sub-domain: each student's mean over its measured indicators
  const doms = {};
  M.meas.forEach((m) => { const d = cardDomain(subj, m.o); (doms[d] = doms[d] || []).push(m); });
  const domRows = Object.entries(doms).map(([name, ms]) => {
    const per = {}; ms.forEach((m) => Object.entries(m.per).forEach(([sid, p]) => (per[sid] = per[sid] || []).push(p)));
    const v = Object.entries(per).map(([sid, a]) => ({ sid, p: a.reduce((x, y) => x + y, 0) / a.length }));
    return { name, n: ms.length, pass: Math.round((v.filter((x) => x.p >= PASS).length / v.length) * 1000) / 10, mean: v.reduce((a, x) => a + x.p, 0) / v.length, below: v.filter((x) => x.p < PASS).sort((a, b) => a.p - b.p) };
  });
  // the school's official result, when the card was entered
  const nf = S.nat && latest(S.nat.rows, "nafes"), off = nf && (nf.data.subjects || {})[subj];
  const offDom = {}; ((off && off.domains) || []).forEach((d) => d.name && nv(d.v) != null && (offDom[d.name] = nv(d.v)));
  const offPass = off && off.pass ? (() => { const ys = Object.keys(off.pass).filter((y) => nv(off.pass[y]) != null).sort(); return ys.length ? nv(off.pass[ys[ys.length - 1]]) : null; })() : null;
  natLoad();
  const cardDoms = (NAFES_SUBJ[subj] || { d: [] }).d, all = [...cardDoms.filter((d) => doms[d]), ...domRows.map((r) => r.name).filter((d) => !cardDoms.includes(d))];
  return `<section class="nexp"><div class="hd"><h3>${T("تقرير نافس المتوقع", "Expected Nafes report")} · ${T(NAFES_SUBJ[subj] ? NAFES_SUBJ[subj].t[0] : NOUT_SUBJ[subj][0], NAFES_SUBJ[subj] ? NAFES_SUBJ[subj].t[1] : NOUT_SUBJ[subj][1])} · ${NOUT_GRADE[c.target][0]}</h3><span class="chip tm">${T("تقدير من نتائج طالباتك الآن", "An estimate from your students' results now")}</span></div>
    <p class="muted small">${T(`بنفس شكل تقرير نافس الرسمي، محسوبًا من إتقان ${n} طالبة في ${M.meas.length} مؤشرًا مقيسًا. «اجتزن الحد الأدنى» = المستويان مرتفع ومتوسط معًا (${PASS}% فأكثر)، كما في التقرير الرسمي.`, `Shaped like the official Nafes report, from ${n} students' mastery in ${M.meas.length} measured indicators. "Passed the minimum" = the high and medium levels together (${PASS}%+), as on the official report.`)}</p>
    <div class="grid4"><div class="tile"><b>${n}</b><span>${T("طالبة لها نتيجة", "students with a result")}</span></div><div class="tile"><b>${fmt(Math.round(mean * 10) / 10)}</b><span>${T("متوسط درجة الطالبات (من 100)", "students' mean score (of 100)")}</span></div><div class="tile"><b>${pctOf(pass)}%</b><span>${T("نسبة من اجتزن الحد الأدنى للإتقان", "share who passed the minimum mastery")}${offPass != null ? `<br><small>${T("نتيجة المدرسة الرسمية", "school's official result")}: ${fmt(offPass)}%</small>` : ""}</span></div><div class="tile"><b class="lowc">${n - pass}</b><span>${T("طالبة دون الحد الأدنى (خطر التعثر)", "students below the minimum (at risk)")}</span></div></div>
    <h4>${T("توزيع الطالبات على مستويات الأداء", "Students by performance level")}</h4>${distBar(dist.map(pctOf))}
    <h4>${T("نسبة من اجتزن الحد الأدنى للإتقان في المجالات الفرعية", "Share who passed the minimum, by sub-domain")}</h4>
    <div class="nexpd">${all.map((name) => { const r = domRows.find((x) => x.name === name); return `<div class="nexprow"><span class="nexpn">${esc(name)} <small class="muted">· ${r.n} ${T("مؤشر", "ind.")}</small></span>
      <span class="nexpb"><span class="nbar"><i class="${band(r.pass)}" style="width:${Math.max(2, r.pass)}%"></i></span><b>${fmt(r.pass)}%</b><small class="muted">${T("متوقع", "expected")}</small></span>
      ${offDom[name] != null ? `<span class="nexpb off"><span class="nbar"><i style="width:${Math.max(2, offDom[name])}%"></i></span><b>${fmt(offDom[name])}%</b><small class="muted">${T("الرسمي", "official")}</small></span>` : `<span></span>`}
      ${r.below.length ? `<details class="nbelow"><summary>${T(`دون الحد الأدنى في هذا المجال: ${r.below.length}`, `Below the minimum here: ${r.below.length}`)}</summary><ul class="plain">${r.below.map((v) => { const s1 = stu(v.sid); return s1 ? `<li>${nm(s1)} <small class="muted">${esc(s1.cls)} · ${fmt(Math.round(v.p))}%</small></li>` : ""; }).join("")}</ul></details>` : `<span class="chip ok">${T("اجتزنه كلهن", "All passed")}</span>`}</div>`; }).join("")}
      ${cardDoms.filter((d) => !doms[d]).map((d) => `<div class="nexprow none"><span class="nexpn">${esc(d)}</span><span class="muted small">${T("لم تُقَس مؤشراته بعد", "not measured yet")}</span>${offDom[d] != null ? `<span class="nexpb off"><span class="nbar"><i style="width:${Math.max(2, offDom[d])}%"></i></span><b>${fmt(offDom[d])}%</b><small class="muted">${T("الرسمي", "official")}</small></span>` : "<span></span>"}<span></span></div>`).join("")}</div>
    ${n - pass ? `<div class="row wrap"><button class="btn" data-act="noutBulk">${T(`إرسال نشاط فردي لكل طالبة حسب ما لم تتقنه`, `Send each student her own activity for what she has not mastered`)}</button></div>` : ""}</section>`;
}

/* ---------- readiness summary (teacher) ---------- */
function readiness(M, c) {
  if (!M.meas.length) return "";
  const worst = M.meas.slice().sort((a, b) => a.mean - b.mean).slice(0, 3);
  return `<div class="nready"><b>${T("أضعف المؤشرات الآن", "Weakest indicators now")}:</b> ${worst.map((m) => `<button class="lnk" data-act="noutOpen" data-id="${esc(m.o.id || m.o.code)}"><bdi dir="ltr">${esc(m.o.code)}</bdi> ${esc(shortText(m.t, 6))} (${fmt(Math.round(m.mean))}%)</button>`).join(" · ")}</div>`;
}

/* ---------- the map ---------- */
function nafesMap(M, c, cov, mine) {
  const groups = {};
  M.rows0.forEach((o) => { (groups[o.domain] = groups[o.domain] || {}); (groups[o.domain][o.subdomain || ""] = groups[o.domain][o.subdomain || ""] || []).push(o); });
  const tile = (o) => {
    const ms = o.indicators.map((_, i) => M.byKey[indKey(o, i)]).filter(Boolean), mean = ms.length ? ms.reduce((a, m) => a + m.mean, 0) / ms.length : null;
    const below = new Set(ms.flatMap((m) => m.below)).size, ticked = o.indicators.filter((_, i) => cov[indKey(o, i)]).length;
    const cls = mean == null ? (ticked ? "tick" : "none") : mean >= M.line ? "ok" : mean >= 50 ? "mid" : "low";
    return `<button class="ntile ${cls}" data-act="noutOpen" data-id="${esc(o.id || o.code)}" title="${esc(o.outcome)}">
      <span class="ntop"><bdi dir="ltr">${esc(o.code)}</bdi>${mean != null ? `<b>${fmt(Math.round(mean))}%</b>` : ticked ? `<small>${T("أُخذ", "covered")}</small>` : ""}</span>
      <span class="ntxt">${esc(shortText(o.outcome))}</span>
      <span class="ndots">${o.indicators.map((t, i) => `<i class="${dotCls(M.byKey[indKey(o, i)], cov[indKey(o, i)], M.line)}" title="${esc(t)}"></i>`).join("")}</span>
      ${mine && below ? `<span class="nlow">${T(`لم يتقن ${below}`, `${below} not yet`)}</span>` : ""}</button>`;
  };
  return `<div class="nmap">${Object.entries(groups).map(([d, subs]) => `<section class="ndomain"><h3>${esc(d)}</h3>${Object.entries(subs).map(([sd, list]) => `${sd ? `<h4>${esc(sd)}</h4>` : ""}<div class="ntiles">${list.map(tile).join("")}</div>`).join("")}</section>`).join("")}
    <div class="legend"><span><i class="ndot ok"></i>${T("متقن", "Mastered")}</span><span><i class="ndot mid"></i>${T("قريب من الإتقان", "Close")}</span><span><i class="ndot low"></i>${T("أقل من 50%", "Under 50%")}</span><span><i class="ndot tick"></i>${T("أُخذ ولم يُقَس بعد", "Covered, not measured yet")}</span><span><i class="ndot none"></i>${T("لم يُؤخذ بعد", "Not covered yet")}</span></div></div>`;
}

/* ---------- one outcome, opened ---------- */
A.noutOpen = (el) => {
  const o = (NOUT || []).find((x) => (x.id || x.code) === el.dataset.id); if (!o) return;
  const c = noutCtx(), mine = o.subject === c.subj, M = mine ? noutMeasure() : null, cov = S.settings.nafesCov || {}, line = masteryLine();
  const who = (sids, of) => `<ul class="plain">${sids.map((sid) => { const s1 = stu(sid); return s1 ? `<li>${nm(s1)} <small class="muted">${esc(s1.cls)} · ${fmt(Math.round(of[sid]))}%</small></li>` : ""; }).join("")}</ul>`;
  modal(`<h3><bdi dir="ltr">${esc(o.code)}</bdi> · ${esc(o.domain)}${o.subdomain ? " · " + esc(o.subdomain) : ""}</h3>
    <p class="nouttext">${esc(o.outcome)}</p>
    <ol class="ninds open">${o.indicators.map((t, i) => {
      const k = indKey(o, i), m = M && M.byKey[k], above = m ? Object.keys(m.per).filter((sid) => m.per[sid] >= line).sort((a, b) => m.per[b] - m.per[a]) : [], below = m ? m.below.slice().sort((a, b) => m.per[a] - m.per[b]) : [];
      return `<li class="nind"><span class="ndot ${dotCls(m, cov[k], line)}"></span><div><p>${esc(t)}</p>
        ${m ? `<p><span class="chip ${m.mean >= line ? "ok" : m.mean >= 50 ? "tm" : "bad"}">${T("إتقان المؤشر", "Indicator mastery")} ${fmt(Math.round(m.mean))}%</span> <small class="muted">${T("في مهارات", "in skills")}: ${m.ids.map((id) => esc((sk(id) || {}).name || "")).join("، ")}</small></p>
          <div class="nlists"><div><h5 class="lowc">${T("لم يتقنّه", "Not mastered yet")} (${below.length})</h5>${below.length ? who(below, m.per) + `<button class="btn sm" data-act="noutTask" data-k="${esc(k)}">${T("مهمة أدائية لهن", "Performance task for them")}</button>` : `<p class="muted small">${T("لا أحد.", "None.")}</p>`}</div><div><h5 class="okc">${T("أتقنّه", "Mastered")} (${above.length})</h5>${above.length ? who(above, m.per) : `<p class="muted small">${T("لا أحد بعد.", "None yet.")}</p>`}</div></div>`
          : mine ? `<p class="muted small">${cov[k] ? T("أُخذ ولم يُقَس بعد: اربطيه بمهارة لتظهر النسب.", "Covered, not measured: link it to a skill to see the results.") : T("لم يُؤخذ بعد.", "Not covered yet.")}</p>` : ""}
        ${mine ? `<div class="row wrap"><label class="chk"><input type="checkbox" data-chg="noutTick" data-k="${esc(k)}" ${cov[k] ? "checked" : ""}> ${T("درّستُه", "I taught it")}</label><button class="lnk" data-act="noutLink" data-k="${esc(k)}">${T("ربط مهارة", "Link a skill")}</button></div>` : ""}</div></li>`;
    }).join("")}</ol>`, true);
};
/** The teacher's own measurement (cached per render). */
function noutMeasure() {
  const c = noutCtx();
  return measureFor({ subj: c.subj, target: c.target, tests: testsSorted().filter((t) => t.results && Object.keys(t.results).length), links: S.settings.nafesLinks || {}, skills: testedSkills() });
}

/* ---------- an activity in ONE indicator the teacher chooses, so the student is not scattered ---------- */
function activityPick(M, only) {
  const list = M.meas.filter((m) => m.below.length && (!only || m.per[only] != null && m.per[only] < M.line)).sort((a, b) => b.below.length - a.below.length || a.mean - b.mean);
  if (!list.length) return toast(T("لا يوجد مؤشر دون الإتقان.", "No indicator is below mastery."));
  modal(`<h3>${T("نشاط في مؤشر واحد", "An activity in one indicator")}</h3>
    <p>${T("اختاري مؤشرًا واحدًا، فتصل الطالبات اللاتي لم يتقنّه نشاطٌ فيه وحده، حتى لا تتشتت الطالبة. ترى كل طالبة نسبتها هي في المؤشر على صفحتها الخاصة.", "Choose one indicator; the students who have not mastered it get an activity in it alone, so no student is scattered. Each sees her own percentage on her private page.")}</p>
    <div class="nlinkpick">${list.map((m, n) => `<label class="npick"><input type="radio" name="acInd" value="${esc(m.k)}" ${n === 0 ? "checked" : ""}><span><bdi dir="ltr">${esc(m.o.code)}</bdi> ${esc(m.t)}<small class="muted"> · ${T("إتقان", "mastery")} ${fmt(Math.round(m.mean))}% · ${only ? T("هذه الطالبة", "this student") + " " + fmt(Math.round(m.per[only])) + "%" : T(`لم يتقنّه ${m.below.length}`, `${m.below.length} not yet`)}</small></span></label>`).join("")}</div>
    <div class="row end"><button class="btn ghost" data-act="close">${T("إلغاء", "Cancel")}</button><button class="btn" data-act="noutPickGo" data-only="${esc(only || "")}">${T("التالي: صياغة النشاط وبنود تقييمه", "Next: write the activity and its rubric")}</button></div>`, true);
}
A.noutBulk = () => activityPick(noutMeasure(), null);
A.noutOne = (el) => activityPick(noutMeasure(), el.dataset.s);
A.noutPickGo = (el) => {
  const k = (document.querySelector('#modal input[name="acInd"]:checked') || {}).value, M = noutMeasure(), m = M.byKey[k]; if (!m) return;
  const only = el.dataset.only, sids = only ? [only] : m.below, c = noutCtx(), d0 = tsDefault(m.ids);
  TSD = { kind: "picked", cls: "", group: 0, mastery: M.line, skills: m.ids.slice(), picked: sids.slice(), allSkills: true, ...d0,
    title: T("نشاطي لإتقان مؤشر نافس", "My activity for a Nafes indicator"),
    desc: T(`نشاط في مؤشر واحد من مؤشرات نافس (${NOUT_GRADE[c.target][0]}):`, `An activity in one Nafes indicator:`) + "\n• " + m.t + "\n\n" + T("نفّذي نشاطًا قصيرًا (رسمًا أو تجربة أو شرحًا مسجّلًا أو حل أسئلة) يوضّح هذا المؤشر بمثال من حياتكِ، ثم سلّميه هنا. يُقيَّم عملكِ ببنود التقييم، وتراجعه معلمتكِ حتى تتقنيه.", "Do a short activity (a drawing, an experiment, a recorded explanation or solved questions) showing this indicator with an example from your life, then hand it in here. It is assessed with the rubric and your teacher reviews it until you master it."),
    personal: Object.fromEntries(sids.map((sid) => [sid, T(`إتقانكِ الآن في هذا المؤشر: ${Math.round(m.per[sid])}%، والمطلوب ${M.line}%.`, `Your mastery now: ${Math.round(m.per[sid])}%; the target is ${M.line}%.`)])) };
  modal(tsForm(), true);
};

/* ---------- the school: Nafes indicators summary from every teacher of a target subject ---------- */
function natOutcomesSummary() {
  if (!NOUT) { noutLoad(); return `<section class="card"><p class="muted">${T("جارٍ تحميل نواتج نافس…", "Loading the Nafes outcomes…")}</p></section>`; }
  const tch = natTeachers().filter((t) => ["reading", "arabic", "math", "science"].includes(t.core) && t.stage !== "secondary");
  if (!tch.length) return "";
  const allTests = testsSorted().filter((t) => t.results && Object.keys(t.results).length);
  const cards = tch.map((t) => {
    const subj = t.core === "arabic" ? "reading" : t.core, g = +((t.settings && t.settings.gradeNo) || gradeNoOf()), st = t.stage || "intermediate";
    const my = st === "primary" ? g : 6 + g, target = [3, 6, 9].find((gr) => gr >= my && (st !== "primary" || gr <= 6) && NOUT.some((o) => o.grade === gr && o.subject === subj));
    const tests = allTests.filter((x) => !x._teacher || x._teacher === t.id || t.id === "me");
    const skillIds = new Set(tests.flatMap((x) => x.qs.map((q) => q.skill))), skills = S.skills.filter((s) => skillIds.has(s.id));
    if (!target) return "";
    const M = measureFor({ subj, target, tests, links: (t.settings && t.settings.nafesLinks) || (S.role === "teacher" ? S.settings.nafesLinks : {}) || {}, skills });
    if (!M.meas.length) return `<section class="card"><h3>${T(NOUT_SUBJ[subj][0], NOUT_SUBJ[subj][1])} · <span data-keep>${esc(t.name || "")}</span></h3><p class="muted">${T("لا توجد بعد مؤشرات مقيسة في صفحة هذه المعلمة.", "No measured indicators on this teacher's page yet.")}</p></section>`;
    const dist = [0, 0, 0, 0]; M.people.forEach((p) => dist[levelOf(p.mean)]++);
    const n = M.people.length, worst = M.meas.slice().sort((a, b) => a.mean - b.mean).slice(0, 5), atRisk = M.people.filter((p) => p.mean < 50).length;
    return `<section class="card"><h3>${T(NOUT_SUBJ[subj][0], NOUT_SUBJ[subj][1])} · ${gradeLabel(st, g)} → ${T("نافس", "Nafes")} ${NOUT_GRADE[target][0]} · <span data-keep>${esc(t.name || "")}</span></h3>
      ${distBar(dist.map((x) => Math.round((x / n) * 1000) / 10))}
      <div class="grid4"><div class="tile"><b>${M.meas.length}</b><span>${T("مؤشرًا مقيسًا", "measured indicators")}</span></div><div class="tile"><b>${fmt(Math.round((M.meas.reduce((a, m) => a + m.mean, 0) / M.meas.length) * 10) / 10)}%</b><span>${T("متوسط الإتقان", "mean mastery")}</span></div><div class="tile"><b class="lowc">${M.people.filter((p) => p.weak.length).length}</b><span>${T("طالبة لم تتقن مؤشرًا على الأقل", "students below in at least one")}</span></div><div class="tile"><b class="lowc">${atRisk}</b><span>${T("في خطر التعثر (أقل من 50%)", "at risk (under 50%)")}</span></div></div>
      <h4>${T("أضعف المؤشرات", "Weakest indicators")}</h4><ul class="plain nworst">${worst.map((m) => `<li><bdi dir="ltr">${esc(m.o.code)}</bdi> ${esc(shortText(m.t, 12))} ${mBar(Math.round(m.mean))} <small class="lowc">${T(`لم يتقنّه ${m.below.length}`, `${m.below.length} not yet`)}</small></li>`).join("")}</ul></section>`;
  }).join("");
  return `<section class="card"><h2>${T("مؤشرات نافس من صفحات المعلمات", "Nafes indicators from the teachers' pages")}</h2><p class="muted">${T("مستويات الطالبات في مؤشرات نافس المقيسة لكل مادة مستهدفة، لتعرف المدرسة المستويات وتعالج قبل التعثر. المعلمة تُرسل الأنشطة والمهام من صفحتها.", "Students' levels in the measured Nafes indicators for each target subject, so the school knows the levels and acts before students fall behind. Teachers send the activities and tasks from their pages.")}</p></section>${cards}`;
}
const _stNatWarn0 = stNatWarn;
stNatWarn = function () { return natOutcomesSummary() + _stNatWarn0(); };
