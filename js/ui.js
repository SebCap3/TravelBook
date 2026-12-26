import { choixListe } from './donnees.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const TRACES = {
  voyages: '<path d="M4 20 9 4M20 20 15 4M12 5v2M12 11v2M12 17v3"/>',
  ev: '<path d="M13 3 6 13h5l-1 8 7-11h-5z"/>',
  heb: '<path d="M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6M7 13a1.6 1.6 0 1 0 0-3.200a1.6 1.600 0 0 0 0 3.200"/>',
  act: '<path d="m2 19 7-12 4 7 2-3 7 8zM17 7a1.500 1.500 0 1 0 0-3a1.500 1.500 0 0 0 0 3"/>',
  carte: '<path d="M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5a2.500 2.500 0 0 0 0 5"/>',
  etape: '<path d="M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8"/>',
  reglages: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4"/>',
  retour: '<path d="m14 5-7 7 7 7"/>', haut: '<path d="M12 19V5M6 11l6-6 6 6"/>',
};
export const icone = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${TRACES[n]}</svg>`;

export const entete = (titre, retour, droite = '') => `<header class="tete">${retour ? `<a class="rond" href="${esc(retour)}" aria-label="Retour">${icone('retour')}</a>` : ''}<h1>${esc(titre)}</h1>${droite}</header>`;
export const etoiles = n => n ? `<span class="etoiles" role="img" aria-label="${n} sur 5">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>` : '';
export const versPlans = l => {
  const q = l.lat != null ? `${l.lat},${l.lon}` : [l.adresse || l.nom, l.ville].filter(Boolean).join(', ');
  return 'https://maps.apple.com/?dirflg=d&daddr=' + encodeURIComponent(q);
};

// Champs de formulaire
export const champ = (lib, nom, val = '', attrs = '') => `<label class="champ"><span>${lib}</span><input name="${nom}" value="${esc(val ?? '')}" autocomplete="off" ${attrs}></label>`;
export const chiffre = (lib, nom, val) => champ(lib, nom, val == null ? '' : String(val).replace('.', ','), 'inputmode="decimal"');
export const zone = (lib, nom, val = '') => `<label class="champ"><span>${lib}</span><textarea name="${nom}" rows="3">${esc(val)}</textarea></label>`;
export const puces = (lib, nom, choix, val, type = 'radio') => `<fieldset class="champ"><legend>${lib}</legend><div class="puces">${
  choix.map(([v, t]) => `<label><input type="${type}" name="${nom}" value="${esc(v)}" ${(type === 'radio' ? v === val : val.includes(v)) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>`;
// Liste que l'on peut compléter soi-même. Une valeur retirée de la liste reste proposée si la fiche l'utilise.
export const liste = (lib, nom, k, val) => {
  const c = choixListe(k); if (val && !c.includes(val)) c.push(val);
  return puces(lib, nom, c.map(x => [x, x]), val) + champ('Autre (sera ajouté à la liste)', nom + 'Autre', '', 'maxlength="60"');
};

export function toast(t) {
  const e = document.getElementById('toast');
  e.textContent = t; e.classList.add('vu');
  clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('vu'), 2800);
}
export const position = () => new Promise((ok, non) => {
  if (!navigator.geolocation) return non(new Error('La localisation est indisponible.'));
  navigator.geolocation.getCurrentPosition(p => ok({ lat: +p.coords.latitude.toFixed(6), lon: +p.coords.longitude.toFixed(6) }),
    e => non(new Error(e.code === 1 ? 'Localisation refusée. À autoriser dans Réglages > Confidentialité > Service de localisation > Sites Safari.' : 'Position introuvable pour le moment. Réessayer à découvert.')),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
});
