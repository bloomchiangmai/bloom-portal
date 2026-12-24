// Parents' portal: report an absence (Ronnie, 24 Dec 2026).
// Everything is saved by the database functions report_absence, change_absence and cancel_absence, which check that the
// child belongs to this family. A parent can change or cancel up to and including the first day away.
// Loaded by dashboard.html after views.js and news/news.js (classic script; uses sb and newsEsc).
const ABSENCE_REASONS = [['sick', 'Sick or fever'], ['appointment', "Doctor's appointment"], ['travel', 'Family travel'], ['emergency', 'Family emergency'], ['other', 'Other']];
let portalAbsences = [], absenceKids = [], absencesFailed = false, absenceSent = '';
let absenceForm = null; // { id, kids, when, start, end, reason }
let absenceStart = '';

// The school's day, whatever time zone the parent is in.
const schoolDay = (add = 0) => new Date(Date.now() + add * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
const absenceEnd = a => a.date_end || a.date_start;
function absenceDays(a){
  // The year shows only when it is not this year.
  const f = d => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(d.slice(0, 4) === schoolDay().slice(0, 4) ? {} : { year: 'numeric' }) });
  if(absenceEnd(a) !== a.date_start) return `${f(a.date_start)} to ${f(absenceEnd(a))}`;
  return a.date_start === schoolDay() ? 'Today' : a.date_start === schoolDay(1) ? 'Tomorrow' : f(a.date_start);
}

async function loadPortalAbsences(){
  const [reports, kids] = await Promise.all([
    sb.from('bloom_absence_reports').select('*').eq('family_id', window._currentFamilyId).order('date_start', { ascending: false }).limit(60),
    sb.from('students').select('id, first_name').eq('family_id', window._currentFamilyId).or('status.eq.enrolled,student_id_code.like.TEST*').order('first_name')
  ]);
  absencesFailed = !!(reports.error || kids.error);
  portalAbsences = reports.data || [];
  absenceKids = kids.data || [];
}

function absenceCard(a){
  const off = a.status === 'cancelled', seen = a.status === 'acknowledged';
  const kid = absenceKids.find(k => k.id === a.student_id);
  const label = (ABSENCE_REASONS.find(r => r[0] === a.reason_type) || [0, a.reason_type])[1];
  const open = !off && a.date_start >= schoolDay();
  return `<div class="abs-card${off ? ' is-off' : ''}">
    <div class="abs-top"><strong>${newsEsc(kid ? kid.first_name : a.learner_name)}</strong><span class="news-tag ${seen ? 'news-pin' : 'abs-sent'}">${off ? 'Cancelled' : ['line', 'phone', 'in_person'].includes(a.source) ? 'Added by the school' : seen ? 'School has seen it' : 'Sent'}</span></div>
    <div class="abs-what">${absenceDays(a)}<br>${newsEsc(label)}${a.reason_note ? ': ' + newsEsc(a.reason_note) : ''}</div>
    ${open ? `<div class="abs-acts"><a class="news-link" href="#absence/${a.id}">Change</a><button type="button" class="abs-link" onclick="cancelAbsence('${a.id}', this)">Cancel</button></div>` : ''}
    <p class="error-msg abs-err"></p></div>`;
}
const absencesAhead = () => portalAbsences.filter(a => absenceEnd(a) >= schoolDay() && a.status !== 'cancelled').sort((a, b) => a.date_start.localeCompare(b.date_start));

function renderAbsenceHome(){
  const box = document.getElementById('absenceHome');
  if(absencesFailed){ box.innerHTML = '<div class="card"><h2>Away from school</h2><p class="news-meta">We could not load this. Please refresh the page, or tell the school on LINE.</p></div>'; return; }
  if(!absenceKids.length){ box.innerHTML = ''; return; }
  box.innerHTML = `<div class="card"><div class="news-head"><h2>Away from school</h2>${portalAbsences.length ? '<a class="news-link" href="#absences">See all</a>' : ''}</div>
    ${absencesAhead().slice(0, 3).map(absenceCard).join('')}<a class="abs-btn" href="#absence">Report an absence</a></div>`;
}

