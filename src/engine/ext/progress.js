/* ===== A student's level across the school years, towards the national tests =====
 * Primary 1-6 and intermediate 1-3 lead to Nafes; secondary 1-3 leads to Tahsili and Qudurat.
 * Each teacher saves her students' level for the year (one subject, one grade); the server links the years through the
 * student's identity, so a new teacher sees where her students come from, and the student and her parent see the path. */
const CORE = {
  math: ["الرياضيات", "Maths"], science: ["العلوم", "Science"], reading: ["لغتي (القراءة)", "Arabic reading"], english: ["اللغة الإنجليزية", "English"],
  physics: ["الفيزياء", "Physics"], chemistry: ["الكيمياء", "Chemistry"], biology: ["الأحياء", "Biology"], earth: ["علوم الأرض والفضاء", "Earth and space science"],
  arabic: ["اللغة العربية", "Arabic"], other: ["مادة أخرى", "Other subject"],
};
const CORE_BY_STAGE = { primary: ["reading", "math", "science", "english", "other"], intermediate: ["math", "science", "reading", "english", "other"], secondary: ["math", "physics", "chemistry", "biology", "earth", "arabic", "english", "other"] };
const STAGE_N = { primary: 6, intermediate: 3, secondary: 3 };
const GRADE_ORD = [["الأول", "1st"], ["الثاني", "2nd"], ["الثالث", "3rd"], ["الرابع", "4th"], ["الخامس", "5th"], ["السادس", "6th"]];
const STAGE_ADJ = { primary: ["الابتدائي", "primary"], intermediate: ["المتوسط", "intermediate"], secondary: ["الثانوي", "secondary"] };
const gradeLabel = (stage, n) => T(`${GRADE_ORD[n - 1][0]} ${STAGE_ADJ[stage][0]}`, `${GRADE_ORD[n - 1][1]} ${STAGE_ADJ[stage][1]}`);
const STAGE_ORDER = { primary: 0, intermediate: 1, secondary: 2 };
/** Which national test each stage, grade and subject leads to. */
function natMilestone(stage, n, subj) {
  if (stage === "primary" && (n === 3 || n === 6) && ["reading", "math", "science"].includes(subj)) return T("نافس", "Nafes");
  if (stage === "intermediate" && n === 3 && ["reading", "math", "science"].includes(subj)) return T("نافس", "Nafes");
  if (stage === "secondary" && n === 3) return ["math", "physics", "chemistry", "biology"].includes(subj) ? T("التحصيلي", "Tahsili") + (subj === "math" ? T(" والقدرات (كمي)", " and Qudurat (quantitative)") : "") : subj === "arabic" ? T("القدرات (لفظي)", "Qudurat (verbal)") : "";
  return "";
}
function guessCore() {
  const s = String(S.settings.subject || "");
  return /رياض/.test(s) ? "math" : /علوم/.test(s) ? "science" : /فيزياء/.test(s) ? "physics" : /كيمياء/.test(s) ? "chemistry" : /أحياء|احياء/.test(s) ? "biology" : /لغتي|قراءة/.test(s) ? "reading" : /إنجليزي|انجليزي/.test(s) ? "english" : /عربي/.test(s) ? "arabic" : "other";
}
const coreOf = () => S.settings.core || guessCore();
function gradeNoOf() {
  if (S.settings.gradeNo) return +S.settings.gradeNo;
  const k = Object.keys(GRADE_NO).find((w) => String(S.settings.grade || "").includes(w));
  return k ? GRADE_NO[k] : 1;
}

