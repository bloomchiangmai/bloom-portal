// Parents' portal: fees (Ronnie, 25 Dec 2026). What is due, what is paid, the papers, and sending a transfer slip.
// The database function my_fees returns this family's own fees, and only after the office has shown them. send_fee_slip saves a slip.
// Loaded by dashboard.html after views.js, news/news.js and absences/absences.js (classic script; uses sb, newsEsc, schoolDay).
let myFees = { shown: false }, feesFailed = false, feeThanks = false;
const FEE_FILES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' };

async function loadPortalFees(){
  const { data, error } = await sb.rpc('my_fees');
  feesFailed = !!error;
  myFees = data || { shown: false };
}
const feeCents = n => Math.round(Number(n) * 100);
const feeBaht = s => (s < 0 ? '−' : '') + '฿' + (Math.abs(s) / 100).toLocaleString('en-US', s % 100 ? { minimumFractionDigits: 2 } : {});
const feeDate = d => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(d.slice(0, 4) === schoolDay().slice(0, 4) ? {} : { year: 'numeric' }) });
// Counted in satang. VAT is worked out once, on the sum, the same as on the staff side.
function feeSumOf(charges){
  const sum = l => l.reduce((n, c) => n + feeCents(c.amount), 0), vat = Math.round(sum(charges.filter(c => c.vat)) * 7 / 100);
  return { vat, all: sum(charges) + vat };
}
function feeState(){
  const c = myFees.charges, t = feeSumOf(c), paid = myFees.payments.reduce((n, p) => n + feeCents(p.amount), 0), left = t.all - paid;
  const next = left > 0 ? [...new Set(c.map(x => x.due))].find(d => feeSumOf(c.filter(x => x.due <= d)).all > paid) || c[c.length - 1].due : null;
  // What is due by that day. Later parts are shown as "later".
  const now = next ? Math.min(left, feeSumOf(c.filter(x => x.due <= next)).all - paid) : 0;
  return { ...t, paid, left, next, now, late: !!next && next < schoolDay() };
}
function renderFeeHome(){
  const box = document.getElementById('feeHome');
  if(feesFailed){ box.innerHTML = '<div class="card"><h2>Fees</h2><p class="news-meta">We could not load this. Please refresh the page.</p></div>'; return; }
  if(!myFees.shown){ box.innerHTML = ''; return; }
  const s = feeState();
  box.innerHTML = `<div class="card"><div class="news-head"><h2>Fees</h2><a class="news-link" href="#fees">Open</a></div><p class="fee-home">${s.left > 0 ? `<b>${feeBaht(s.now)}</b> <span class="${s.late ? 'fee-late' : ''}">${s.late ? 'was due' : 'to pay by'} ${feeDate(s.next)}</span>` : '<b>All paid.</b> Thank you.'}</p></div>`;
}
const feeLine = (a, b, c, cls = '') => `<div class="fee-line ${cls}"><span>${a}${b ? `<span class="news-meta">${b}</span>` : ''}</span><span class="fee-sum">${c}</span></div>`;

