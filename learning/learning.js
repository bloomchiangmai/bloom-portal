// Parents' portal: learning (Ronnie, 24 Dec 2026). The weekly update, the term report, and the meeting with the coach.
// The database function my_learning returns only this family's children, lines, reports and meetings, and the times that are still free.
// Loaded by dashboard.html after views.js, news/news.js and absences/absences.js (classic script; uses sb, newsEsc, newsLinks, schoolDay).
let myLearning = null, learningFailed = false, learnPick = {}, learnSaid = '';
const LEARN_WAYS = { bloom: 'At Bloom', video: 'Video call' };

async function loadPortalLearning(){
  const { data, error } = await sb.rpc('my_learning');
  learningFailed = !!error;
  myLearning = data || { kids: [], weeks: [], reports: [], slots: [], meetings: [] };
}
const learnDate = (d, o) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(d.slice(0, 4) === schoolDay().slice(0, 4) ? {} : { year: 'numeric' }), ...o });
const learnFull = d => learnDate(d, { weekday: 'long' });
const learnKid = id => myLearning.kids.find(k => k.id === id);
const learnLine = (w, id) => (w.lines.find(l => l.student === id) || {}).line || '';
// The children a week is about: those with a line, and those in that class.
const learnWeekKids = w => myLearning.kids.filter(k => k.class === w.class || learnLine(w, k.id));
const learnSlots = k => myLearning.slots.filter(s => !s.groups || s.groups.includes(k.class));
const learnMeeting = id => myLearning.meetings.find(m => m.student === id);