function renderAbsenceList(){
  const ahead = absencesAhead(), before = portalAbsences.filter(a => !ahead.includes(a));
  document.getElementById('absencePage').innerHTML = `<a class="news-link" href="#">Back</a><h1>Away from school</h1>
    ${absenceSent ? `<div class="abs-ok" role="status">${absenceSent}</div>` : ''}
    <h2 class="abs-h2">Coming up</h2>${ahead.map(absenceCard).join('') || '<p class="news-meta">Nothing coming up.</p>'}
    ${before.length ? `<h2 class="abs-h2">Earlier and cancelled</h2>${before.map(absenceCard).join('')}` : ''}
    <a class="abs-btn" href="#absence">${portalAbsences.length ? 'Report another' : 'Report an absence'}</a>`;
  absenceSent = '';
}

function openAbsenceForm(id){
  const a = id ? portalAbsences.find(x => x.id === id && x.status !== 'cancelled' && x.date_start >= schoolDay()) : null;
  if((id && !a) || !absenceKids.length || absencesFailed) return renderAbsenceList();
  absenceForm = a ? { id: a.id, kids: [a.student_id], when: 'dates', start: a.date_start, end: absenceEnd(a), reason: a.reason_type }
    : { id: null, kids: absenceKids.length === 1 ? [absenceKids[0].id] : [], when: 'today', start: schoolDay(), end: schoolDay(), reason: '' };
  document.getElementById('absencePage').innerHTML = `<a class="news-link" href="${a ? '#absences' : '#'}">Back</a><h1>${a ? 'Change an absence' : 'Report an absence'}</h1>
    <div class="card abs-form">
      <div role="group" aria-labelledby="absQ1"><div class="abs-q" id="absQ1">Who is away?</div><div class="abs-chips" id="absKids"></div></div>
      <div role="group" aria-labelledby="absQ2"><div class="abs-q" id="absQ2">When?</div><div class="abs-chips" id="absWhen"></div>
        <div class="abs-dates" id="absDates"><label for="absStart">First day<input type="date" id="absStart" min="${schoolDay()}" value="${absenceForm.start}"></label><label for="absEnd">Last day<input type="date" id="absEnd" min="${schoolDay()}" value="${absenceForm.end}"></label></div></div>
      <div role="group" aria-labelledby="absQ3"><div class="abs-q" id="absQ3">Why?</div><div class="abs-chips" id="absWhy"></div></div>
      <div><label class="abs-q" for="absNote" id="absNoteLbl"></label><textarea id="absNote" rows="3" maxlength="1000">${newsEsc(a && a.reason_note || '')}</textarea></div>
      <p class="error-msg" id="absErr" role="alert"></p>
      <button type="button" class="abs-btn" id="absSend" onclick="sendAbsence()">${a ? 'Save changes' : 'Send to school'}</button>
    </div>`;
  const s = document.getElementById('absStart'), e = document.getElementById('absEnd');
  s.onchange = () => { e.min = s.value || schoolDay(); if(e.value < s.value) e.value = s.value; };
  drawAbsenceChips();
}
function drawAbsenceChips(){
  const f = absenceForm;
  document.getElementById('absErr').textContent = '';
  const chips = (id, list, on, fn) => { document.getElementById(id).innerHTML = list.map(([v, t]) => `<button type="button" class="abs-chip${on(v) ? ' on' : ''}" aria-pressed="${on(v)}" onclick="${fn}('${v}')">${newsEsc(t)}</button>`).join(''); };
  chips('absKids', (f.id ? absenceKids.filter(k => f.kids.includes(k.id)) : absenceKids).map(k => [k.id, k.first_name]), v => f.kids.includes(v), 'pickAbsenceKid');
  chips('absWhen', [['today', 'Today'], ['tomorrow', 'Tomorrow'], ['dates', 'Pick dates']], v => f.when === v, 'pickAbsenceWhen');
  chips('absWhy', ABSENCE_REASONS, v => f.reason === v, 'pickAbsenceWhy');
  document.getElementById('absDates').style.display = f.when === 'dates' ? 'grid' : 'none';
  document.getElementById('absNoteLbl').textContent = f.reason === 'other' ? 'Please tell us the reason' : 'Anything else? (optional)';
}
function pickAbsenceKid(id){ const f = absenceForm; if(f.id) return; f.kids = f.kids.includes(id) ? f.kids.filter(x => x !== id) : [...f.kids, id]; drawAbsenceChips(); }
function pickAbsenceWhen(v){ absenceForm.when = v; drawAbsenceChips(); }
function pickAbsenceWhy(v){ absenceForm.reason = v; drawAbsenceChips(); }