function renderPortalFees(){
  const box = document.getElementById('feePage'), back = '<a class="news-link" href="#">Back</a><h1>Fees</h1>';
  if(feesFailed || !myFees.shown){ box.innerHTML = `${back}<p class="news-meta">${feesFailed ? 'We could not load this. Please refresh the page.' : 'Nothing here yet.'}</p>`; return; }
  const F = myFees, s = feeState(), wait = F.slips.filter(x => x.status === 'new'), no = F.slips.find(x => x.status === 'refused'), periods = [...new Set(F.charges.map(c => c.period))];
  const sent = x => feeDate(new Date(x.sent).toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }));
  box.innerHTML = `${back}
    ${feeThanks ? '<div class="abs-ok" role="status"><strong>Thank you.</strong> We check the transfer and show it here.</div>' : ''}
    ${no && !wait.length && s.left > 0 ? `<div class="trip-off"><strong>About the slip you sent on ${sent(no)}:</strong> ${newsEsc(no.why || '')}</div>` : ''}
    <div class="fee-due">${s.left > 0 ? `<div class="${s.late ? 'fee-late' : 'news-meta'}">${s.late ? 'Was due' : 'To pay by'} ${feeDate(s.next)}</div><div class="fee-big">${feeBaht(s.now)}</div>${s.left > s.now ? `<p class="news-meta">${feeBaht(s.left - s.now)} more is due later.</p>` : ''}
        ${F.bank ? `<div class="fee-bank">${newsEsc(F.bank)}</div>` : '<p class="news-meta">Please ask us on LINE how to pay.</p>'}
        ${wait.length ? `<p class="fee-wait">Your slip from ${sent(wait[0])} is being checked.</p>` : ''}
        <div class="fee-send"><label class="abs-btn fee-file"><input type="file" id="feeFile" accept="image/*,application/pdf"><span id="feeFileWord">${wait.length ? 'Send another slip' : 'Send your transfer slip'}</span></label>
          <div id="feeSlip" hidden><label class="abs-q" for="feeAmount">Amount on the slip, in baht (optional)</label><input id="feeAmount" inputmode="decimal" autocomplete="off"><button type="button" class="abs-btn" id="feeGo">Send</button></div>
          <p class="error-msg" id="feeErr" role="alert"></p><p class="news-meta">Take a photo, or choose the picture from your bank app.</p></div>`
      : `<div class="fee-big">All paid</div><p class="news-meta">${s.left < 0 ? `${feeBaht(-s.left)} is paid ahead.` : 'Thank you.'}</p>`}</div>
    ${periods.map(p => `<h2 class="abs-h2">${newsEsc(p || (periods.length > 1 ? 'Other' : 'What it is for'))}</h2>${F.charges.filter(c => c.period === p).map(c => feeLine(newsEsc(c.label), newsEsc([c.detail, 'by ' + feeDate(c.due)].filter(Boolean).join(', ')), feeBaht(feeCents(c.amount)))).join('')}`).join('')}
    ${feeLine('VAT 7%', '', feeBaht(s.vat))}${feeLine('Total', '', feeBaht(s.all), 'is-bold')}
    ${F.payments.map(p => feeLine('Paid', newsEsc([{ bank: 'Bank transfer', cash: 'Cash' }[p.how], feeDate(p.on)].filter(Boolean).join(', ')), feeBaht(-feeCents(p.amount)))).join('')}
    ${s.left > 0 ? feeLine('Left to pay', '', feeBaht(s.left), 'is-bold') : ''}
    ${F.papers.length ? `<h2 class="abs-h2">Invoices and receipts</h2>${F.papers.map(p => { const t = `<span>${p.kind === 'invoice' ? 'Invoice' : 'Receipt'}<span class="news-meta">${newsEsc(p.number + ', ' + feeDate(p.day))}</span></span>`; return p.path ? `<button type="button" class="fee-line fee-paper" data-path="${newsEsc(p.path)}">${t}<span class="fee-open">Open ›</span></button>` : `<div class="fee-line">${t}<span class="news-meta">Ask us for a copy</span></div>`; }).join('')}` : ''}
    ${F.deposit ? `<div class="fee-dep"><strong>Your deposit</strong><p>${feeBaht(feeCents(F.deposit.amount))}, paid ${feeDate(F.deposit.on)}. ${{ held: 'We hold it while your child is with us.', returned: 'We have returned it.', used: 'It was used for unpaid fees.' }[F.deposit.state]}</p></div>` : ''}
    <p class="news-meta fee-ask">Is something not right, or do you need more time? Please message us on LINE.</p>`;
  feeThanks = false;
  box.querySelectorAll('.fee-paper').forEach(b => { b.onclick = () => openPortalPaper(b); });
  const file = document.getElementById('feeFile');
  if(file){ file.onchange = pickFeeSlip; document.getElementById('feeGo').onclick = sendFeeSlip; }
}
async function openPortalPaper(btn){
  btn.disabled = true;
  const { data, error } = await sb.storage.from('family-fees').createSignedUrl(btn.dataset.path, 300);
  btn.disabled = false;
  if(error || !data){ btn.querySelector('.fee-open').textContent = 'Could not open. Try again'; return; }
  window.location.assign(data.signedUrl); // a new tab after a wait is blocked on phones
}
const feeType = f => f.type || { heic: 'image/heic', heif: 'image/heif' }[(f.name.split('.').pop() || '').toLowerCase()] || '';
function pickFeeSlip(){
  const f = document.getElementById('feeFile').files[0], err = document.getElementById('feeErr');
  err.textContent = !f ? '' : !FEE_FILES[feeType(f)] ? 'Please choose a picture or a PDF.' : f.size > 10485760 ? 'The picture is too big. The limit is 10 MB.' : '';
  const ok = f && !err.textContent;
  document.getElementById('feeSlip').hidden = !ok;
  document.getElementById('feeFileWord').textContent = ok ? f.name : 'Send your transfer slip';
}
let feeUp = null; // a picture that arrived, so a second try does not send it again
async function sendFeeSlip(){
  const f = document.getElementById('feeFile').files[0], err = document.getElementById('feeErr'), btn = document.getElementById('feeGo'), typed = document.getElementById('feeAmount').value.replace(/[,\s฿]/g, '');
  err.textContent = typed && !(/^\d+(\.\d{1,2})?$/.test(typed) && Number(typed) > 0) ? 'Please check the amount.' : '';
  if(err.textContent || !f) return;
  btn.disabled = true; btn.textContent = 'Sending…';
  let bad = null;
  try {
    if(!feeUp || feeUp.file !== f){
      const path = `${myFees.family}/slip/${crypto.randomUUID()}.${FEE_FILES[feeType(f)]}`, up = await sb.storage.from('family-fees').upload(path, f, { contentType: feeType(f) });
      if(up.error) throw up.error;
      feeUp = { file: f, path };
    }
    bad = (await sb.rpc('send_fee_slip', { p_path: feeUp.path, p_amount: typed ? Number(typed) : null, p_note: '' })).error;
  } catch(e){ bad = e; }
  if(bad){ btn.disabled = false; btn.textContent = 'Send'; err.textContent = bad.code === 'P0001' ? bad.message : 'We could not send this. Please try again, or send it on LINE.'; return; }
  feeUp = null; feeThanks = true;
  await loadPortalFees();
  if(location.hash === '#fees'){ renderPortalFees(); window.scrollTo(0, 0); }
}
addPortalView({ page: 'feePage', pattern: /^#fees$/, home: renderFeeHome, show: renderPortalFees });
