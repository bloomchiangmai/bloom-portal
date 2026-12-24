// Parents' portal: trips and events (Ronnie, 24 Dec 2026).
// The database function my_trips returns what this family may see, with its own children and answers. Saving goes through
// open_trip and answer_trip, which refuse other children, a passed answer day and details that have changed.
// Loaded by dashboard.html after views.js, news/news.js and absences/absences.js (classic script; uses sb, newsEsc, newsLinks, schoolDay).
let portalTrips = [], tripsFailed = false, tripPicks = {}, tripSaved = '';

async function loadPortalTrips(){
  const { data, error } = await sb.rpc('my_trips');
  tripsFailed = !!error;
  portalTrips = data || [];
}
const tripDay = d => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(d.slice(0, 4) === schoolDay().slice(0, 4) ? {} : { year: 'numeric' }) });
const tripHours = t => !t.starts ? '' : t.ends ? `${t.starts.slice(0, 5)} to ${t.ends.slice(0, 5)}` : t.starts.slice(0, 5);
const tripSaid = a => a && a.answer && a.answer !== 'none' ? a.answer : '';
const tripDone = t => t.kind === 'info' || (t.kind === 'rsvp' ? !!tripSaid(t.family_answer) : t.kids.every(tripSaid));
const tripAhead = () => portalTrips.filter(t => t.day >= schoolDay());
const tripOpen = t => !t.cancelled && t.kind !== 'info' && t.answer_by >= schoolDay() && t.day >= schoolDay();
const tripNames = kids => kids.map(k => k.name).join(', ').replace(/, ([^,]*)$/, ' and $1');

function tripWord(t){
  if(t.cancelled) return 'Cancelled';
  if(t.kind === 'info') return '';
  if(!tripDone(t)) return tripOpen(t) ? (t.asked_again ? 'Please answer again' : 'Please answer') : 'Not answered';
  if(t.kind === 'rsvp') return tripSaid(t.family_answer) === 'yes' ? 'You are coming' : 'You are not coming';
  const yes = t.kids.filter(k => tripSaid(k) === 'yes');
  return yes.length ? `${tripNames(yes)} may go` : 'Not going';
}
function tripItem(t){
  const todo = tripOpen(t) && !tripDone(t), word = tripWord(t);
  return `<a class="trip-item${t.cancelled ? ' is-off' : ''}" href="#trip/${t.trip_id}"><span class="trip-date"><b>${Number(t.day.slice(8))}</b><span>${new Date(t.day + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short' })}</span></span>
    <span class="trip-text"><strong>${newsEsc(t.title)}</strong><span class="news-meta">${newsEsc([tripDay(t.day), tripHours(t)].filter(Boolean).join(', '))}${t.is_draft ? ' · Draft, test family only' : ''}</span>${word ? `<span class="trip-word${todo || t.cancelled ? ' is-todo' : t.kind !== 'info' && !tripDone(t) ? ' is-late' : ''}">${newsEsc(word)}</span>` : ''}</span><span class="trip-go" aria-hidden="true">›</span></a>`;
}
function renderTripHome(){
  const todo = tripAhead().filter(t => tripOpen(t) && !tripDone(t)), ahead = tripAhead(), top = document.getElementById('tripTodo'), box = document.getElementById('tripHome');
  top.innerHTML = todo.map(t => `<a class="trip-alert" href="#trip/${t.trip_id}"><b>${newsEsc(t.title)}</b><span>${newsEsc(tripDay(t.day))}. ${t.asked_again ? 'The details have changed. ' : ''}${t.kind === 'trip' ? `May ${newsEsc(tripNames(t.kids))} go?` : 'Will you come?'} Please answer by ${newsEsc(tripDay(t.answer_by))}.</span><span class="trip-alert-go">Read and answer</span></a>`).join('');
  if(tripsFailed){ box.innerHTML = '<div class="card"><h2>Trips and events</h2><p class="news-meta">We could not load this. Please refresh the page.</p></div>'; return; }
  box.innerHTML = portalTrips.length ? `<div class="card"><div class="news-head"><h2>Trips and events</h2><a class="news-link" href="#trips">See all</a></div>${ahead.slice(0, 3).map(tripItem).join('') || '<p class="news-meta">Nothing coming up.</p>'}</div>` : '<div class="card"><div class="news-head"><h2>Trips and events</h2><a class="news-link" href="#trips">Open</a></div><p class="news-meta">Nothing coming up.</p></div>';
}
function renderTripList(){
  const ahead = tripAhead(), before = portalTrips.filter(t => t.day < schoolDay()).reverse();
  document.getElementById('tripPage').innerHTML = `<a class="news-link" href="#">Back</a><h1>Trips and events</h1>
    ${ahead.map(tripItem).join('') || `<p class="news-meta">${tripsFailed ? 'We could not load this. Please refresh the page.' : 'Nothing coming up.'}</p>`}
    ${before.length ? `<h2 class="abs-h2">Past</h2>${before.map(tripItem).join('')}` : ''}`;
}