/* ---------- the school page: grade number and core subject (added to the stage card) ---------- */
const _profCard0 = profCard;
profCard = function () {
  const html = _profCard0(), st = stageOf(), n = STAGE_N[st];
  const extra = `<div class="grid2">
      <label class="fld">${T("رقم الصف في المرحلة", "Grade within the stage")}<select id="pf_gno">${Array.from({ length: n }, (_, i) => opt(String(i + 1), gradeLabel(st, i + 1), String(Math.min(gradeNoOf(), n)))).join("")}</select></label>
      <label class="fld">${T("المادة الأساسية لسجل المستوى", "Core subject for the level record")}<select id="pf_core">${CORE_BY_STAGE[st].map((k) => opt(k, T(CORE[k][0], CORE[k][1]), coreOf())).join("")}</select></label>
    </div>`;
  return html.replace('<div class="row wrap"><button class="btn ghost sm" data-act="pfGen">', extra + '<div class="row wrap"><button class="btn ghost sm" data-act="pfGen">');
};
const _pfSave0 = A.pfSave;
A.pfSave = () => { const g = $("#pf_gno"), c = $("#pf_core"); if (g) S.settings.gradeNo = +g.value; if (c) S.settings.core = c.value; return _pfSave0(); };
document.addEventListener("change", (e) => { if (e.target && e.target.id === "pf_stage") { S.settings.stage = e.target.value; S.settings.gradeNo = Math.min(gradeNoOf(), STAGE_N[e.target.value]); if (!CORE_BY_STAGE[e.target.value].includes(coreOf())) S.settings.core = CORE_BY_STAGE[e.target.value][0]; render(); } });

/* ---------- this year's level of each student (all this year's tests, after improvement) ---------- */
function yearLevels() {
  const tests = testsSorted().filter((t) => t.results && Object.keys(t.results).length);
  const out = {};
  tests.forEach((t) => Object.keys(t.results).forEach((sid) => {
    const x = studentStats(t, sid); if (!x) return;
    const o = (out[sid] = out[sid] || { sc: 0, b: 0, tot: 0, lv: { K: [0, 0], A: [0, 0], R: [0, 0] }, tests: 0 });
    o.sc += x.score; o.b += x.base; o.tot += x.total; o.tests++;
    Object.entries(x.levels).forEach(([L, v]) => { if (o.lv[L]) { o.lv[L][0] += v.c; o.lv[L][1] += v.t; } });
  }));
  return Object.entries(out).map(([sid, o]) => ({ sid, mastery: pct(o.sc, o.tot), mastery0: pct(o.b, o.tot), tests: o.tests, levels: Object.fromEntries(Object.entries(o.lv).filter(([, v]) => v[1]).map(([L, v]) => [L, pct(v[0], v[1])])) }));
}
A.progSave = () => guard(async () => {
  const rows = yearLevels(); if (!rows.length) throw { message: T("لا توجد نتائج اختبارات لهذه السنة بعد.", "No test results this year yet.") };
  const ind = await noutPerStudent().catch(() => ({})); rows.forEach((r) => { if (ind[r.sid]) r.indicators = ind[r.sid]; });
  const r = await Store.saveProgress({ year: S.settings.year, stage: stageOf(), grade: gradeNoOf(), subject: coreOf(), rows });
  S.hist = null; render();
  if (Store.publicStats) Store.publicStats().then((p) => { if (p) S.pub = p; }).catch(() => {});
  toast(T(`حُفظ مستوى ${r.saved} طالبة في سجلهن${r.noPin ? ` (${r.noPin} بلا رقم سري لم تُحفظ)` : ""}.`, `Saved the level of ${r.saved} students${r.noPin ? ` (${r.noPin} without a PIN were skipped)` : ""}.`));
});

/* ---------- the history (loaded once, then kept) ---------- */
function histLoad(sid) {
  const key = S.role + ":" + (sid || "");
  if (S.hist && S.hist.key === key) return S.hist.rows;
  if (!S.histBusy && Store.progress) {
    S.histBusy = true;
    Store.progress(sid).then((r) => { S.hist = { key, rows: r.rows || [] }; }).catch(() => { S.hist = { key, rows: [] }; }).finally(() => { S.histBusy = false; render(); });
  }
  return null;
}
const histSort = (a, b) => STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || a.grade_no - b.grade_no || String(a.year).localeCompare(String(b.year));
const mBar = (p) => `<span class="jbar"><i class="${band(p)}" style="width:${Math.max(3, p)}%"></i><b>${fmt(p)}%</b></span>`;

