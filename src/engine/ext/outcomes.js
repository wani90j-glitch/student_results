/* ===== Nafes learning outcomes and indicators on the teacher's page =====
 * Source: the national-tests learning-outcomes document (reading, maths, natural sciences) for the tested grades:
 * 3rd primary, 6th primary and 3rd intermediate.
 *  - A teacher of a tested grade sees every outcome of her grade (all three subjects, her own subject first and marked),
 *    and follows which indicators she has taught.
 *  - A teacher of another grade (1st-2nd, 4th-5th primary; 1st-2nd intermediate) sees the outcomes of the tested grade
 *    her grade builds towards, in her subject, filtered to what she has covered (or all, on request).
 * "Covered" = marked by the teacher, or linked to one of her skills that has been tested. */
const NOUT_SUBJ = { reading: ["القراءة", "Reading"], math: ["الرياضيات", "Maths"], science: ["العلوم الطبيعية", "Natural sciences"] };
const NOUT_GRADE = { 3: ["الثالث الابتدائي", "3rd primary"], 6: ["السادس الابتدائي", "6th primary"], 9: ["الثالث المتوسط", "3rd intermediate"] };
let NOUT = null, NOUT_BUSY = false;
function noutLoad() {
  if (NOUT || NOUT_BUSY) return NOUT;
  NOUT_BUSY = true;
  import("@/data/nafes-outcomes.json").then((m) => { NOUT = m.default || m; }).catch(() => { NOUT = []; }).finally(() => { NOUT_BUSY = false; if (route() === "nafes") render(); });
  return null;
}
/** The teacher's subject in the document's terms, her tested grade (3, 6 or 9) and whether she teaches it now. */
function noutCtx() {
  const st = stageOf(), g = gradeNoOf(), core = coreOf();
  const subj = { reading: "reading", arabic: "reading", math: "math", science: "science" }[core] || null;
  const myGrade = st === "primary" ? g : st === "intermediate" ? 6 + g : null;
  // the first tested grade at or after hers that has outcomes in her subject (science is not tested in 3rd primary)
  const has = (gr) => !NOUT || NOUT.some((o) => o.grade === gr && o.subject === subj);
  const target = myGrade == null ? null : [3, 6, 9].find((gr) => gr >= myGrade && (st !== "primary" || gr <= 6) && has(gr)) || null;
  return { st, g, subj, target, tested: target != null && myGrade === target, myLabel: gradeLabel(st, g) };
}
const indKey = (o, i) => (o.id || o.code) + "#" + i;
const arNorm = (s) => String(s || "").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
// small words and the general verbs of outcomes ("compare", "describe", "kinds"...) do not count as a match
const STOP = new Set(("في من على الى إلى عن مع او أو ثم التي الذي هذه هذا ذلك بين حول كل بعض ما لا ان أن كان يكون حسب خلال " +
  "مقارنه يقارن قارن تمييز يميز ميز انواع نوع مفهوم توضيح يوضح وصف يصف تحديد يحدد معرفه يعرف شرح يشرح اهميه مختلفه مختلف امثله مثال " +
  "واقع حياه تفسير يفسر استخدام يستخدم تطبيق يطبق ذكر يذكر تعرف يتعرف بيان يبين خصائص طريقه طرق عمليه عمليات دور تاثير علاقه العلاقه " +
  "كيفيه كيف متعلقه اشكال شكل ثلاثه عدد يعدد مستخدما بعد قبل مصاحبه حدوث يحدث اثناء نتيجه نتائج مقصود المقصود تكوين تكون ربط يربط").split(" ").map(arNorm));
