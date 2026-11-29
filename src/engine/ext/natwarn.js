/* ===== Early warning before the national tests (Nafes; Tahsili and Qudurat) =====
 * Gathers, from the pages of every teacher of a target subject, the practice tests she built ("… practice test"),
 * her period tests and their improvement tests, and shows where the gaps are: cognitive levels, national
 * sub-domains, weakest skills, and the students at risk in one or more subjects. Read-only.
 * Also: the national results as a PDF. */
const NAT_TARGET = {
  nafes: ["reading", "math", "science"],
  tahsili: ["math", "physics", "chemistry", "biology"],
  qudurat: ["math", "arabic"],
};
function coreFromText(s) {
  s = String(s || "");
  return /رياض/.test(s) ? "math" : /علوم/.test(s) ? "science" : /فيزياء/.test(s) ? "physics" : /كيمياء/.test(s) ? "chemistry" : /أحياء|احياء/.test(s) ? "biology" : /لغتي|قراءة/.test(s) ? "reading" : /إنجليزي|انجليزي/.test(s) ? "english" : /عربي/.test(s) ? "arabic" : "other";
}
/** The teachers whose data is on screen: the school's (staff) or just me (teacher). */
function natTeachers() {
  if (S.role === "staff" && S.teachers && S.teachers.length) return S.teachers.map((t) => ({ ...t, core: (t.settings && t.settings.core) || coreFromText(t.subject), stage: (t.settings && t.settings.stage) || stageOf(), domMap: (t.settings && t.settings.domMap) || {} }));
  return [{ id: "me", name: S.settings.teacher, subject: S.settings.subject, core: coreOf(), stage: stageOf(), domMap: S.settings.domMap || {} }];
}
const domOfMap = (map, ch) => (map && map[ch] !== undefined ? map[ch] : (DOM_GUESS.find(([rx]) => rx.test(ch)) || [, ""])[1]);
const keyName = (n) => String(n || "").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
const isPractice = (t) => !!NAT[t.type];

/** Everything the warning page needs, per target subject. */
function natWarnData() {
  const tch = natTeachers(), one = tch.length === 1 ? tch[0] : null, byId = new Map(tch.map((t) => [t.id, t]));
  const stage = one ? one.stage : (tch.find((t) => t.stage) || {}).stage || stageOf();
  const kinds = stage === "secondary" ? ["tahsili", "qudurat"] : ["nafes"];
  const targets = [...new Set(kinds.flatMap((k) => NAT_TARGET[k]))];
  const subjects = {};
  targets.forEach((k) => (subjects[k] = { key: k, kinds: kinds.filter((x) => NAT_TARGET[x].includes(k)), teachers: [], practice: [], period: [] }));
  tch.forEach((t) => { if (subjects[t.core]) subjects[t.core].teachers.push(t); });
  testsSorted().filter((t) => t.results && Object.keys(t.results).length).forEach((t) => {
    const owner = byId.get(t._teacher) || one || tch[0]; if (!owner || !subjects[owner.core]) return;
    (isPractice(t) ? subjects[owner.core].practice : subjects[owner.core].period).push({ t, owner });
  });
  Object.values(subjects).forEach((s) => {
    const use = s.practice.length ? s.practice : s.period, src = s.practice.length ? "practice" : "period";
    s.src = use.length ? src : null;
    if (!use.length) return;
    const latestT = use[0], g = groupStats(latestT.t), tot = testMax(latestT.t);
    s.test = latestT.t; s.n = g.n; s.mean0 = g.n ? pct(g.mean0, tot) : 0; s.mean = g.n ? pct(g.mean, tot) : 0;
    s.levels = Object.fromEntries(Object.entries(g.levels).filter(([, v]) => v.t).map(([L, v]) => [L, { before: pct(v.c0, v.t), after: pct(v.c, v.t) }]));
    // national sub-domains, from the chapters of the skills
    const doms = {};
    g.skills.forEach((o) => { const skl = sk(o.id); if (!skl) return; const dn = domOfMap(latestT.owner.domMap, skl.ch) || T("عام", "General"); const d = (doms[dn] = doms[dn] || { c: 0, t: 0 }); d.c += o.c; d.t += o.t; });
    s.domains = Object.entries(doms).map(([name, d]) => ({ name, v: pct(d.c, d.t) })).sort((a, b) => a.v - b.v);
    s.weak = g.skills.slice(0, 5).map((o) => ({ ...o, s: sk(o.id) })).filter((o) => o.s);
    s.students = g.students.map((x) => ({ sid: x.sid, p: pct(x.score, tot), p0: pct(x.base, tot) }));
    // the improvement effect on the same test (period tests)
    s.improved = impsOf(latestT.t.id).length > 0;
  });
  // students across subjects (joined by name, as each teacher has her own list)
  const people = {};
  Object.values(subjects).forEach((s) => (s.students || []).forEach((x) => {
    const st = stu(x.sid); if (!st) return; const k = keyName(st.name);
    const pp = (people[k] = people[k] || { st, subj: {} }); pp.subj[s.key] = x.p;
  }));
  const risk = Object.values(people).map((pp) => { const low = Object.entries(pp.subj).filter(([, p]) => p < 50), watch = Object.entries(pp.subj).filter(([, p]) => p >= 50 && p < 65); return { ...pp, low, watch }; })
    .filter((r) => r.low.length || r.watch.length).sort((a, b) => b.low.length - a.low.length || b.watch.length - a.watch.length || Math.min(...Object.values(a.subj)) - Math.min(...Object.values(b.subj)));
  return { kinds, subjects, risk, multi: risk.filter((r) => r.low.length >= 2).length, highAny: risk.filter((r) => r.low.length).length };
}
const subjName = (k) => T(CORE[k] ? CORE[k][0] : k, CORE[k] ? CORE[k][1] : k);
const kindNames = (ks) => ks.map((k) => T(NAT_KIND[k][0], NAT_KIND[k][1])).join(T(" و", " and "));

