// Parents' portal: school news (Ronnie, 24 Dec 2026).
// The database only returns posts for everyone and for this family's own groups. Opening a post marks it as read.
// Loaded by dashboard.html (classic script, uses sb and window._currentFamilyId). Views: home card, #news, #news/<id>.
let portalNews = [], portalNewsRead = new Set(), portalNewsFailed = false;

const newsEsc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Web addresses in a post become links. Runs on escaped text only.
const newsLinks = t => t.replace(/https?:\/\/[^\s<]+/g, m => {
  const u = m.replace(/(?:&quot;|&#39;|&gt;|[.,!?)])+$/, '');
  return `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>${m.slice(u.length)}`;
});
function newsDay(iso){
  const d = new Date(iso), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const gap = Math.round((day(new Date()) - day(d)) / 864e5);
  return gap === 0 ? 'Today' : gap === 1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
const newsMeta = p => `${newsEsc(p.groups ? p.groups.join(', ') : 'Everyone')} · ${newsDay(p.created_at)}`;
const newsUnread = p => !portalNewsRead.has(p.id);
// Unread urgent posts first, then the ones kept at the top, then newest.
function newsOrder(a, b){
  const rank = p => p.urgent && newsUnread(p) ? 0 : p.pinned ? 1 : 2;
  return rank(a) - rank(b) || b.created_at.localeCompare(a.created_at);
}

async function loadPortalNews(){
  const [posts, reads] = await Promise.all([
    sb.from('school_news').select('id, title, body, groups, pinned, urgent, attachment_url, attachment_name, created_at').is('deleted_at', null).order('created_at', { ascending: false }).limit(100),
    sb.from('school_news_reads').select('news_id').eq('family_id', window._currentFamilyId)
  ]);
  portalNewsFailed = !!(posts.error || reads.error);
  portalNews = posts.data || [];
  portalNewsRead = new Set((reads.data || []).map(r => r.news_id));
  showNewsView();
}

function newsItem(p){
  const tags = (p.urgent ? '<span class="news-tag news-urgent">Urgent</span>' : '') + (p.pinned ? '<span class="news-tag news-pin">At the top</span>' : '');
  return `<a class="news-item${newsUnread(p) ? ' is-new' : ''}" href="#news/${p.id}">${tags ? `<span class="news-tags">${tags}</span>` : ''}
    <span class="news-line"><span class="news-title">${newsEsc(p.title)}</span>${newsUnread(p) ? '<span class="news-new">New</span>' : ''}</span>
    <span class="news-meta">${newsMeta(p)}</span></a>`;
}

function renderNewsHome(){
  const box = document.getElementById('newsHome');
  if(portalNewsFailed){ box.innerHTML = '<div class="card"><h2>School news</h2><p class="news-meta">We could not load the news. Please refresh the page.</p></div>'; return; }
  const list = [...portalNews].sort(newsOrder);
  const urgent = list.filter(p => p.urgent && newsUnread(p));
  const rest = list.filter(p => !urgent.includes(p)).slice(0, 3);
  box.innerHTML = urgent.map(p => `<a class="news-alert" href="#news/${p.id}"><span class="news-alert-label">Urgent</span><span class="news-alert-title">${newsEsc(p.title)}</span><span class="news-alert-go">Read it</span></a>`).join('')
    + `<div class="card"><div class="news-head"><h2>School news</h2>${list.length > rest.length ? '<a class="news-link" href="#news">See all</a>' : ''}</div>${rest.map(newsItem).join('') || `<p class="news-meta">${urgent.length ? 'No other news right now.' : 'No news yet.'}</p>`}</div>`;
}

function renderNewsList(){
  document.getElementById('newsPage').innerHTML = `<a class="news-link" href="#">Back</a><h1>School news</h1>
    <div class="news-list">${[...portalNews].sort(newsOrder).map(newsItem).join('') || '<p class="news-meta">No news yet.</p>'}</div>`;
}

function renderNewsPost(p){
  document.getElementById('newsPage').innerHTML = `<a class="news-link" href="#news">Back to news</a>
    <p class="news-meta" style="margin-top:14px;">${newsMeta(p)}</p><h1>${newsEsc(p.title)}</h1>
    <div class="news-body">${newsLinks(newsEsc(p.body))}</div>
    ${p.attachment_url ? `<button type="button" class="news-file" id="newsFileBtn"><span>${newsEsc(p.attachment_name || 'Attached file')}</span><span>Open</span></button><p class="error-msg" id="newsFileErr"></p>` : ''}`;
  if(p.attachment_url) document.getElementById('newsFileBtn').onclick = () => openNewsFile(p);
}

// The file is private, so each opening gets a link that works for 5 minutes. The tab opens first: phones block it later.
async function openNewsFile(p){
  const err = document.getElementById('newsFileErr');
  err.textContent = '';
  const tab = window.open('', '_blank');
  const { data, error } = await sb.storage.from('school-news').createSignedUrl(p.attachment_url, 300);
  if(error || !data){ if(tab) tab.close(); err.textContent = 'We could not open the file. Please try again.'; return; }
  if(tab){ tab.opener = null; tab.location.href = data.signedUrl; } else window.location.href = data.signedUrl;
}

async function markNewsRead(p){
  if(!newsUnread(p)) return;
  portalNewsRead.add(p.id);
  const { error } = await sb.from('school_news_reads').upsert({ news_id: p.id, family_id: window._currentFamilyId }, { onConflict: 'news_id,family_id', ignoreDuplicates: true });
  if(error){ portalNewsRead.delete(p.id); console.log('news read not saved', error.message); }
}

function showNewsView(){
  if(!window._currentFamilyId) return;
  const m = location.hash.match(/^#news(?:\/([0-9a-f-]{36}))?$/);
  const post = m && m[1] ? portalNews.find(p => p.id === m[1]) : null;
  document.getElementById('content').style.display = m ? 'none' : 'block';
  document.getElementById('newsPage').style.display = m ? 'block' : 'none';
  if(!m) return renderNewsHome();
  if(post){ renderNewsPost(post); markNewsRead(post); } else renderNewsList();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', showNewsView);
