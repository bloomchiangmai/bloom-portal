// Parents' portal: school policies (Ronnie, 24 Dec 2026).
// The database function my_policies returns the current version of each policy with this family's own answers. Saving goes through
// open_policy, agree_policy and choose_policy, which check the family and refuse a version that is no longer current.
// Loaded by dashboard.html after views.js, news/news.js and absences/absences.js (classic script; uses sb, newsEsc, newsLinks, newsDay, absenceKids).
let portalPolicies = [], policiesFailed = false, policySaved = '', policyPicks = {};

async function loadPortalPolicies(){
  const { data, error } = await sb.rpc('my_policies');
  policiesFailed = !!error;
  portalPolicies = data || [];
}

const policyAgreed = p => p.answers.find(a => a.answer === 'agreed');
const policyKidAnswer = (p, kid) => p.answers.filter(a => a.student === kid.id).pop();
const policyAnswered = p => p.kind === 'read' || (p.kind === 'agree' ? !!policyAgreed(p) : absenceKids.length > 0 && absenceKids.every(k => policyKidAnswer(p, k)));

function policyItem(p){
  const todo = !policyAnswered(p), fresh = p.kind === 'read' && !p.opened;
  const state = todo ? 'To do' : fresh ? (p.changed ? 'Changed' : 'New') : { agree: 'Agreed', choice: 'Answered', read: 'Read' }[p.kind];
  const what = { agree: 'Please read and agree', choice: 'Please choose yes or no', read: 'To read' }[p.kind];
  return `<a class="news-item${todo || fresh ? ' is-new' : ''}" href="#policy/${p.policy_id}"><span class="news-line"><span class="news-title">${newsEsc(p.title)}</span><span class="news-tag ${todo ? 'pol-todo' : fresh ? 'news-pin' : 'pol-done'}">${state}</span></span>
    <span class="news-meta">${todo && p.changed ? 'This has changed. ' + what + ' again' : todo || p.kind === 'read' ? what : 'Done'}${p.is_draft ? ' · Draft, test family only' : ''}</span></a>`;
}

function renderPolicyHome(){
  const todo = portalPolicies.filter(p => !policyAnswered(p)), top = document.getElementById('policyTodo'), box = document.getElementById('policyHome');
  top.innerHTML = todo.length ? `<a class="pol-alert" href="${todo.length === 1 ? '#policy/' + todo[0].policy_id : '#policies'}"><span class="news-alert-title">${todo.length === 1 ? '1 policy needs your answer' : todo.length + ' policies need your answer'}</span><span class="news-alert-go">Read and answer</span></a>` : '';
  if(policiesFailed){ box.innerHTML = '<div class="card"><h2>School policies</h2><p class="news-meta">We could not load the policies. Please refresh the page.</p></div>'; return; }
  box.innerHTML = portalPolicies.length ? `<div class="card"><h2>School policies</h2>${portalPolicies.map(policyItem).join('')}</div>` : '';
}

function renderPolicyList(){
  document.getElementById('policyPage').innerHTML = `<a class="news-link" href="#">Back</a><h1>School policies</h1>
    ${policySaved ? `<div class="abs-ok" role="status">${policySaved}</div>` : ''}
    <div class="news-list">${portalPolicies.map(policyItem).join('') || `<p class="news-meta">${policiesFailed ? 'We could not load the policies. Please refresh the page.' : 'No policies yet.'}</p>`}</div>`;
  policySaved = '';
}

