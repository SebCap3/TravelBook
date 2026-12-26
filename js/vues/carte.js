import { base, trouve, passagesDuVoyage, GENRES } from '../donnees.js';
import { esc, icone, entete } from '../ui.js';
const L = window.L;
const etat = { genres: new Set(['ev', 'heb', 'act']), voyage: '' };
let carte = null;

export const detruis = () => { if (carte) { carte.stop(); carte.remove(); } carte = null; };
function fond(el) {
  const c = L.map(el, { zoomControl: false, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false, inertia: false }).setView([46.6, 2.4], 5);
  const t = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(c);
  t.on('tileerror', () => { const m = document.getElementById('carte-hs'); if (m) m.hidden = navigator.onLine; });
  return c;
}
const repere = g => L.divIcon({ className: '', html: `<span class="repere ${g}">${icone(g)}</span>`, iconSize: [36, 36], iconAnchor: [18, 18], popupAnchor: [0, -18] });

export function vueCarte(q) {
  if (!trouve('voyages', etat.voyage)) etat.voyage = '';
  if (q.get('l')) { etat.voyage = ''; etat.genres.add(trouve('lieux', q.get('l'))?.genre || 'ev'); }
  return entete('Carte') + `<div class="puces">${Object.entries(GENRES).map(([g, x]) => `<button data-act="genre-carte" data-g="${g}" aria-pressed="${etat.genres.has(g)}">${x.nom}</button>`).join('')}</div>
  ${base.voyages.length ? `<label class="tri">Voyage <select id="voyage-carte"><option value="">Tous les lieux</option>${base.voyages.map(v => `<option value="${v.id}" ${v.id === etat.voyage ? 'selected' : ''}>${esc(v.nom)}</option>`).join('')}</select></label>` : ''}
  <p id="carte-hs" class="avis" hidden>Le fond de carte a besoin d'Internet. Les repères restent affichés.</p><div id="carte"></div><p class="sous" id="carte-info"></p>`;
}
export function monteCarte(q) {
  carte = fond('carte');
  const du = etat.voyage && new Set(passagesDuVoyage(etat.voyage).map(p => p.lieu));
  const tous = base.lieux.filter(l => etat.genres.has(l.genre) && (!du || du.has(l.id))), places = tous.filter(l => l.lat != null);
  const cible = q.get('l');
  for (const l of places) {
    const m = L.marker([l.lat, l.lon], { icon: repere(l.genre), alt: l.nom, title: l.nom }).addTo(carte).bindPopup(`<b>${esc(l.nom)}</b><br><a href="#/l/${l.id}">Voir la fiche</a>`);
    if (l.id === cible) { carte.setView([l.lat, l.lon], 14, { animate: false }); m.openPopup(); }
  }
  if (!cible && places.length) carte.fitBounds(places.map(l => [l.lat, l.lon]), { padding: [40, 40], maxZoom: 13, animate: false });
  const n = tous.length - places.length;
  document.getElementById('carte-info').textContent = !tous.length ? 'Aucun lieu à afficher.' : n ? `${n} fiche${n > 1 ? 's' : ''} sans position, à compléter pour ${n > 1 ? 'les' : 'la'} voir ici.` : '';
}
export function basculeGenre(g) { etat.genres.has(g) ? etat.genres.delete(g) : etat.genres.add(g); }
export function choisisVoyage(v) { etat.voyage = v; }

// Plein écran : toucher la carte pour placer le lieu. Rend la position, ou null si on annule.
export function placeSurCarte(depart, genre) {
  return new Promise(ok => {
    const d = document.createElement('dialog');
    d.className = 'placer';
    d.innerHTML = `<div id="carte-placer"></div><div class="pied"><p>Toucher la carte à l'endroit voulu.</p><button class="bouton" data-r="non">Annuler</button><button class="bouton plein ${genre}" data-r="oui" ${depart ? '' : 'disabled'}>Valider</button></div>`;
    document.body.append(d); d.showModal();
    const c = fond('carte-placer'); let m = null, pos = depart;
    const pose = p => { pos = p; m ? m.setLatLng([p.lat, p.lon]) : m = L.marker([p.lat, p.lon], { icon: repere(genre) }).addTo(c); d.querySelector('[data-r=oui]').disabled = false; };
    if (depart) { pose(depart); c.setView([depart.lat, depart.lon], 15); }
    c.on('click', e => { const w = e.latlng.wrap(); pose({ lat: +w.lat.toFixed(6), lon: +w.lng.toFixed(6) }); });
    const fin = r => { c.remove(); d.remove(); ok(r); };
    d.addEventListener('cancel', e => { e.preventDefault(); fin(null); });
    d.addEventListener('click', e => { const r = e.target.closest('[data-r]')?.dataset.r; if (r) fin(r === 'oui' ? pos : null); });
  });
}