const toks = (s) => arNorm(s).split(/[^ء-ي0-9]+/).map((w) => w.replace(/^(وال|بال|كال|فال|ال|و)/, "")).filter((w) => w.length >= 3 && !STOP.has(w));
/** My skills that match an indicator, by shared words (a suggestion the teacher can see; nothing is changed). */
function skillMatches(text, skills) {
  const a = new Set(toks(text)); if (!a.size) return [];
  return skills.map((s) => { const b = [...new Set(toks(s.name))]; const hit = b.filter((w) => a.has(w)).length; return { s, score: hit / Math.max(3, Math.min(a.size, b.length)) , hit }; })
    .filter((x) => x.hit >= 2 && x.score >= 0.4).sort((x, y) => y.score - x.score).slice(0, 3).map((x) => x.s);
}
function skillMastery() {
  const out = {};
  testsSorted().filter((t) => t.results && Object.keys(t.results).length).slice().reverse().forEach((t) => groupStats(t).skills.forEach((o) => (out[o.id] = o.pct)));
  return out;
}
function vNafes() {
  const c = noutCtx(), data = noutLoad();
  const head = `<section class="card"><h2>${T("نواتج التعلم في نافس", "Nafes learning outcomes")}</h2>
    <p class="muted">${T("من وثيقة نواتج التعلم للاختبارات الوطنية في القراءة والرياضيات والعلوم الطبيعية، للصفوف التي يُختبر فيها نافس: الثالث الابتدائي، والسادس الابتدائي، والثالث المتوسط.", "From the national-tests learning-outcomes document for reading, maths and natural sciences, for the grades Nafes tests: 3rd primary, 6th primary and 3rd intermediate.")}</p>`;
  if (!c.target || !c.subj) return head + `<p class="note">${T("تظهر هذه الصفحة لمعلمات القراءة (لغتي) والرياضيات والعلوم في المرحلتين الابتدائية والمتوسطة. حدّدي مرحلتك وصفك ومادتك الأساسية من «بيانات المدرسة».", "This page is for reading, maths and science teachers in primary and intermediate. Set your stage, grade and core subject on the School page.")}</p><div class="row"><a class="btn ghost sm" href="#school">${T("بيانات المدرسة", "School page")}</a></div></section>`;
  if (!data) return head + `<p class="muted">${T("جارٍ التحميل…", "Loading…")}</p></section>`;
  const cov = S.settings.nafesCov || {}, mySkills = S.skills, mast = skillMastery(), mates = noutMates();
  const myGradeNo = gradeNoOf(), before = (mates || []).filter((m) => m.gradeNo && m.gradeNo < myGradeNo);
  const byKey = {}; before.forEach((m) => (m.keys || []).forEach((k) => (byKey[k] = byKey[k] || new Set()).add(m.gradeNo)));
  const isCovered = (o, i) => !!cov[indKey(o, i)] || o._links[i].some((s) => mast[s.id] != null);
  const intro = c.tested
    ? T(`أنتِ تدرّسين <b>${c.myLabel}</b>، وهو صف يُختبر فيه نافس. تظهر هنا كل نواتج الصف في المواد الثلاث، ومادتك أولًا ومعلَّمة. علّمي كل مؤشر درّستِه لتتابعي ما تم أخذه.`, `You teach <b>${c.myLabel}</b>, a grade Nafes tests. All the grade's outcomes in the three subjects are here, yours first and marked. Tick each indicator you have taught to follow what has been covered.`)
    : T(`أنتِ تدرّسين <b>${c.myLabel}</b>. صفك يبني لاختبار نافس في <b>${NOUT_GRADE[c.target][0]}</b>. تظهر هنا نواتج ذلك الصف في مادتك، وما تم أخذه منها في مادتك هذا العام، حتى تكوني على بيّنة مما ستُختبر فيه طالباتك.`, `You teach <b>${c.myLabel}</b>. Your grade builds towards the Nafes test in <b>${NOUT_GRADE[c.target][1]}</b>. That grade's outcomes in your subject are here, with what your subject has covered this year, so you know what your students will be tested on.`);
  const subjects = c.tested ? [c.subj, ...Object.keys(NOUT_SUBJ).filter((k) => k !== c.subj)] : [c.subj];
  const pick = subjects.includes(S.ui.noutS) ? S.ui.noutS : c.subj, mine = pick === c.subj;
  const rows = data.filter((o) => o.grade === c.target && o.subject === pick).map((o) => ({ ...o, _links: o.indicators.map((ind) => (mine ? skillMatches(ind, mySkills) : [])) }));
  if (mine) { const autoKeys = []; rows.forEach((o) => o.indicators.forEach((_, i) => { if (o._links[i].some((sk1) => mast[sk1.id] != null)) autoKeys.push(indKey(o, i)); })); if (JSON.stringify(autoKeys) !== JSON.stringify(S.settings.nafesAuto || [])) { S.settings.nafesAuto = autoKeys; clearTimeout(noutSaveT); noutSaveT = setTimeout(() => guard(() => save.settings()), 1500); } }
  const showAll = c.tested || !mine || S.ui.noutAll;
  const total = rows.reduce((a, o) => a + o.indicators.length, 0), done = mine ? rows.reduce((a, o) => a + o.indicators.filter((_, i) => isCovered(o, i)).length, 0) : 0;
  const groups = {}; rows.forEach((o) => { const k = o.domain + (o.subdomain ? " · " + o.subdomain : ""); (groups[k] = groups[k] || []).push(o); });
  const indRow = (o, i, ind) => {
    const k = indKey(o, i), auto = o._links[i].some((s) => mast[s.id] != null), on = !!cov[k];
    const prev = byKey[k] ? [...byKey[k]].sort().map((n) => `<span class="chip ok">${T("أُخذ في", "covered in")} ${gradeLabel(c.st, n)}</span>`).join("") : "";
    return `<li class="nind ${on || auto ? "done" : ""}">${mine ? `<label class="chk"><input type="checkbox" data-chg="noutTick" data-k="${esc(k)}" ${on ? "checked" : ""}> </label>` : ""}<span>${esc(ind)}${prev ? `<span class="nlinks">${prev}</span>` : ""}${o._links[i].length ? `<span class="nlinks">${o._links[i].map((s) => `<span class="chip ${mast[s.id] == null ? "" : mast[s.id] >= 80 ? "ok" : mast[s.id] >= 50 ? "tm" : "bad"}" title="${T("مهارة من مهاراتك", "One of your skills")}">${esc(s.name)}${mast[s.id] != null ? ` · ${fmt(mast[s.id])}%` : ` · ${T("لم تُختبر", "not tested")}`}</span>`).join("")}</span>` : ""}</span></li>`;
  };
  const body = Object.entries(groups).map(([g, list]) => {
    const vis = list.map((o) => ({ o, idx: o.indicators.map((_, i) => i).filter((i) => showAll || isCovered(o, i)) })).filter((x) => x.idx.length);
    if (!vis.length) return "";
    const gt = list.reduce((a, o) => a + o.indicators.length, 0), gd = mine ? list.reduce((a, o) => a + o.indicators.filter((_, i) => isCovered(o, i)).length, 0) : 0;
    return `<details class="sheet nout" open><summary><b>${esc(g)}</b>${mine ? ` <span class="muted">· ${T("تم أخذه", "covered")} ${gd} ${T("من", "of")} ${gt}</span>` : ""}</summary>
      ${vis.map(({ o, idx }) => `<div class="nrow"><div class="ncode"><bdi dir="ltr">${esc(o.code)}</bdi></div><div><p class="nouttext">${esc(o.outcome)}</p><ol class="ninds">${idx.map((i) => indRow(o, i, o.indicators[i])).join("")}</ol></div></div>`).join("")}</details>`;
  }).join("");
  return head + `<p>${intro}</p>
    ${c.tested ? `<div class="row wrap">${subjects.map((k) => `<button class="btn sm ${k === pick ? "" : "ghost"}" data-act="noutS" data-k="${k}">${T(NOUT_SUBJ[k][0], NOUT_SUBJ[k][1])}${k === c.subj ? ` <small>(${T("مادتك", "your subject")})</small>` : ""}</button>`).join("")}</div>` : ""}
    ${mine ? `<div class="grid4"><div class="tile"><b>${done} / ${total}</b><span>${T("مؤشرًا تم أخذه", "indicators covered")}</span></div><div class="tile"><b>${total ? Math.round((done / total) * 100) : 0}%</b><span>${T("نسبة التغطية", "coverage")}</span></div><div class="tile"><b>${NOUT_GRADE[c.target][0]}</b><span>${T("صف الاختبار", "tested grade")}</span></div></div>
      ${stageBlock(c, before, byKey, rows)}
      <p class="muted small">${T("يُعدّ المؤشر مأخوذًا إذا علّمتِه، أو إذا ارتبط بمهارة من مهاراتك اختُبرت طالباتك فيها (يظهر اسمها تحته مع نسبة الإتقان). الربط اقتراح من تشابه الكلمات.", "An indicator counts as covered when you tick it, or when it matches one of your skills your students were tested on (shown under it with the mastery). The match is a suggestion based on shared words.")}</p>` : `<p class="note">${T("هذه نواتج مادة أخرى في صفك، للاطلاع. تتابع معلمتها ما تم أخذه منها.", "These are another subject's outcomes in your grade, for reference. Its teacher follows what has been covered.")}</p>`}
    ${!c.tested && mine ? `<div class="row wrap"><button class="btn sm ${S.ui.noutAll ? "ghost" : ""}" data-act="noutAll" data-v="0">${T("ما تم أخذه في مادتي", "What my subject covered")}</button><button class="btn sm ${S.ui.noutAll ? "" : "ghost"}" data-act="noutAll" data-v="1">${T(`كل نواتج ${NOUT_GRADE[c.target][0]}`, `All ${NOUT_GRADE[c.target][1]} outcomes`)}</button></div>` : ""}
    </section>
    <section class="card">${body || `<p class="muted">${T("لم يُؤخذ شيء بعد من هذه النواتج. علّمي المؤشرات التي غطّتها مادتك، أو اعرضي كل النواتج.", "Nothing covered yet. Tick the indicators your subject covered, or show all outcomes.")}</p>`}</section>`;
}
/** Teachers of my subject and stage in my school, with what they covered (loaded once). */
function noutMates() {
  if (S.noutMates !== undefined) return S.noutMates;
  S.noutMates = null;
  (Store.nafesCoverage ? Store.nafesCoverage() : Promise.resolve({ joined: false, teachers: [] })).then((r) => { S.noutMates = r.teachers || []; S.noutJoined = !!r.joined; }).catch(() => { S.noutMates = []; }).finally(() => { if (route() === "nafes") render(); });
  return null;
}
/** Through the stage: what earlier grades covered, and my students' level in those grades (from the year-by-year record). */
function stageBlock(c, before, byKey, rows) {
  if (gradeNoOf() <= 1 && c.st !== "primary") return "";
  const total = rows.reduce((a, o) => a + o.indicators.length, 0), prevDone = rows.reduce((a, o) => a + o.indicators.filter((_, i) => byKey[indKey(o, i)]).length, 0);
  const hist = histLoad(), subj = coreOf(), mineH = (hist || []).filter((r) => r.subject === subj && r.stage === c.st && r.grade_no < gradeNoOf());
  const steps = {}; mineH.forEach((r) => { (steps[r.grade_no] = steps[r.grade_no] || []).push(+r.mastery); });
  const avg = (a) => Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10;
  return `<div class="nstage"><h3>${T("عبر صفوف المرحلة", "Through the stage")}</h3>
    ${before.length ? `<p>${T(`غطّت معلمات الصفوف السابقة في مدرستك <b>${prevDone}</b> مؤشرًا من ${total}. يظهر تحت كل مؤشر الصف الذي أُخذ فيه.`, `Teachers of the earlier grades in your school covered <b>${prevDone}</b> of ${total} indicators. Each indicator shows the grade where it was covered.`)}</p>` : `<p class="muted">${S.noutJoined === false ? T("حين تنضمين إلى مدرستك على إتقان، يظهر هنا ما غطّته معلمات الصفوف السابقة من هذه المؤشرات.", "When you join your school on Itqan, what the earlier grades' teachers covered appears here.") : T("لا توجد بعد معلمة لهذه المادة في الصفوف السابقة على إتقان.", "No teacher of this subject in the earlier grades is on Itqan yet.")}</p>`}
    ${Object.keys(steps).length ? `<div class="grid4">${Object.keys(steps).sort().map((n) => `<div class="tile"><b>${fmt(avg(steps[n]))}%</b><span>${T("إتقان طالباتك في", "Your students' mastery in")} ${gradeLabel(c.st, +n)} (${steps[n].length})</span></div>`).join("")}</div>` : `<p class="muted small">${T("ومستوى طالباتك في الصفوف السابقة يظهر هنا من «سجل المستوى عبر السنوات» حين تحفظه معلماتهن.", "Your students' level in the earlier grades appears here from the year-by-year record once their teachers save it.")}</p>`}</div>`;
}
A.noutS = (el) => { S.ui.noutS = el.dataset.k; render(); };
A.noutAll = (el) => { S.ui.noutAll = el.dataset.v === "1"; render(); };
let noutSaveT = null;
C.noutTick = (el) => {
  const m = (S.settings.nafesCov = S.settings.nafesCov || {});
  if (el.checked) m[el.dataset.k] = today(); else delete m[el.dataset.k];
  el.closest("li").classList.toggle("done", el.checked);
  clearTimeout(noutSaveT); noutSaveT = setTimeout(() => guard(() => save.settings()), 800);
};
NAV.splice(NAV.findIndex((n) => n[0] === "quality") >= 0 ? NAV.findIndex((n) => n[0] === "quality") : NAV.length, 0, ["nafes", "نواتج نافس"]);