function renderPolicy(p){
  const agreed = policyAgreed(p);
  let form = '';
  if(p.kind === 'agree') form = agreed
    ? `<div class="abs-ok">${agreed.source === 'paper' ? 'Signed on paper' : `Agreed by <strong>${newsEsc(agreed.name)}</strong>`} (${newsDay(agreed.at)}).</div>`
    : `<div class="card pol-form"><label class="pol-tick"><input type="checkbox" id="polTick"><span>I have read this and agree for my family.</span></label>
        <div><label class="abs-q" for="polName">Your full name</label><input type="text" id="polName" maxlength="120" autocomplete="name"></div>
        <p class="error-msg" id="polErr" role="alert"></p><button type="button" class="abs-btn" id="polSend">Agree</button></div>`;
  if(p.kind === 'choice' && !absenceKids.length) form = '<p class="error-msg">We could not load your children. Please refresh the page.</p>';
  else if(p.kind === 'choice'){
    policyPicks = {};
    absenceKids.forEach(k => { const a = policyKidAnswer(p, k); policyPicks[k.id] = a ? a.answer : ''; });
    form = `<div class="card pol-form"><div id="polKids"></div><p class="error-msg" id="polErr" role="alert"></p>
      <button type="button" class="abs-btn" id="polSend">${absenceKids.length > 1 ? 'Save my answers' : 'Save my answer'}</button><p class="news-meta">You can change your answer at any time.</p></div>`;
  }
  document.getElementById('policyPage').innerHTML = `<a class="news-link" href="#policies">Back to policies</a><h1>${newsEsc(p.title)}</h1>
    <p class="news-meta pol-version">Version ${p.version}${p.is_draft ? ' · Draft, test family only' : ', ' + newsDay(p.shown_at)}${p.changed && !(p.opened && policyAnswered(p)) ? ' · This has changed since you last read it' : ''}</p>
    <div class="news-body">${newsLinks(newsEsc(p.body))}</div>${form}`;
  if(document.getElementById('polKids')) drawPolicyKids(p);
  const send = document.getElementById('polSend');
  if(send) send.onclick = () => p.kind === 'agree' ? sendPolicyAgree(p) : sendPolicyChoice(p);
}
// "your child" in the question becomes the child's name.
function drawPolicyKids(p){
  document.getElementById('polKids').innerHTML = absenceKids.map(k => {
    const q = p.question.replace(/your child/i, () => k.first_name), said = q === p.question && absenceKids.length > 1 ? `${k.first_name}: ${q}` : q;
    return `<div class="pol-kid" role="group" aria-labelledby="polQ${k.id}"><div class="abs-q" id="polQ${k.id}">${newsEsc(said)}</div><div class="abs-chips">${['yes', 'no'].map(v => `<button type="button" class="abs-chip${policyPicks[k.id] === v ? ' on' : ''}" aria-pressed="${policyPicks[k.id] === v}" data-kid="${k.id}" data-v="${v}">${v === 'yes' ? 'Yes' : 'No'}</button>`).join('')}</div></div>`;
  }).join('');
  document.querySelectorAll('#polKids button').forEach(b => { b.onclick = () => { policyPicks[b.dataset.kid] = b.dataset.v; document.getElementById('polErr').textContent = ''; drawPolicyKids(p); }; });
}

async function markPolicyOpen(p){
  if(p.opened) return;
  p.opened = true;
  const { error } = await sb.rpc('open_policy', { p_version: p.version_id });
  if(error){ p.opened = false; console.log('policy opening not saved', error.message); }
}
function sendPolicyAgree(p){
  const name = document.getElementById('polName').value.trim();
  const problem = !document.getElementById('polTick').checked ? 'Please tick the box if you agree.' : name.length < 2 ? 'Please type your full name.' : '';
  document.getElementById('polErr').textContent = problem;
  if(!problem) savePolicyAnswer('agree_policy', { p_version: p.version_id, p_name: name }, `<strong>Thank you.</strong> You have agreed to ${newsEsc(p.title)}.`);
}
function sendPolicyChoice(p){
  const left = absenceKids.find(k => !policyPicks[k.id]);
  document.getElementById('polErr').textContent = left ? `Please choose yes or no for ${left.first_name}.` : '';
  if(!left) savePolicyAnswer('choose_policy', { p_version: p.version_id, p_answers: policyPicks }, '<strong>Saved.</strong> Thank you for your answer.');
}
async function savePolicyAnswer(fn, args, done){
  const btn = document.getElementById('polSend'), err = document.getElementById('polErr');
  btn.disabled = true;
  const { error } = await sb.rpc(fn, args);
  if(error){ btn.disabled = false; err.textContent = error.code === 'P0001' ? error.message : 'We could not save this. Please try again.'; return; }
  policySaved = done;
  // The photo answer also changes the family record. Read it again, so saving Contact info later does not put the old one back.
  const { data } = await sb.from('families').select('intake_data').eq('id', window._currentFamilyId).maybeSingle();
  if(data) window._currentFamilyIntake = data.intake_data || {};
  await loadPortalPolicies();
  location.hash = '#policies';
}

addPortalView({
  page: 'policyPage', pattern: /^#polic(?:ies|y\/([0-9a-f-]{36}))$/, home: renderPolicyHome,
  show(m){
    const p = m[1] ? portalPolicies.find(x => x.policy_id === m[1]) : null;
    if(p){ renderPolicy(p); markPolicyOpen(p); } else renderPolicyList();
  }
});