/** The gaps in plain words, for one subject. */
function natGaps(s, official) {
  const out = [], L = { K: T("المعرفة", "Knowing"), A: T("التطبيق", "Applying"), R: T("الاستدلال", "Reasoning") };
  const lv = Object.entries(s.levels || {}).sort((a, b) => a[1].after - b[1].after);
  if (lv.length && lv[0][1].after < 80) out.push(T(`أضعف مستوى معرفي: ${L[lv[0][0]]} (${fmt(lv[0][1].after)}%).`, `Weakest cognitive level: ${L[lv[0][0]]} (${fmt(lv[0][1].after)}%).`));
  (s.domains || []).filter((d) => d.v < 65).slice(0, 2).forEach((d) => out.push(T(`مجال «${d.name}» ${fmt(d.v)}% في إتقان${official && official[d.name] != null ? ` و${fmt(official[d.name])}% في نتيجة المدرسة الوطنية` : ""}.`, `Sub-domain “${d.name}”: ${fmt(d.v)}% on Itqan${official && official[d.name] != null ? `, ${fmt(official[d.name])}% in the school's national result` : ""}.`)));
  const low = (s.students || []).filter((x) => x.p < 50).length, watch = (s.students || []).filter((x) => x.p >= 50 && x.p < 65).length;
  if (low) out.push(T(`${low} طالبة أقل من 50%: خطر التعثر في الاختبار الوطني.`, `${low} students below 50%: at risk in the national test.`));
  if (watch) out.push(T(`${watch} طالبة بين 50% و65%: تحتاج متابعة.`, `${watch} students between 50% and 65%: need follow-up.`));
  if (s.src === "period") out.push(T("لا يوجد اختبار محاكاة لهذه المادة بعد؛ القراءة مبنية على الاختبار الفتري بعد التحسين.", "No practice test for this subject yet; the reading uses the period test after improvement."));
  if (s.improved && s.mean - s.mean0 >= 5) out.push(T(`رفع التحسين المتوسط من ${fmt(s.mean0)}% إلى ${fmt(s.mean)}%.`, `Improvement raised the mean from ${fmt(s.mean0)}% to ${fmt(s.mean)}%.`));
  return out;
}
function officialDomains(kinds, key) {
  const n = S.nat; if (!n) return null; const out = {};
  kinds.forEach((k) => { const r = latest(n.rows, k); if (!r) return; if (k === "nafes") { const s = (r.data.subjects || {})[key]; (s && s.domains || []).forEach((d) => d.name && nv(d.v) != null && (out[d.name] = nv(d.v))); } else { const want = natPartsFor(key)[k]; (r.data.domains || []).forEach((d) => d.name === want && nv(d.v) != null && (out[d.name] = nv(d.v))); } });
  return out;
}
function subjWarnCard(s) {
  const head = `<h2>${subjName(s.key)} <small class="muted">· ${kindNames(s.kinds)}</small></h2>`;
  if (!s.src) return `<section class="card nwarn none">${head}<p class="muted">${s.teachers.length ? T("لا توجد اختبارات مصحّحة لهذه المادة بعد.", "No marked tests for this subject yet.") : T("لا توجد معلمة لهذه المادة على إتقان بعد، أو لم تنضم إلى المدرسة.", "No teacher of this subject is on Itqan yet, or she has not joined the school.")}</p></section>`;
  const off = officialDomains(s.kinds, s.key), gaps = natGaps(s, off), L = { K: T("المعرفة", "Knowing"), A: T("التطبيق", "Applying"), R: T("الاستدلال", "Reasoning") };
  const low = s.students.filter((x) => x.p < 50).length, watch = s.students.filter((x) => x.p >= 50 && x.p < 65).length;
  return `<section class="card nwarn">${head}
    <p class="muted">${s.src === "practice" ? T("المصدر: آخر اختبار محاكاة", "Source: latest practice test") : T("المصدر: آخر اختبار فتري بعد التحسين", "Source: latest period test after improvement")} · ${esc(s.test.name)}${s.teachers.length > 1 ? "" : s.teachers[0] ? ` · <span data-keep>${esc(s.teachers[0].name || "")}</span>` : ""}</p>
    <div class="grid4"><div class="tile"><b>${fmt(s.mean)}%</b><span>${T("متوسط الإتقان", "Mean mastery")}${s.improved ? ` <small>(${T("قبل التحسين", "before")} ${fmt(s.mean0)}%)</small>` : ""}</span></div><div class="tile"><b class="lowc">${low}</b><span>${T("أقل من 50%", "below 50%")}</span></div><div class="tile"><b class="midc">${watch}</b><span>${T("بين 50% و65%", "50% to 65%")}</span></div><div class="tile"><b>${s.n}</b><span>${T("طالبة لها نتيجة", "students with a result")}</span></div></div>
    ${gaps.length ? `<div class="note warn"><b>${T("مواضع الخلل", "Where the gaps are")}</b><ul>${gaps.map((g) => `<li>${g}</li>`).join("")}</ul></div>` : `<p class="note ok">${T("لا يظهر خلل واضح في هذه المادة.", "No clear gap in this subject.")}</p>`}
    <div class="grid2"><div><h3>${T("المستويات المعرفية", "Cognitive levels")}</h3>${domBars(Object.entries(s.levels).map(([k, v]) => ({ name: L[k], v: v.after })))}</div>
      <div><h3>${T("المجالات الفرعية (إتقان)", "Sub-domains (Itqan)")}</h3>${domBars(s.domains)}${off && Object.keys(off).length ? `<p class="muted small">${T("نتيجة المدرسة الوطنية", "School's national result")}: ${Object.entries(off).map(([n, v]) => `${esc(n)} ${fmt(v)}%`).join(" · ")}</p>` : ""}</div></div>
    <h3>${T("أضعف المهارات المستهدفة", "Weakest target skills")}</h3><ul class="plain nsk">${s.weak.map((o) => `<li><span class="lvl ${o.s.level}">${o.s.level}</span><span>${esc(o.s.name)} <small class="muted">· ${esc(o.s.ch)}</small></span>${mBar(o.pct)}</li>`).join("")}</ul>
  </section>`;
}
function natWarnPage() {
  const W = natWarnData(), subs = Object.values(W.subjects);
  natLoad();
  return `<section class="card"><div class="hd"><h2>${T("الإنذار المبكر قبل الاختبارات الوطنية", "Early warning before the national tests")}: ${kindNames(W.kinds)}</h2><button class="btn sm ghost" data-act="natWarnPdf">${IC.dl} ${T("تنزيل التقرير PDF", "Download report (PDF)")}</button></div>
    <p class="muted">${T("يجمع من صفحات المعلمات في المواد المستهدفة: اختبارات المحاكاة، والاختبارات الفترية، واختبارات التحسين للمهارات المستهدفة. أقل من 50% خطر تعثر، ومن 50% إلى أقل من 65% تحتاج متابعة.", "Gathers from the target subjects' teachers: practice tests, period tests and improvement tests for the target skills. Below 50% is at risk; 50% to under 65% needs follow-up.")}</p>
    <div class="grid4"><div class="tile"><b>${subs.filter((s) => s.src).length} / ${subs.length}</b><span>${T("مواد لها بيانات", "subjects with data")}</span></div><div class="tile"><b>${subs.reduce((a, s) => a + s.practice.length, 0)}</b><span>${T("اختبار محاكاة", "practice tests")}</span></div><div class="tile"><b class="lowc">${W.highAny}</b><span>${T("طالبة في خطر بمادة على الأقل", "students at risk in at least one subject")}</span></div><div class="tile"><b class="lowc">${W.multi}</b><span>${T("في خطر بمادتين فأكثر", "at risk in two or more")}</span></div></div></section>
    ${subs.map(subjWarnCard).join("")}
    <section class="card"><h2>${T("الطالبات المعرّضات للتعثر", "Students at risk")}</h2>
    ${W.risk.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>${T("الطالبة", "Student")}</th><th>${T("الفصل", "Class")}</th>${subs.map((s) => `<th>${subjName(s.key)}</th>`).join("")}</tr></thead><tbody>
      ${W.risk.slice(0, S.ui.natRiskAll ? 999 : 30).map((r) => `<tr><td>${nm(r.st)}</td><td>${esc(r.st.cls)}</td>${subs.map((s) => { const p = r.subj[s.key]; return `<td class="num">${p == null ? "—" : `<span class="chip ${p < 50 ? "bad" : p < 65 ? "tm" : "ok"}">${fmt(p)}%</span>`}</td>`; }).join("")}</tr>`).join("")}
    </tbody></table></div>${W.risk.length > 30 && !S.ui.natRiskAll ? `<button class="lnk" data-act="natRiskAll">${T("عرض الكل", "Show all")} (${W.risk.length})</button>` : ""}
    <p class="muted small">${T("تُربط الطالبة بين المواد باسمها، لأن لكل معلمة قائمتها.", "Students are matched across subjects by name, since each teacher keeps her own list.")}</p>` : `<p class="note ok">${T("لا توجد طالبة في دائرة الخطر حاليًا.", "No student is at risk right now.")}</p>`}</section>`;
}
A.natRiskAll = () => { S.ui.natRiskAll = true; render(); };
function stNatWarn() { return natWarnPage(); }

/* teacher: her own subject's warning card on the home page */
const _natCard2 = natCard;
natCard = function () {
  const html = _natCard2();
  if (S.role !== "teacher" || S.peek) return html;
  const W = natWarnData(), s = W.subjects[coreOf()];
  return html + (s ? subjWarnCard(s).replace("<h2>", `<h2>${T("الإنذار المبكر للاختبار الوطني", "Early warning for the national test")} · `) : "");
};

/* ---------- PDF: the national results and the warning report ---------- */
function pdfBarRow(d, label, v, color) {
  const x = d.x, W = d.W - 2 * MG, R = d.W - MG, lw = W * 0.5, bw = W * 0.34;
  setFont(x, 18, 400); const ls = wrap(x, label, lw - 18), h = Math.max(40, ls.length * 18 * 1.45 + 12), by = d.y + h / 2 - 8;
  ensure(d, h + 6);
  cell(x, R, d.y, lw, h, ls, { align: "right", size: 18 });
  x.save(); x.fillStyle = "#eef2f0"; x.fillRect(R - lw - bw - 10, by, bw, 16); x.fillStyle = color || (v == null ? "#ccc" : v < 50 ? "#c4523b" : v < 80 ? "#d99a1e" : "#2f8f62"); x.fillRect(R - lw - 10 - bw * Math.min(1, (v || 0) / 100), by, bw * Math.min(1, (v || 0) / 100), 16); x.restore();
  cell(x, MG + W * 0.14, d.y, W * 0.14, h, v == null ? "—" : fmt(v) + "%", { size: 19, w: 700 });
  d.y += h;
}
function pdfDist(d, dist) {
  const x = d.x, W = d.W - 2 * MG, R = d.W - MG, v = (dist || []).map((a) => nv(a) || 0), sum = v.reduce((a, b) => a + b, 0) || 1;
  ensure(d, 90); let rx = R;
  v.forEach((a, i) => { if (!a) return; const w = (W * a) / sum; x.save(); x.fillStyle = LEVELS4[i][2]; x.fillRect(rx - w, d.y, w, 40); x.fillStyle = "#fff"; setFont(x, 18, 700); x.textAlign = "center"; x.fillText(fmt(a) + "%", rx - w / 2, d.y + 27); x.restore(); rx -= w; });
  d.y += 48; setFont(x, 17, 500); x.textAlign = "right"; x.fillText(LEVELS4.map((l, i) => `${l[0]}: ${fmt(v[i])}%`).join("    "), R, d.y + 18); d.y += 34;
}
function pdfYears(d, rows) {
  const ys = [...new Set(rows.flatMap(([, s]) => Object.keys(s || {}).filter((y) => nv(s[y]) != null)))].sort();
  if (!ys.length) return;
  const W = d.W - 2 * MG, R = d.W - MG, lw = W * 0.4, cw = (W - lw) / ys.length, h = 44;
  ensure(d, h * (rows.length + 1) + 10);
  cell(d.x, R, d.y, lw, h, "", { fill: SOFT }); ys.forEach((y, i) => cell(d.x, R - lw - i * cw, d.y, cw, h, y, { fill: SOFT, w: 700 })); d.y += h;
  rows.forEach(([label, s, unit]) => { cell(d.x, R, d.y, lw, h, label, { align: "right", w: 600 }); ys.forEach((y, i) => cell(d.x, R - lw - i * cw, d.y, cw, h, nv((s || {})[y]) == null ? "—" : fmt(nv(s[y])) + unit)); d.y += h; });
  d.y += 10;
}
const pdfH = (d, t) => { ensure(d, 70); d.y += 14; text(d, t, { size: 24, w: 700 }); d.y += 4; };
function docNational(onlyKey) {
  const n = S.nat || { rows: [] }, s = S.settings, d = newDoc({ footer: "النتائج الوطنية للمدرسة" });
  header(d, [["المدرسة", s.school], ["المادة", onlyKey ? subjName(onlyKey) : "جميع المواد"], ["العام الدراسي", s.year], ["المصدر", "بطاقة المدرسة"]]);
  titleBand(d, "النتائج الوطنية للمدرسة", "على مستوى المدرسة · من بطاقة هيئة تقويم التعليم والتدريب");
  const parts = onlyKey ? natPartsFor(onlyKey) : null;
  const nf = latest(n.rows, "nafes");
  if (nf && (!parts || parts.nafes)) {
    const dd = nf.data || {};
    pdfH(d, `نافس · ${dd.gradeLabel || nf.grade || ""} · ${nf.year}`);
    text(d, `عدد الطالبات: ${nv(dd.total) ?? "—"}   ·   المختبرات: ${nv(dd.examinees) ?? "—"}`, { size: 20 });
    if (!parts) pdfYears(d, [["اجتزن الحد الأدنى في المجالات الثلاثة", dd.passAll, "%"]]);
    Object.entries(NAFES_SUBJ).filter(([k]) => !parts || parts.nafes === k).forEach(([k, sub]) => {
      const sj = (dd.subjects || {})[k]; if (!sj) return;
      pdfH(d, `نافس · ${sub.t[0]}`);
      pdfDist(d, sj.dist);
      pdfYears(d, [["متوسط درجة الطالبات", sj.mean, ""], ["اجتزن الحد الأدنى للإتقان", sj.pass, "%"]]);
      text(d, "نسبة من اجتزن الحد الأدنى في المجالات الفرعية", { size: 20, w: 700 });
      (sj.domains || []).forEach((dm) => dm.name && pdfBarRow(d, dm.name, nv(dm.v)));
    });
  }
  ["tahsili", "qudurat"].forEach((k) => {
    const r = latest(n.rows, k); if (!r || (parts && !parts[k])) return; const dd = r.data || {};
    pdfH(d, `${NAT_KIND[k][0]}${dd.track ? " · " + dd.track : ""} · ${r.year}`);
    text(d, `عدد المختبرات: ${nv(dd.examinees) ?? "—"}   ·   متوسط الدرجات: ${nv(dd.mean) ?? "—"}${nv(dd.change) != null ? `   ·   مقدار التغيير: ${nv(dd.change) >= 0 ? "+" : ""}${nv(dd.change)}%` : ""}`, { size: 20 });
    pdfDist(d, dd.dist);
    text(d, "متوسط الدرجات في المجالات الفرعية", { size: 20, w: 700 });
    (dd.domains || []).filter((dm) => !parts || dm.name === parts[k]).forEach((dm) => dm.name && pdfBarRow(d, dm.name, nv(dm.v)));
  });
  finishPages(d); return d;
}
function docNatWarn() {
  const Wd = natWarnData(), s = S.settings, d = newDoc({ footer: "الإنذار المبكر قبل الاختبارات الوطنية" }), L = { K: "المعرفة", A: "التطبيق", R: "الاستدلال" };
  const was = S.lang; S.lang = "ar";
  try {
    header(d, [["المدرسة", s.school], ["الاختبار", Wd.kinds.map((k) => NAT_KIND[k][0]).join(" و")], ["العام الدراسي", s.year], ["التاريخ", today()]]);
    titleBand(d, "الإنذار المبكر قبل الاختبارات الوطنية", `${Wd.highAny} طالبة في خطر بمادة على الأقل · ${Wd.multi} في خطر بمادتين فأكثر`);
    Object.values(Wd.subjects).forEach((sj) => {
      pdfH(d, `${CORE[sj.key] ? CORE[sj.key][0] : sj.key} · ${sj.kinds.map((k) => NAT_KIND[k][0]).join(" و")}`);
      if (!sj.src) { text(d, "لا توجد بيانات لهذه المادة بعد.", { size: 20 }); return; }
      text(d, `${sj.src === "practice" ? "آخر اختبار محاكاة" : "آخر اختبار فتري بعد التحسين"}: ${sj.test.name} · متوسط الإتقان ${fmt(sj.mean)}%${sj.improved ? ` (قبل التحسين ${fmt(sj.mean0)}%)` : ""}`, { size: 19 });
      text(d, `أقل من 50%: ${sj.students.filter((x) => x.p < 50).length} طالبة · من 50% إلى أقل من 65%: ${sj.students.filter((x) => x.p >= 50 && x.p < 65).length} طالبة`, { size: 19 });
      natGaps(sj, officialDomains(sj.kinds, sj.key)).forEach((g) => text(d, "• " + g, { size: 19 }));
      Object.entries(sj.levels).forEach(([k, v]) => pdfBarRow(d, L[k], v.after));
      sj.domains.forEach((dm) => pdfBarRow(d, dm.name, dm.v));
      text(d, "أضعف المهارات المستهدفة:", { size: 19, w: 700 });
      sj.weak.forEach((o) => pdfBarRow(d, `${o.s.level} · ${o.s.name}`, o.pct));
    });
    const subs = Object.values(Wd.subjects);
    if (Wd.risk.length) {
      addPage(d); titleBand(d, "الطالبات المعرّضات للتعثر", "أقل من 50% خطر تعثر · من 50% إلى أقل من 65% تحتاج متابعة"); d.y += 10;
      const W = d.W - 2 * MG, R = d.W - MG, nw = W * 0.36, cw = W * 0.1, sw = (W - nw - cw) / subs.length, h = 46;
      const head = () => { cell(d.x, R, d.y, nw, h, "الطالبة", { fill: "#1f1f1f", color: "#fff", w: 700 }); cell(d.x, R - nw, d.y, cw, h, "الفصل", { fill: "#1f1f1f", color: "#fff", w: 700 }); subs.forEach((sj, i) => cell(d.x, R - nw - cw - i * sw, d.y, sw, h, CORE[sj.key] ? CORE[sj.key][0] : sj.key, { fill: "#1f1f1f", color: "#fff", w: 700, size: 18 })); d.y += h; };
      head();
      Wd.risk.forEach((r) => { if (ensure(d, h)) head(); cell(d.x, R, d.y, nw, h, r.st.name, { align: "right", size: 18 }); cell(d.x, R - nw, d.y, cw, h, r.st.cls, { size: 18 }); subs.forEach((sj, i) => { const p = r.subj[sj.key]; cell(d.x, R - nw - cw - i * sw, d.y, sw, h, p == null ? "—" : fmt(p) + "%", { size: 18, w: 700, fill: p == null ? null : p < 50 ? "#fbe9e5" : p < 65 ? "#fdf2d8" : "#e2f3ea" }); }); d.y += h; });
    }
  } finally { S.lang = was; }
  finishPages(d); return d;
}
A.natPdf = (el) => pdfBusy("النتائج الوطنية", () => docNational(el.dataset.k || null), `النتائج الوطنية${el.dataset.k ? " – " + (CORE[el.dataset.k] ? CORE[el.dataset.k][0] : "") : ""} – ${S.settings.school || ""}`);
A.natWarnPdf = () => pdfBusy("تقرير الإنذار المبكر", docNatWarn, `الإنذار المبكر قبل الاختبارات الوطنية – ${S.settings.school || ""}`);