function learnWeekItem(w){
  const said = learnWeekKids(w).map(k => learnLine(w, k.id) && `<span class="learn-said"><b>${newsEsc(k.name)}</b> ${newsEsc(learnLine(w, k.id))}</span>`).filter(Boolean).join('');
  return `<a class="learn-item" href="#week/${w.id}"><span class="learn-text"><strong>Week of ${learnDate(w.week)}${myLearning.kids.length > 1 ? ', ' + newsEsc(w.class) : ''}</strong>${said || `<span class="learn-said">${newsEsc(w.note.slice(0, 110))}${w.note.length > 110 ? '…' : ''}</span>`}${w.draft ? '<span class="news-meta">Draft, test family only</span>' : ''}</span>${w.opened ? '' : '<span class="news-tag news-pin">New</span>'}<span class="trip-go" aria-hidden="true">›</span></a>`;
}
const learnReportItem = r => `<a class="learn-item" href="#report/${r.id}"><span class="learn-text"><strong>${newsEsc(learnKid(r.student).name)}, ${newsEsc(r.term)}</strong><span class="learn-said">Term report</span></span>${r.opened ? '' : '<span class="news-tag news-pin">New</span>'}<span class="trip-go" aria-hidden="true">›</span></a>`;
function learnMeetItem(k){
  const m = learnMeeting(k.id);
  if(m) return `<a class="learn-item" href="#meeting/${k.id}"><span class="learn-text"><strong>${newsEsc(k.name)}: meeting with ${newsEsc(m.coach)}</strong><span class="learn-said">${learnFull(m.day)}, ${m.starts.slice(0, 5)}, ${LEARN_WAYS[m.way].toLowerCase()}</span></span><span class="trip-go" aria-hidden="true">›</span></a>`;
  return learnSlots(k).length ? `<a class="learn-item" href="#meeting/${k.id}"><span class="learn-text"><strong>Meet ${newsEsc(k.name)}'s coach</strong><span class="learn-said">Please choose a time</span></span><span class="trip-go" aria-hidden="true">›</span></a>` : '';
}
function renderLearnHome(){
  const top = document.getElementById('learnTodo'), box = document.getElementById('learnHome'), L = myLearning;
  top.innerHTML = L.reports.filter(r => !r.opened).map(r => `<a class="trip-alert" href="#report/${r.id}"><b>${newsEsc(learnKid(r.student).name)}'s report is ready</b><span>${newsEsc(r.term)}</span><span class="trip-alert-go">Read the report</span></a>`).join('');
  if(learningFailed){ box.innerHTML = '<div class="card"><h2>Learning</h2><p class="news-meta">We could not load this. Please refresh the page.</p></div>'; return; }
  // The newest week of each class the children are in.
  const weeks = [...new Set(L.weeks.map(w => w.class))].map(c => L.weeks.find(w => w.class === c)).slice(0, 3), meets = L.kids.map(learnMeetItem).join('');
  box.innerHTML = weeks.length || L.reports.length || meets ? `<div class="card"><div class="news-head"><h2>Learning</h2><a class="news-link" href="#learning">See all</a></div>${meets}${weeks.map(learnWeekItem).join('')}</div>` : L.kids.length ? '<div class="card"><div class="news-head"><h2>Learning</h2><a class="news-link" href="#learning">Open</a></div><p class="news-meta">Weekly updates and term reports will show here.</p></div>' : '';
}
const learnShow = html => { document.getElementById('learnPage').innerHTML = html; };
function renderLearnList(){
  const L = myLearning, part = (t, h) => h ? `<h2 class="abs-h2">${t}</h2>${h}` : '';
  learnShow(`<a class="news-link" href="#">Back</a><h1>Learning</h1>${part('Meetings', L.kids.map(learnMeetItem).join(''))}${part('Term reports', L.reports.map(learnReportItem).join(''))}${part('Weekly updates', L.weeks.map(learnWeekItem).join(''))}
    ${L.weeks.length || L.reports.length || L.slots.length || L.meetings.length ? '' : `<p class="news-meta">${learningFailed ? 'We could not load this. Please refresh the page.' : 'Nothing here yet.'}</p>`}`);
}
function renderLearnWeek(w){
  const said = learnWeekKids(w).filter(k => learnLine(w, k.id)).map(k => `<div class="learn-kid"><b>${newsEsc(k.name)}</b><span>${newsEsc(learnLine(w, k.id))}</span></div>`).join('');
  learnShow(`<a class="news-link" href="#learning">Back to learning</a><h1>Week of ${learnDate(w.week)}</h1><p class="news-meta">${newsEsc(w.class)}${w.by ? ', from ' + newsEsc(w.by) : ''}${w.draft ? '. Draft, test family only' : ''}</p>${said}
    <h2 class="abs-h2">What the class did</h2><div class="news-body">${newsLinks(newsEsc(w.note))}</div>${w.next ? `<h2 class="abs-h2">Next week</h2><div class="news-body">${newsLinks(newsEsc(w.next))}</div>` : ''}`);
}
function renderLearnReport(r){
  const k = learnKid(r.student), fact = (n, l) => `<span><b>${n}</b>${l}</span>`;
  learnShow(`<a class="news-link learn-noprint" href="#learning">Back to learning</a><h1>${newsEsc(k.name)}</h1><p class="news-meta">Bloom Chiangmai, ${newsEsc(r.term)} report${r.by ? ', from ' + newsEsc(r.by) : ''}</p>
    ${r.in != null ? `<div class="learn-facts">${fact(r.in, 'days here')}${fact(r.away, 'days away')}${fact(r.late, 'days late')}</div>` : ''}
    ${[['Academic development', r.academic], ['Personal growth', r.growth], ['Goals for next term', r.goals]].map(([t, x]) => `<h2 class="abs-h2">${t}</h2><div class="news-body">${newsEsc(x)}</div>`).join('')}
    <button type="button" class="abs-btn learn-noprint" onclick="window.print()">Print or save as PDF</button>`);
}
function renderLearnMeeting(k){
  const m = learnMeeting(k.id), slots = learnSlots(k), days = [...new Set(slots.map(s => s.day))];
  const said = learnSaid; learnSaid = '';
  const head = `<a class="news-link" href="#learning">Back to learning</a><h1>Meet ${newsEsc(k.name)}'s coach</h1>${said ? `<div class="abs-ok" role="status">${said}</div>` : ''}`;
  if(m){ learnShow(`${head}<div class="trip-facts"><div class="trip-row"><span>Day</span><span>${learnFull(m.day)}</span></div><div class="trip-row"><span>Time</span><span>${m.starts.slice(0, 5)}, ${m.minutes} minutes</span></div><div class="trip-row"><span>With</span><span>${newsEsc(m.coach)}</span></div><div class="trip-row"><span>Where</span><span>${LEARN_WAYS[m.way]}</span></div></div>
      ${m.way === 'video' ? '<p class="news-meta">The school sends you the video link on LINE.</p>' : ''}<p class="error-msg" id="learnErr" role="alert"></p><button type="button" class="learn-quiet" onclick="cancelLearnMeeting('${m.id}', '${k.id}', this)">Cancel this meeting</button>`); return; }
  if(!slots.length){ learnShow(`${head}<p class="news-meta">There are no free times now. Please ask the school on LINE.</p>`); return; }
  if(learnPick.kid !== k.id || !slots.some(s => s.id === learnPick.slot)) learnPick = { kid: k.id, slot: '', way: learnPick.kid === k.id ? learnPick.way : '' };
  const btn = (on, label, code) => `<button type="button" class="${on ? 'on' : ''}" aria-pressed="${on}" onclick="${code}; renderLearnMeeting(learnKid('${k.id}'))">${label}</button>`;
  learnShow(`${head}${days.map(d => `<div class="trip-q learn-day">${learnFull(d)}</div>${[...new Set(slots.filter(s => s.day === d).map(s => s.coach))].map(c => `<p class="news-meta learn-coach">${newsEsc(c)}, ${slots.find(s => s.day === d && s.coach === c).minutes} minutes</p><div class="trip-yn learn-times">${slots.filter(s => s.day === d && s.coach === c).map(s => btn(learnPick.slot === s.id, s.starts.slice(0, 5), `learnPick.slot = '${s.id}'`)).join('')}</div>`).join('')}`).join('')}
    <div class="trip-q learn-day">Where</div><div class="trip-yn">${Object.entries(LEARN_WAYS).map(([v, l]) => btn(learnPick.way === v, l, `learnPick.way = '${v}'`)).join('')}</div>
    <p class="error-msg" id="learnErr" role="alert"></p><button type="button" class="abs-btn learn-send" onclick="bookLearnMeeting('${k.id}', this)">Book this time</button>`);
}
async function learnDo(call, btn, kid, said){
  const err = document.getElementById('learnErr'); btn.disabled = true;
  let bad; try { bad = (await call).error; } catch(e){ bad = e; }
  const text = bad && (bad.code === 'P0001' ? bad.message : 'We could not save this. Please try again, or tell the school on LINE.');
  if(!bad || bad.code === 'P0001') await loadPortalLearning(); // a taken time disappears from the list
  if(location.hash !== '#meeting/' + kid) return;
  if(bad && bad.code !== 'P0001'){ btn.disabled = false; err.textContent = text; return; }
  learnSaid = bad ? '' : said; renderLearnMeeting(learnKid(kid));
  const again = document.getElementById('learnErr'); if(bad && again){ again.textContent = text; again.scrollIntoView({ block: 'center' }); } else window.scrollTo(0, 0);
}
function bookLearnMeeting(kid, btn){
  const err = document.getElementById('learnErr');
  err.textContent = !learnPick.slot ? 'Please choose a time.' : !learnPick.way ? 'Please choose where to meet.' : '';
  if(!err.textContent) return learnDo(sb.rpc('book_meeting', { p_slot: learnPick.slot, p_student: kid, p_way: learnPick.way }), btn, kid, '<strong>Booked.</strong> See you then.');
}
function cancelLearnMeeting(id, kid, btn){
  if(!btn.dataset.sure){ btn.dataset.sure = '1'; btn.textContent = 'Yes, cancel it'; setTimeout(() => { if(btn.isConnected && !btn.disabled){ delete btn.dataset.sure; btn.textContent = 'Cancel this meeting'; } }, 10000); return; }
  return learnDo(sb.rpc('cancel_meeting', { p_booking: id }), btn, kid, '<strong>Cancelled.</strong> You can choose another time.');
}
async function markLearnOpen(x){
  if(x.opened) return;
  x.opened = true;
  const { error } = await sb.rpc('open_learning', { p_item: x.id });
  if(error){ x.opened = false; console.log('learning opening not saved', error.message); }
}
addPortalView({
  page: 'learnPage', pattern: /^#(learning|(week|report|meeting)\/([0-9a-f-]{36}))$/, home: renderLearnHome,
  show(m){
    const id = m[3], w = m[2] === 'week' && myLearning.weeks.find(x => x.id === id), r = m[2] === 'report' && myLearning.reports.find(x => x.id === id), k = m[2] === 'meeting' && learnKid(id);
    if(w){ renderLearnWeek(w); markLearnOpen(w); } else if(r){ renderLearnReport(r); markLearnOpen(r); } else if(k) renderLearnMeeting(k); else renderLearnList();
  }
});