/* ---------- teacher: her students' level in earlier grades, and saving this year ---------- */
function journeyTeacher() {
  if (S.role !== "teacher" || S.peek) return "";
  const rows = histLoad(), subj = coreOf(), st = stageOf(), g = gradeNoOf();
  const head = `<section class="card"><h2>${T("مستوى الطالبات عبر السنوات", "Students' level across the years")} · ${T(CORE[subj][0], CORE[subj][1])}</h2>
    <p class="muted">${T("كل معلمة تحفظ مستوى طالباتها في نهاية السنة، فيتصل سجل الطالبة من الصف الأول حتى آخر صف في المرحلة، وتعرف كل معلمة جديدة من أين تبدأ طالباتها. يُحفظ الإتقان بالنسب فقط، ويُربط بالطالبة عبر رقمها السري المشفّر.", "Each teacher saves her students' level at the end of the year, so a student's record runs from the first grade to the last of the stage, and every new teacher knows where her students start. Only percentages are stored, linked to the student through her encrypted PIN.")}</p>
    <div class="row wrap"><button class="btn" data-act="progSave">${T(`حفظ مستوى طالباتي لهذه السنة (${gradeLabel(st, g)} · ${S.settings.year || ""})`, `Save my students' level for this year (${gradeLabel(st, g)} · ${S.settings.year || ""})`)}</button><a class="btn ghost sm" href="#school">${T("تعديل الصف والمادة", "Change grade and subject")}</a></div>`;
  if (rows == null) return head + `<p class="muted">${T("جارٍ تحميل السجل…", "Loading the record…")}</p></section>`;
  const list = rows.filter((r) => r.subject === subj);
  if (!list.length) return head + `<p class="note">${T("لا يوجد سجل سابق بعد. يظهر هنا مستوى طالباتك في الصفوف السابقة حين تحفظه معلماتهن على إتقان، ويبدأ سجلّهن من هذه السنة حين تحفظينه.", "No earlier record yet. Your students' level in earlier grades appears here when their teachers save it on Itqan; their record starts this year when you save it.")}</p></section>`;
  const steps = {}; list.forEach((r) => { const k = r.stage + ":" + r.grade_no; (steps[k] = steps[k] || { stage: r.stage, n: r.grade_no, v: [], lv: { K: [], A: [], R: [] }, sids: new Set() }); steps[k].v.push(+r.mastery); steps[k].sids.add(r.sid); Object.entries(r.levels || {}).forEach(([L, v]) => steps[k].lv[L] && steps[k].lv[L].push(+v)); });
  const avg = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);
  const ordered = Object.values(steps).sort((a, b) => STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || a.n - b.n);
  const per = {}; list.slice().sort(histSort).forEach((r) => (per[r.sid] = per[r.sid] || []).push(r));
  const drops = Object.entries(per).map(([sid, h]) => { const a = h[h.length - 2], b = h[h.length - 1]; return a && b ? { sid, d: +b.mastery - +a.mastery, a, b } : null; }).filter((x) => x && x.d <= -10).sort((x, y) => x.d - y.d);
  return head + `<div class="scroll"><table class="tbl"><thead><tr><th>${T("الصف", "Grade")}</th><th>${T("طالبات لهن سجل", "Students with a record")}</th><th>${T("متوسط الإتقان", "Mean mastery")}</th><th>${T("المعرفة", "Knowing")}</th><th>${T("التطبيق", "Applying")}</th><th>${T("الاستدلال", "Reasoning")}</th><th>${T("يقود إلى", "Leads to")}</th></tr></thead><tbody>
    ${ordered.map((s) => `<tr><td>${gradeLabel(s.stage, s.n)}</td><td class="num">${s.sids.size}</td><td>${mBar(avg(s.v))}</td>${["K", "A", "R"].map((L) => `<td class="num">${avg(s.lv[L]) == null ? "—" : fmt(avg(s.lv[L])) + "%"}</td>`).join("")}<td>${natMilestone(s.stage, s.n, subj) || "—"}</td></tr>`).join("")}
  </tbody></table></div>
  ${drops.length ? `<h3>${T("تراجع مستواها عن الصف السابق (10 نقاط فأكثر)", "Dropped 10 points or more since the previous grade")}</h3><ul class="ew">${drops.slice(0, 20).map((x) => { const s = stu(x.sid); return s ? `<li class="${x.d <= -20 ? "high" : "mid"}"><div><strong>${nm(s)} <small class="muted">${esc(s.cls)}</small></strong><span>${gradeLabel(x.a.stage, x.a.grade_no)} ${fmt(+x.a.mastery)}% ← ${gradeLabel(x.b.stage, x.b.grade_no)} ${fmt(+x.b.mastery)}%</span></div></li>` : ""; }).join("")}</ul>` : ""}
  </section>`;
}
const _natCard0 = natCard;
natCard = function () { return _natCard0() + journeyTeacher(); };

