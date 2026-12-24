// Parents' portal: which page is showing (24 Dec 2026). Each section registers its address (#news, #absence ...).
// With no match the home page shows. Loaded by dashboard.html before the sections (classic script).
const PORTAL_VIEWS = [];
let portalReady = false, portalView = null, portalAt = ''; // the section and address showing now
function addPortalView(v){ PORTAL_VIEWS.push(v); } // { page: element id, pattern, show(match), home() }
function showPortalView(){
  if(!portalReady) return;
  // A form with something typed asks before it is left: views may give dirty() and forget().
  if(portalView && portalView.dirty && location.hash !== portalAt && portalView.dirty()) return askPortalLeave();
  let hit = null, m = null;
  for(const v of PORTAL_VIEWS){ m = location.hash.match(v.pattern); if(m){ hit = v; break; } }
  document.getElementById('content').style.display = hit ? 'none' : 'block';
  PORTAL_VIEWS.forEach(v => { document.getElementById(v.page).style.display = v === hit ? 'block' : 'none'; });
  portalView = hit; portalAt = location.hash;
  if(hit){ hit.show(m); window.scrollTo(0, 0); } else PORTAL_VIEWS.forEach(v => v.home());
}
function askPortalLeave(){
  const to = location.hash, page = document.getElementById(portalView.page);
  history.replaceState(null, '', portalAt || location.pathname);
  let box = document.getElementById('portalLeave');
  if(box) box.remove();
  box = document.createElement('div'); box.id = 'portalLeave'; box.className = 'trip-off'; box.setAttribute('role', 'alert');
  box.innerHTML = '<strong>This is not sent yet.</strong><div class="abs-acts"><button type="button" class="abs-link">Keep editing</button><button type="button" class="abs-link">Leave without sending</button></div>';
  const [stay, go] = box.querySelectorAll('button');
  stay.onclick = () => box.remove();
  go.onclick = () => { portalView.forget(); history.replaceState(null, '', to || location.pathname); showPortalView(); };
  page.prepend(box); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', showPortalView);
