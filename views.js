// Parents' portal: which page is showing (24 Dec 2026). Each section registers its address (#news, #absence ...).
// With no match the home page shows. Loaded by dashboard.html before the sections (classic script).
const PORTAL_VIEWS = [];
let portalReady = false;
function addPortalView(v){ PORTAL_VIEWS.push(v); } // { page: element id, pattern, show(match), home() }
function showPortalView(){
  if(!portalReady) return;
  let hit = null, m = null;
  for(const v of PORTAL_VIEWS){ m = location.hash.match(v.pattern); if(m){ hit = v; break; } }
  document.getElementById('content').style.display = hit ? 'none' : 'block';
  PORTAL_VIEWS.forEach(v => { document.getElementById(v.page).style.display = v === hit ? 'block' : 'none'; });
  if(hit){ hit.show(m); window.scrollTo(0, 0); } else PORTAL_VIEWS.forEach(v => v.home());
}
window.addEventListener('hashchange', showPortalView);