function renderPortalTrip(t){
  const open = tripOpen(t), row = (a, b) => b ? `<div class="trip-row"><span>${a}</span><span>${newsEsc(b)}</span></div>` : '';
  tripPicks = t.kind === 'rsvp' ? { family: tripSaid(t.family_answer) } : Object.fromEntries(t.kids.map(k => [k.id, tripSaid(k)]));
  const note = t.kind === 'rsvp' ? (t.family_answer || {}).note : (t.kids.find(k => k.note) || {}).note, done = tripDone(t);
  const said = done && t.kind !== 'info' ? `<div class="abs-ok" role="status">${tripSaved ? '<strong>Thank you.</strong> ' : ''}${t.kind === 'rsvp' ? newsEsc(tripWord(t)) : t.kids.map(k => `${newsEsc(k.name)} ${tripSaid(k) === 'yes' ? 'may go' : 'is not going'}`).join(', ')}.</div>` : '';
  tripSaved = '';
  document.getElementById('tripPage').innerHTML = `<a class="news-link" href="#trips">Back to trips and events</a><h1>${newsEsc(t.title)}</h1>
    ${t.is_draft ? '<p class="news-meta">Draft, test family only</p>' : ''}
    ${t.cancelled ? `<div class="trip-off"><strong>This is cancelled.</strong> ${newsEsc(t.cancelled_why || '')}</div>` : ''}
    ${open && t.asked_again && !done ? '<div class="trip-off"><strong>The details have changed.</strong> Please read them and answer again.</div>' : ''}${t.cancelled ? '' : said}
    <div class="trip-facts">${row('Day', tripDay(t.day))}${row('Time', tripHours(t))}${row('Where', t.place)}${row('With', t.coaches)}${row('Bring', t.bring)}${row('Cost', t.extra_cost ? '฿' + t.extra_cost.toLocaleString('en-US') + (t.kind === 'trip' ? ' for each child' : ' for each person') : t.kind === 'trip' ? 'In your yearly trip fee' : '')}</div>
    ${t.details ? `<div class="news-body">${newsLinks(newsEsc(t.details))}</div>` : ''}
    ${open ? `<div class="trip-form"><div id="tripAsks"></div><label class="abs-q" for="tripNote">Anything we should know that day? (optional)</label><textarea id="tripNote" rows="2" maxlength="500" placeholder="For example: gets car sick">${newsEsc(note || '')}</textarea>
        <p class="error-msg" id="tripErr" role="alert"></p><button type="button" class="abs-btn" id="tripSend">${done ? 'Change my answer' : 'Send my answer'}</button><p class="news-meta">You can change it until ${newsEsc(tripDay(t.answer_by))}.</p></div>`
      : t.kind !== 'info' && !t.cancelled && t.day >= schoolDay() ? '<p class="news-meta">The last day to answer has passed. To change something, please tell the school on LINE.</p>' : ''}`;
  if(open){ drawTripAsks(t); document.getElementById('tripSend').onclick = () => sendTripAnswer(t); }
}
function drawTripAsks(t){
  const asks = t.kind === 'rsvp' ? [['family', 'Will you come?']] : t.kids.map(k => [k.id, `May ${k.name} go on this trip?`]);
  document.getElementById('tripAsks').innerHTML = asks.map(([id, q]) => `<div class="trip-ask" role="group" aria-labelledby="tq${id}"><div class="trip-q" id="tq${id}">${newsEsc(q)}</div><div class="trip-yn">${[['yes', 'Yes'], ['no', 'No']].map(([v, l]) => `<button type="button" class="${tripPicks[id] === v ? 'on' : ''}" aria-pressed="${tripPicks[id] === v}" data-id="${id}" data-v="${v}">${l}</button>`).join('')}</div></div>`).join('');
  document.querySelectorAll('#tripAsks button').forEach(b => { b.onclick = () => { tripPicks[b.dataset.id] = b.dataset.v; document.getElementById('tripErr').textContent = ''; drawTripAsks(t); const at = document.querySelector(`#tripAsks [data-id="${b.dataset.id}"][data-v="${b.dataset.v}"]`); if(at) at.focus({ preventScroll: true }); }; });
}
async function sendTripAnswer(t){
  const err = document.getElementById('tripErr'), btn = document.getElementById('tripSend'), left = t.kind === 'rsvp' ? (tripPicks.family ? '' : 'Please choose yes or no.') : (t.kids.filter(k => !tripPicks[k.id]).map(k => `Please choose yes or no for ${k.name}.`)[0] || '');
  err.textContent = left;
  if(left) return;
  btn.disabled = true;
  let bad; try { bad = (await sb.rpc('answer_trip', { p_trip: t.trip_id, p_round: t.round, p_answers: tripPicks, p_note: document.getElementById('tripNote').value })).error; } catch(e){ bad = e; }
  if(bad){ btn.disabled = false; err.textContent = bad.code === 'P0001' ? bad.message : 'We could not send this. Please try again, or tell the school on LINE.'; return; }
  tripSaved = '1';
  await loadPortalTrips();
  if(location.hash !== '#trip/' + t.trip_id) return;
  const now = portalTrips.find(x => x.trip_id === t.trip_id);
  if(now) renderPortalTrip(now); else location.hash = '#trips';
  window.scrollTo(0, 0);
}
async function markTripOpen(t){
  if(t.opened) return;
  t.opened = true;
  const { error } = await sb.rpc('open_trip', { p_trip: t.trip_id });
  if(error){ t.opened = false; console.log('trip opening not saved', error.message); }
}
addPortalView({
  page: 'tripPage', pattern: /^#trip(?:s|\/([0-9a-f-]{36}))$/, home: renderTripHome,
  show(m){
    const t = m[1] ? portalTrips.find(x => x.trip_id === m[1]) : null;
    if(t){ renderPortalTrip(t); markTripOpen(t); } else renderTripList();
  }
});