/* ---------- student and parent: "my path towards mastery" ---------- */
function journeyStudent() {
  const sid = S.sid; if (!sid) return "";
  const rows = histLoad(S.role === "teacher" ? undefined : sid);
  const mine = rows == null ? null : rows.filter((r) => r.sid === sid);
  const now = yearLevels().find((r) => r.sid === sid), st = stageOf(), g = gradeNoOf(), subj = coreOf();
  const bySubj = {}; (mine || []).slice().sort(histSort).forEach((r) => (bySubj[r.subject] = bySubj[r.subject] || []).push(r));
  if (now && !(bySubj[subj] || []).some((r) => r.stage === st && r.grade_no === g)) (bySubj[subj] = bySubj[subj] || []).push({ stage: st, grade_no: g, mastery: now.mastery, levels: now.levels, live: true });
  const subjects = Object.keys(bySubj);
  return `<section class="card"><h2>${T("رحلتي نحو الإتقان عبر السنوات", "My path to mastery across the years")}</h2>
    <p class="muted">${T("مستواكِ في كل صف، من الصف الأول حتى آخر صف في المرحلة. كل صف تُتقنين مهاراته يقرّبكِ من الدرجات العليا في الاختبارات الوطنية.", "Your level in each grade, from the first to the last grade of the stage. Every grade whose skills you master brings you closer to top scores in the national tests.")}</p>
    ${mine == null ? `<p class="muted">${T("جارٍ التحميل…", "Loading…")}</p>` : !subjects.length ? `<p class="muted">${T("يبدأ سجلّكِ حين تحفظ معلمتكِ مستواكِ لهذه السنة.", "Your record starts when your teacher saves your level for this year.")}</p>` : subjects.map((k) => `<h3>${T(CORE[k] ? CORE[k][0] : k, CORE[k] ? CORE[k][1] : k)}</h3>
      <div class="journey">${bySubj[k].map((r) => { const ms = natMilestone(r.stage, r.grade_no, k); return `<div class="jstep${r.live ? " live" : ""}"><span class="jlab">${gradeLabel(r.stage, r.grade_no)}${r.live ? ` <small>${T("(هذه السنة)", "(this year)")}</small>` : ""}</span>${mBar(+r.mastery)}${ms ? `<span class="chip ok">${T("يقود إلى", "Leads to")} ${ms}</span>` : ""}</div>`; }).join("")}</div>`).join("")}
  </section>`;
}
const _vPortal0 = vPortal;
vPortal = function () { return _vPortal0() + journeyStudent(); };