async function sendAbsence(){
  const f = absenceForm, err = document.getElementById('absErr'), btn = document.getElementById('absSend');
  const start = f.when === 'today' ? schoolDay() : f.when === 'tomorrow' ? schoolDay(1) : document.getElementById('absStart').value;
  const end = f.when === 'dates' ? document.getElementById('absEnd').value || start : start;
  const note = document.getElementById('absNote').value.trim();
  err.textContent = !f.kids.length ? 'Please choose your child.' : !start ? 'Please choose the first day away.' : end < start ? 'The last day is before the first day.'
    : !f.reason ? 'Please choose a reason.' : f.reason === 'other' && !note ? 'Please add a short note about the reason.' : '';
  if(err.textContent) return;
  btn.disabled = true;
  try {
    const when = { p_start: start, p_end: end, p_reason: f.reason, p_note: note || null };
    const { error } = f.id ? await sb.rpc('change_absence', { p_id: f.id, ...when }) : await sb.rpc('report_absence', { p_students: f.kids, ...when });
    if(error) throw error;
    absenceSent = f.id ? '<strong>Changed.</strong> The school will see the new details.' : '<strong>Sent.</strong> You can see here when the school has read it.';
    await loadPortalAbsences();
    absenceForm = null;
    location.hash = '#absences';
  } catch(e){
    // P0001 = a message written for parents by our own function; anything else is technical.
    err.textContent = e && e.code === 'P0001' ? e.message : 'We could not send this. Please try again, or tell the school on LINE.';
    btn.disabled = false;
  }
}

// First tap asks, second tap cancels.
async function cancelAbsence(id, btn){
  if(!btn.dataset.sure){
    btn.dataset.sure = '1'; btn.textContent = 'Yes, cancel it';
    setTimeout(() => { if(btn.isConnected){ delete btn.dataset.sure; btn.textContent = 'Cancel'; } }, 10000);
    return;
  }
  btn.disabled = true;
  const { error } = await sb.rpc('cancel_absence', { p_id: id });
  if(error){ btn.disabled = false; btn.closest('.abs-card').querySelector('.abs-err').textContent = error.code === 'P0001' ? error.message : 'We could not cancel this. Please try again.'; return; }
  absenceSent = '<strong>Cancelled.</strong> The school will see that your child is coming.';
  await loadPortalAbsences();
  if(location.hash === '#absences') renderAbsenceList(); else location.hash = '#absences';
}

// Something chosen or typed that is not sent yet.
const absenceKey = () => { const v = id => (document.getElementById(id) || {}).value || ''; return JSON.stringify([absenceForm.kids, absenceForm.when, absenceForm.reason, v('absStart'), v('absEnd'), v('absNote').trim()]); };
const absenceDirty = () => !!absenceForm && !!document.getElementById('absSend') && absenceKey() !== absenceStart;
window.addEventListener('beforeunload', e => { if(portalView && portalView.page === 'absencePage' && absenceDirty()) e.preventDefault(); });

addPortalView({
  page: 'absencePage', pattern: /^#absence(s|\/([0-9a-f-]{36}))?$/, home: renderAbsenceHome, dirty: absenceDirty, forget(){ absenceForm = null; },
  show(m){ if(m[1] === 's'){ absenceForm = null; renderAbsenceList(); } else { openAbsenceForm(m[2]); if(absenceForm) absenceStart = absenceKey(); } }
});
