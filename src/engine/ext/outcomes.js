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
  "كيفيه كيف متعلقه اشكال شكل ثلاثه عدد يعدد مستخدما بعد قبل مصاحبه حدوث يحدث اثناء نتيجه نتائج مقصود المقصود تكوين تكون ربط يربط " +
  "بناء معلومات بيانات مرتبطه مرتبط تحليل يحلل ينظم تنظيم حركه مواقع موقع علميه علمي ظواهر ظاهره تصنيف يصنف مجموعات مجموعه تشابه").split(" ").map(arNorm));
const stem = (w) => w.replace(/^(وال|بال|كال|فال|لل|ال|و)/, "").replace(/(ات|ان|ين|ون|يه|ه|ي)$/, "");
const toks = (s) => arNorm(s).split(/[^ء-ي0-9]+/).map((w) => w.replace(/^(وال|بال|كال|فال|ال|و)/, "")).filter((w) => w.length >= 3 && !STOP.has(w)).map(stem).filter((w) => w.length >= 3);
/** The science field of a skill's chapter, or of an indicator's domain (life / physical / earth and space). */
const FIELD = [[/الحياة|الحي|الخلي|الوراث|المخلوق|النبات|الحيوان|جسم|البيئ|التكاثر|الجين/, "life"], [/الأرض|البراك|الزلاز|الصفائح|الفلك|الفضاء|الطقس|المناخ|الصخور|الكون|الشمس|القمر|الكواكب/, "earth"], [/الذر|الجدول|العناصر|المادة|المواد|الطاقة|الحركة|القو|الكهرب|المغناط|الضوء|الصوت|التفاعل|الفيزيائ|الكيميائ|الحرارة/, "phys"]];
const fieldOf = (txt) => (FIELD.find(([rx]) => rx.test(String(txt || ""))) || [, ""])[1];
/** A matcher for one set of indicators: rare shared words weigh more; in science a skill only matches its own field. */
function makeMatcher(rows, subj, skills) {
  const all = rows.flatMap((o) => o.indicators.map((t) => ({ t, f: subj === "science" ? fieldOf(o.domain) : "" })));
  const df = {}; all.forEach((x) => new Set(toks(x.t)).forEach((w) => (df[w] = (df[w] || 0) + 1)));
  const N = all.length, idf = (w) => Math.log((N + 1) / ((df[w] || 0) + 1));
  const sk = (skills || S.skills).map((s) => ({ s, w: [...new Set(toks(s.name))], f: subj === "science" ? fieldOf(s.ch) : "" }));
  return (ind, field) => {
    const a = new Set(toks(ind)); if (!a.size) return [];
    return sk.filter((x) => subj !== "science" || (x.f && x.f === field)).map((x) => {
      const sh = x.w.filter((w) => a.has(w)), score = sh.reduce((q, w) => q + idf(w), 0), rare = sh.some((w) => w.length >= 4 && (df[w] || 0) <= 4);
      return { s: x.s, sh, score, ok: subj === "science" ? rare && score >= 3.4 : sh.length >= 2 && rare && score >= 6 };
    }).filter((x) => x.ok).sort((p, q) => q.score - p.score).slice(0, 3).map((x) => x.s);
  };
}
function skillMastery() {
  const out = {};
  testsSorted().filter((t) => t.results && Object.keys(t.results).length).slice().reverse().forEach((t) => groupStats(t).skills.forEach((o) => (out[o.id] = o.pct)));
  return out;
}
/** skill id -> student id -> mastery % (latest test that has the skill, after improvement). */
function skillByStudent() {
  const out = {};
  testsSorted().filter((t) => t.results && Object.keys(t.results).length).slice().reverse().forEach((t) => Object.keys(t.results).forEach((sid) => { const x = studentStats(t, sid); if (x) x.skills.forEach((o) => ((out[o.id] = out[o.id] || {})[sid] = o.pct)); }));
  return out;
}
/** The skills my students were tested on (measurement only uses these, so every view gives the same figures). */
const testedSkills = () => { const ids = new Set(testsSorted().filter((t) => t.results && Object.keys(t.results).length).flatMap((t) => t.qs.map((q) => q.skill))); return S.skills.filter((x) => ids.has(x.id)); };
const masteryLine = () => (S.settings.kpi && S.settings.kpi.crit) || 80;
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
  const match = mine ? makeMatcher(data.filter((o) => o.grade === c.target && o.subject === pick), pick) : null, manual = S.settings.nafesLinks || {};
  const rows = data.filter((o) => o.grade === c.target && o.subject === pick).map((o) => ({ ...o, _links: o.indicators.map((ind, i) => { if (!mine) return []; const m = manual[indKey(o, i)]; return m ? m.map((id) => sk(id)).filter(Boolean) : match(ind, fieldOf(o.domain)); }) }));
  const bySt = mine ? skillByStudent() : {}, line = masteryLine(), matchT = mine ? makeMatcher(data.filter((o) => o.grade === c.target && o.subject === pick), pick, testedSkills()) : null;
  /** an indicator's mastery: each student's mean over its tested skills; who is below the mastery line */
  const indStat = (o, i) => {
    const k0 = indKey(o, i), ids = (manual[k0] || matchT(o.indicators[i], fieldOf(o.domain)).map((x) => x.id)).filter((id) => bySt[id]); if (!ids.length) return null;
    const per = {}; ids.forEach((id) => Object.entries(bySt[id]).forEach(([sid, p]) => (per[sid] = per[sid] || []).push(p)));
    const vals = Object.entries(per).map(([sid, a]) => ({ sid, p: a.reduce((x, y) => x + y, 0) / a.length }));
    return { mean: Math.round((vals.reduce((x, v) => x + v.p, 0) / vals.length) * 10) / 10, below: vals.filter((v) => v.p < line).sort((x, y) => x.p - y.p), above: vals.filter((v) => v.p >= line).sort((x, y) => y.p - x.p), n: vals.length, per: Object.fromEntries(vals.map((v) => [v.sid, v.p])) };
  };
  if (mine) { const autoKeys = []; rows.forEach((o) => o.indicators.forEach((_, i) => { if (o._links[i].some((sk1) => mast[sk1.id] != null)) autoKeys.push(indKey(o, i)); })); if (JSON.stringify(autoKeys) !== JSON.stringify(S.settings.nafesAuto || [])) { S.settings.nafesAuto = autoKeys; clearTimeout(noutSaveT); noutSaveT = setTimeout(() => guard(() => save.settings()), 1500); } }
  const showAll = c.tested || !mine || S.ui.noutAll;
  const total = rows.reduce((a, o) => a + o.indicators.length, 0), done = mine ? rows.reduce((a, o) => a + o.indicators.filter((_, i) => isCovered(o, i)).length, 0) : 0;
  const groups = {}; rows.forEach((o) => { const k = o.domain + (o.subdomain ? " · " + o.subdomain : ""); (groups[k] = groups[k] || []).push(o); });
  const indRow = (o, i, ind) => {
    const k = indKey(o, i), auto = o._links[i].some((s) => mast[s.id] != null), on = !!cov[k];
    const prev = byKey[k] ? [...byKey[k]].sort().map((n) => `<span class="chip ok">${T("أُخذ في", "covered in")} ${gradeLabel(c.st, n)}</span>`).join("") : "";
    const st1 = mine ? indStat(o, i) : null;
    const who = (list) => `<ul class="plain">${list.map((v) => { const s1 = stu(v.sid); return s1 ? `<li>${nm(s1)} <small class="muted">${esc(s1.cls)} · ${fmt(Math.round(v.p))}%</small></li>` : ""; }).join("")}</ul>`;
    const stat = st1 ? `<span class="nstat"><span class="chip ${st1.mean >= line ? "ok" : st1.mean >= 50 ? "tm" : "bad"}">${T("إتقان المؤشر", "Indicator mastery")} ${fmt(st1.mean)}%</span>
      <details class="nbelow"><summary>${T(`أتقنّه ${st1.above.length} · لم يتقنّه ${st1.below.length} (من ${st1.n} طالبة)`, `Mastered: ${st1.above.length} · not yet: ${st1.below.length} (of ${st1.n})`)}</summary>
        <div class="nlists"><div><h5 class="lowc">${T("لم يتقنّه", "Not mastered yet")} (${st1.below.length})</h5>${st1.below.length ? who(st1.below) + `<button class="btn sm" data-act="noutTask" data-k="${esc(k)}">${T(`مهمة أدائية لهن حتى الإتقان (${st1.below.length})`, `Performance task for them until mastery (${st1.below.length})`)}</button>` : `<p class="muted small">${T("لا أحد.", "None.")}</p>`}</div>
        <div><h5 class="okc">${T("أتقنّه", "Mastered")} (${st1.above.length})</h5>${st1.above.length ? who(st1.above) : `<p class="muted small">${T("لا أحد بعد.", "None yet.")}</p>`}</div></div></details></span>` : "";
    const linkBtn = mine ? `<button class="lnk" data-act="noutLink" data-k="${esc(k)}">${o._links[i].length ? T("تعديل الربط", "Edit link") : T("ربط مهارة", "Link a skill")}</button>` : "";
    return `<li class="nind ${on || auto ? "done" : ""}">${mine ? `<label class="chk"><input type="checkbox" data-chg="noutTick" data-k="${esc(k)}" ${on ? "checked" : ""}> </label>` : ""}<span>${esc(ind)}${prev ? `<span class="nlinks">${prev}</span>` : ""}${o._links[i].length ? `<span class="nlinks">${o._links[i].map((s) => `<span class="chip ${mast[s.id] == null ? "" : mast[s.id] >= 80 ? "ok" : mast[s.id] >= 50 ? "tm" : "bad"}" title="${T("مهارة من مهاراتك", "One of your skills")}">${esc(s.name)}${mast[s.id] != null ? ` · ${fmt(mast[s.id])}%` : ` · ${T("لم تُختبر", "not tested")}`}</span>`).join("")}</span>` : ""}${stat}${linkBtn}</span></li>`;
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
      ${belowCard(rows, indStat)}
      ${c.st !== "secondary" && gradeNoOf() > 1 ? stageTrack(rows, indStat) : ""}
      ${stageBlock(c, before, byKey, rows)}
      <p class="muted small">${T("يُعدّ المؤشر مأخوذًا إذا علّمتِه، أو إذا ارتبط بمهارة من مهاراتك اختُبرت طالباتك فيها (يظهر اسمها تحته مع نسبة الإتقان). الربط اقتراح من تشابه الكلمات.", "An indicator counts as covered when you tick it, or when it matches one of your skills your students were tested on (shown under it with the mastery). The match is a suggestion based on shared words.")}</p>` : `<p class="note">${T("هذه نواتج مادة أخرى في صفك، للاطلاع. تتابع معلمتها ما تم أخذه منها.", "These are another subject's outcomes in your grade, for reference. Its teacher follows what has been covered.")}</p>`}
    ${!c.tested && mine ? `<div class="row wrap"><button class="btn sm ${S.ui.noutAll ? "ghost" : ""}" data-act="noutAll" data-v="0">${T("ما تم أخذه في مادتي", "What my subject covered")}</button><button class="btn sm ${S.ui.noutAll ? "" : "ghost"}" data-act="noutAll" data-v="1">${T(`كل نواتج ${NOUT_GRADE[c.target][0]}`, `All ${NOUT_GRADE[c.target][1]} outcomes`)}</button></div>` : ""}
    </section>
    <section class="card">${(() => { const M = mine ? noutMeasure() : measureFor({ subj: pick, target: c.target, tests: [], links: {} }); return (mine ? expectedCard(M, c) + readiness(M, c) : "") + `<h3>${T("خريطة نافس", "The Nafes map")} <small class="muted">· ${T("اضغطي أي بطاقة لتفاصيلها", "tap any tile for its details")}</small></h3>` + nafesMap(M, c, cov, mine); })()}
      <details class="sheet"><summary>${T("القائمة التفصيلية لكل النواتج والمؤشرات", "The detailed list of all outcomes and indicators")}</summary>${body || `<p class="muted">${T("لم يُؤخذ شيء بعد من هذه النواتج. علّمي المؤشرات التي غطّتها مادتك، أو اعرضي كل النواتج.", "Nothing covered yet. Tick the indicators your subject covered, or show all outcomes.")}</p>`}</details></section>`;
}
/** Every student in every measured indicator: mastered or not, with the percentage; plus the summary. */
function belowCard(rows, indStat) {
  const meas = []; rows.forEach((o) => o.indicators.forEach((t, i) => { const st = indStat(o, i); if (st) meas.push({ o, i, t, st }); }));
  if (!meas.length) return `<p class="note">${T("لا يوجد بعد مؤشر مربوط بمهارة اختُبرت فيها طالباتك. اربطي مهاراتك بالمؤشرات من زر «ربط مهارة» تحت كل مؤشر، فتظهر نسبة الإتقان والمتقنات وغير المتقنات.", "No indicator is linked yet to a skill your students were tested on. Link your skills with the “Link a skill” button under each indicator to see the mastery, who mastered and who has not.")}</p>`;
  const line = masteryLine(), sids = [...new Set(meas.flatMap((m) => Object.keys(m.st.per)))];
  const people = sids.map((sid) => { const ps = meas.map((m) => m.st.per[sid]).filter((v) => v != null); return { s: stu(sid), ps, mean: ps.reduce((a, b) => a + b, 0) / ps.length, ok: ps.filter((v) => v >= line).length, no: ps.filter((v) => v < line).length }; })
    .filter((x) => x.s).sort((a, b) => arSort(a.s.cls, b.s.cls) || (a.s.no || 0) - (b.s.no || 0));
  const notAll = people.filter((x) => x.no).length, filt = S.ui.noutOnly === "no" ? people.filter((x) => x.no) : S.ui.noutOnly === "ok" ? people.filter((x) => !x.no) : people;
  const mean = Math.round((meas.reduce((a, m) => a + m.st.mean, 0) / meas.length) * 10) / 10;
  const cell = (v) => (v == null ? `<td class="num muted">—</td>` : `<td class="num"><span class="chip ${v >= line ? "ok" : v >= 50 ? "tm" : "bad"}">${fmt(Math.round(v))}</span></td>`);
  return `<div class="nstage"><div class="hd"><h3>${T("الطالبات في مؤشرات نافس المقيسة", "Students in the measured Nafes indicators")}</h3><button class="btn sm ghost" data-act="noutXlsx">${IC.dl} ${T("تنزيل Excel", "Download Excel")}</button></div>
    <div class="grid4"><div class="tile"><b>${meas.length}</b><span>${T("مؤشرًا مقيسًا بمهاراتك", "indicators measured by your skills")}</span></div><div class="tile"><b>${fmt(mean)}%</b><span>${T("متوسط إتقانها", "their mean mastery")}</span></div><div class="tile"><b class="okc">${people.length - notAll}</b><span>${T("طالبة أتقنت كل المؤشرات المقيسة", "students who mastered all of them")}</span></div><div class="tile"><b class="${notAll ? "lowc" : ""}">${notAll}</b><span>${T(`طالبة لم تتقن مؤشرًا واحدًا على الأقل (أقل من ${line}%)`, `students below ${line}% in at least one`)}</span></div></div>
    <div class="row wrap">${[["all", T("كل الطالبات", "All students")], ["no", T("غير المتقنات فقط", "Not mastered only")], ["ok", T("المتقنات فقط", "Mastered only")]].map(([k, l]) => `<button class="btn sm ${(S.ui.noutOnly || "all") === k ? "" : "ghost"}" data-act="noutOnly" data-k="${k}">${l}</button>`).join("")}</div>
    <div class="scroll nmatrix"><table class="tbl"><thead><tr><th>${T("الطالبة", "Student")}</th><th>${T("الفصل", "Class")}</th>${meas.map((m) => `<th title="${esc(m.t)}"><bdi dir="ltr">${esc(m.o.code)}</bdi><small>${T("مؤشر", "ind.")} ${m.i + 1}</small></th>`).join("")}<th>${T("المتوسط", "Mean")}</th><th>${T("أتقنت", "Mastered")}</th><th>${T("لم تتقن", "Not yet")}</th><th></th></tr></thead><tbody>
      ${filt.map((x) => `<tr><td>${nm(x.s)}</td><td>${esc(x.s.cls)}</td>${meas.map((m) => cell(m.st.per[x.s.id])).join("")}<td class="num"><b>${fmt(Math.round(x.mean))}%</b></td><td class="num okc">${x.ok}</td><td class="num ${x.no ? "lowc" : ""}">${x.no}</td><td>${x.no ? `<button class="lnk" data-act="noutOne" data-s="${x.s.id}">${T("نشاط لها", "Activity for her")}</button>` : ""}</td></tr>`).join("")}
    </tbody></table></div>
    <p class="muted small">${T(`أخضر: متقنة (${line}% فأكثر) · أصفر: 50% إلى أقل من ${line}% · أحمر: أقل من 50%. مرّري المؤشر على رمز العمود لقراءة نصه.`, `Green: mastered (${line}%+) · yellow: 50% to under ${line}% · red: under 50%. Hover a column code to read the indicator.`)}</p></div>`;
}
/** Each student's mastery in every measured Nafes indicator of my subject (for the saved year record). */
async function noutPerStudent() {
  if (!NOUT) { try { const m = await import("@/data/nafes-outcomes.json"); NOUT = m.default || m; } catch (e) { return {}; } }
  const c = noutCtx(); if (!c.subj || !c.target) return {};
  const rows0 = NOUT.filter((o) => o.grade === c.target && o.subject === c.subj), match = makeMatcher(rows0, c.subj, testedSkills()), manual = S.settings.nafesLinks || {}, bySt = skillByStudent(), out = {};
  rows0.forEach((o) => o.indicators.forEach((t, i) => {
    const k = indKey(o, i), ids = (manual[k] || match(t, fieldOf(o.domain)).map((x) => x.id)).filter((id) => bySt[id]); if (!ids.length) return;
    const per = {}; ids.forEach((id) => Object.entries(bySt[id]).forEach(([sid, p]) => (per[sid] = per[sid] || []).push(p)));
    Object.entries(per).forEach(([sid, a]) => ((out[sid] = out[sid] || {})[k] = Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10));
  }));
  return out;
}
/** Following the students through the stage: their Nafes-indicator mastery in each grade (saved records + this year). */
function stageTrack(rows, indStat) {
  const c = noutCtx(), line = masteryLine(), hist = histLoad(), subj = coreOf(), g = gradeNoOf();
  if (hist == null) return `<div class="nstage"><p class="muted">${T("جارٍ تحميل سجل المرحلة…", "Loading the stage record…")}</p></div>`;
  const grades = Array.from({ length: g }, (_, i) => i + 1);
  // this year, live
  const now = {}; rows.forEach((o) => o.indicators.forEach((_, i) => { const st = indStat(o, i); if (!st) return; Object.entries(st.per).forEach(([sid, p]) => ((now[sid] = now[sid] || {})[indKey(o, i)] = p)); }));
  const past = {}; hist.filter((r) => r.subject === subj && r.stage === c.st && r.grade_no < g).forEach((r) => ((past[r.sid] = past[r.sid] || {})[r.grade_no] = r));
  const sum = (m) => { const v = Object.values(m || {}); return v.length ? { mean: v.reduce((a, b) => a + b, 0) / v.length, no: v.filter((x) => x < line).length, n: v.length } : null; };
  const sids = [...new Set([...Object.keys(now), ...Object.keys(past)])].map(stu).filter(Boolean).sort((a, b) => arSort(a.cls, b.cls) || (a.no || 0) - (b.no || 0));
  const anyPast = Object.keys(past).length;
  const cell = (x) => (!x ? `<td class="num muted">—</td>` : `<td class="num"><span class="chip ${x.mean >= line ? "ok" : x.mean >= 50 ? "tm" : "bad"}">${fmt(Math.round(x.mean))}%</span>${x.no ? `<small class="muted"> · ${T("لم تتقن", "not yet")} ${x.no}</small>` : ""}</td>`);
  const rowsHtml = sids.map((s) => {
    const per = grades.map((n) => (n === g ? sum(now[s.id]) : past[s.id] && past[s.id][n] ? (Object.keys(past[s.id][n].indicators || {}).length ? sum(past[s.id][n].indicators) : { mean: +past[s.id][n].mastery, no: 0, n: 0 }) : null));
    const have = per.filter(Boolean), d = have.length >= 2 ? Math.round(have[have.length - 1].mean - have[0].mean) : null;
    return `<tr><td>${nm(s)}</td><td>${esc(s.cls)}</td>${per.map(cell).join("")}<td class="num">${d == null ? "—" : `<b class="${d >= 0 ? "okc" : "lowc"}" dir="ltr">${d >= 0 ? "+" : ""}${d}</b>`}</td></tr>`;
  });
  return `<div class="nstage"><h3>${T("تتبع الطالبات عبر المرحلة", "Following the students through the stage")}</h3>
    <p class="muted small">${T(`إتقان كل طالبة في مؤشرات نافس المقيسة في كل صف من صفوف المرحلة حتى ${NOUT_GRADE[c.target][0]}. الصفوف السابقة من سجل المستوى الذي تحفظه معلماتها في نهاية كل سنة (مع إتقان المؤشرات)، وهذا الصف من نتائجك الآن.`, `Each student's mastery in the measured Nafes indicators in every grade of the stage up to ${NOUT_GRADE[c.target][1]}. Earlier grades come from the level record her teachers save at the end of each year (with the indicators); this grade is live.`)}</p>
    ${!anyPast ? `<p class="note">${T("لا يوجد سجل لصفوف سابقة بعد. حين تحفظ معلمة كل صف «مستوى طالباتي لهذه السنة» في نهاية العام، يمتلئ هذا الجدول سنة بعد سنة. احفظي مستوى طالباتك أنتِ أيضًا من «الرئيسية» حتى تجده معلمة الصف التالي.", "No record of earlier grades yet. When each grade's teacher saves “my students' level for this year” at the end of the year, this table fills year after year. Save your students' level too (Home page) so the next grade's teacher finds it.")}</p>` : ""}
    <div class="scroll nmatrix"><table class="tbl"><thead><tr><th>${T("الطالبة", "Student")}</th><th>${T("الفصل", "Class")}</th>${grades.map((n) => `<th>${gradeLabel(c.st, n)}${n === g ? `<small>${T("هذه السنة", "this year")}</small>` : ""}</th>`).join("")}<th>${T("التغير", "Change")}</th></tr></thead><tbody>${rowsHtml.join("")}</tbody></table></div></div>`;
}
A.noutOnly = (el) => { S.ui.noutOnly = el.dataset.k; render(); };
A.noutXlsx = () => guard(async () => {
  if (!window.XLSX) throw { message: T("مكتبة إكسل لم تُحمَّل. تحققي من الاتصال.", "The Excel library did not load.") };
  const c = noutCtx(), subj = c.subj, data = NOUT || [], rows0 = data.filter((o) => o.grade === c.target && o.subject === subj), match = makeMatcher(rows0, subj, testedSkills()), manual = S.settings.nafesLinks || {}, bySt = skillByStudent(), line = masteryLine();
  const meas = [];
  rows0.forEach((o) => o.indicators.forEach((t, i) => {
    const k = indKey(o, i), ids = (manual[k] || match(t, fieldOf(o.domain)).map((x) => x.id)).filter((id) => bySt[id]); if (!ids.length) return;
    const per = {}; ids.forEach((id) => Object.entries(bySt[id]).forEach(([sid, p]) => (per[sid] = per[sid] || []).push(p)));
    meas.push({ o, i, t, per: Object.fromEntries(Object.entries(per).map(([sid, a]) => [sid, a.reduce((x, y) => x + y, 0) / a.length])) });
  }));
  if (!meas.length) throw { message: T("لا توجد مؤشرات مقيسة بعد.", "No measured indicators yet.") };
  const sids = [...new Set(meas.flatMap((m) => Object.keys(m.per)))].map(stu).filter(Boolean).sort((a, b) => arSort(a.cls, b.cls) || (a.no || 0) - (b.no || 0));
  const head = ["الطالبة", "الفصل", ...meas.map((m) => `${m.o.code} (${m.i + 1})`), "المتوسط", "أتقنت", "لم تتقن"];
  const body = sids.map((s) => { const ps = meas.map((m) => m.per[s.id]); const v = ps.filter((x) => x != null); return [s.name, s.cls, ...ps.map((x) => (x == null ? "" : Math.round(x))), Math.round(v.reduce((a, b) => a + b, 0) / (v.length || 1)), v.filter((x) => x >= line).length, v.filter((x) => x < line).length]; });
  const key = [["الرمز", "رقم المؤشر", "نص المؤشر"], ...meas.map((m) => [m.o.code, m.i + 1, m.t])];
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
  const ws = XLSX.utils.aoa_to_sheet([head, ...body]); ws["!views"] = [{ RTL: true }]; ws["!cols"] = [{ wch: 36 }, { wch: 8 }, ...meas.map(() => ({ wch: 12 })), { wch: 9 }, { wch: 8 }, { wch: 8 }];
  const ws2 = XLSX.utils.aoa_to_sheet(key); ws2["!views"] = [{ RTL: true }]; ws2["!cols"] = [{ wch: 14 }, { wch: 10 }, { wch: 90 }];
  XLSX.utils.book_append_sheet(wb, ws, "الطالبات والمؤشرات"); XLSX.utils.book_append_sheet(wb, ws2, "نصوص المؤشرات");
  await saveBlob(new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `إتقان مؤشرات نافس – ${S.settings.subject || ""} – ${S.settings.grade || ""}.xlsx`);
}, T("الملف جاهز.", "File ready."));
/** Remediation straight from an indicator: a performance task, in the indicator's skills, for the students below the line. */
A.noutTask = (el) => {
  const k = el.dataset.k, [code, i] = k.split("#"), o = (NOUT || []).find((x) => (x.id || x.code) === code); if (!o) return;
  const manual = (S.settings.nafesLinks || {})[k], c = noutCtx();
  const ids = (manual || makeMatcher((NOUT || []).filter((x) => x.grade === o.grade && x.subject === o.subject), o.subject, testedSkills())(o.indicators[+i], fieldOf(o.domain)).map((x) => x.id)).filter((id) => sk(id));
  const bySt = skillByStudent(), line = masteryLine(), per = {};
  ids.forEach((id) => Object.entries(bySt[id] || {}).forEach(([sid, p]) => (per[sid] = per[sid] || []).push(p)));
  const below = Object.entries(per).filter(([, a]) => a.reduce((x, y) => x + y, 0) / a.length < line).map(([sid]) => sid);
  if (!ids.length || !below.length) return toast(T("لا توجد طالبات دون الإتقان في هذا المؤشر.", "No student is below mastery in this indicator."));
  const d0 = tsDefault(ids);
  TSD = { kind: "picked", cls: "", group: 0, mastery: line, skills: ids, picked: below, allSkills: true, ...d0,
    personal: Object.fromEntries(below.map((sid) => [sid, T(`إتقانكِ الآن في هذا المؤشر: ${Math.round(per[sid].reduce((x, y) => x + y, 0) / per[sid].length)}%، والمطلوب ${line}%.`, `Your mastery now: ${Math.round(per[sid].reduce((x, y) => x + y, 0) / per[sid].length)}%; the target is ${line}%.`)])),
    desc: d0.desc + "\n\n" + T(`مؤشر نافس (${NOUT_GRADE[c.target || o.grade][0]}): ${o.indicators[+i]}`, `Nafes indicator: ${o.indicators[+i]}`) };
  modal(tsForm(), true);
};
A.noutBelowAll = () => { S.ui.noutBelowAll = true; render(); };
/** The teacher links an indicator to her skills by hand (this replaces the automatic suggestion for that indicator). */
A.noutLink = (el) => {
  const k = el.dataset.k, cur = new Set(((S.settings.nafesLinks || {})[k]) || []), chs = [...new Set(S.skills.map((s) => s.ch))];
  const [code, i] = k.split("#"), o = (NOUT || []).find((x) => (x.id || x.code) === code), ind = o ? o.indicators[+i] : "";
  const auto = [...document.querySelectorAll(`[data-act="noutLink"][data-k="${CSS.escape(k)}"]`)].length && cur.size === 0 && !(S.settings.nafesLinks || {})[k];
  modal(`<h3>${T("ربط المؤشر بمهاراتك", "Link the indicator to your skills")}</h3><p class="muted">${esc(ind)}</p>
    <div class="nlinkpick">${chs.map((ch) => `<fieldset class="chips"><legend>${esc(ch)}</legend>${S.skills.filter((s) => s.ch === ch).map((s) => `<label><input type="checkbox" value="${esc(s.id)}" ${cur.has(s.id) ? "checked" : ""}> ${esc(s.name)}</label>`).join("")}</fieldset>`).join("")}</div>
    ${auto ? `<p class="muted small">${T("هذا المؤشر مربوط الآن باقتراح تلقائي. الحفظ هنا يستبدل الاقتراح باختيارك.", "This indicator now has an automatic suggestion. Saving here replaces it with your choice.")}</p>` : ""}
    <div class="row end"><button class="lnk" data-act="noutLinkAuto" data-k="${esc(k)}">${T("العودة إلى الاقتراح التلقائي", "Back to the automatic suggestion")}</button><button class="btn ghost" data-act="close">${T("إلغاء", "Cancel")}</button><button class="btn" data-act="noutLinkSave" data-k="${esc(k)}">${T("حفظ", "Save")}</button></div>`, true);
};
A.noutLinkSave = (el) => guard(async () => { const ids = [...document.querySelectorAll("#modal .nlinkpick input:checked")].map((x) => x.value); (S.settings.nafesLinks = S.settings.nafesLinks || {})[el.dataset.k] = ids; await save.settings(); A.close(); render(); }, T("حُفظ الربط.", "Link saved."));
A.noutLinkAuto = (el) => guard(async () => { if (S.settings.nafesLinks) delete S.settings.nafesLinks[el.dataset.k]; await save.settings(); A.close(); render(); });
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
