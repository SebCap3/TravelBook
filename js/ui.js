import { base, choixListe, DEVISES } from './donnees.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const TRACES = {
  voyages: '<path d="M4 20 9 4M20 20 15 4M12 5v2M12 11v2M12 17v3"/>',
  ev: '<path d="M13 3 6 13h5l-1 8 7-11h-5z"/>',
  heb: '<path d="M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6M7 13a1.6 1.6 0 1 0 0-3.200a1.6 1.600 0 0 0 0 3.200"/>',
  act: '<path d="m2 19 7-12 4 7 2-3 7 8zM17 7a1.500 1.500 0 1 0 0-3a1.500 1.500 0 0 0 0 3"/>',
  carte: '<path d="M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5a2.500 2.500 0 0 0 0 5"/>',
  etape: '<path d="M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8"/>',
  tra: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
  train: '<path d="M8 3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM5 10h14M8 17l-2 4M16 17l2 4M9 13.500h.01M15 13.500h.01"/>',
  avion: '<path d="M12 2.500c1 0 1.600 1.300 1.600 3V9l7.400 4.500v2l-7.400-2v4l2.200 1.800V21L12 20l-3.800 1v-1.700l2.200-1.800v-4L3 15.500v-2L10.400 9V5.500c0-1.700.6-3 1.600-3z"/>',
  bus: '<path d="M6 4h12a2 2 0 0 1 2 2v11H4V6a2 2 0 0 1 2-2zM4 11h16M7 17v3M17 17v3M8 14h.01M16 14h.01"/>',
  metro: '<path d="M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M8 16V9l4 5 4-5v7"/>',
  bateau: '<path d="M4 14h16l-2.500 5h-11zM7 14V9h10v5M12 9V5"/>',
  voiture: '<path d="M4 17v-5l2-5h12l2 5v5zM4 12h16M7 17v2M17 17v2M7.500 14.500h.01M16.500 14.500h.01"/>',
  frais: '<path d="M17 6.500A7 7 0 1 0 17 17.500M4 10.500h9M4 13.500h9"/>',
  reglages: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4"/>',
  retour: '<path d="m14 5-7 7 7 7"/>', haut: '<path d="M12 19V5M6 11l6-6 6 6"/>',
};
const MODES = { Train: 'train', Avion: 'avion', Bus: 'bus', Métro: 'metro', Tramway: 'train', Bateau: 'bateau', 'Taxi ou VTC': 'voiture', 'Voiture de location': 'voiture' };
export const iconePassage = p => icone(p.genre === 'tra' ? MODES[p.type] || 'tra' : p.genre);
export const icone = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${TRACES[n]}</svg>`;

export const entete = (titre, retour, droite = '') => `<header class="tete">${retour ? `<a class="rond" href="${esc(retour)}" aria-label="Retour">${icone('retour')}</a>` : ''}<h1>${esc(titre)}</h1>${droite}</header>`;
export const etoiles = n => n ? `<span class="etoiles" role="img" aria-label="${n} sur 5">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>` : '';
export const versPlans = l => {
  const q = l.lat != null ? `${l.lat},${l.lon}` : [l.adresse || l.nom, [l.cp, l.ville].filter(Boolean).join(' '), l.pays].filter(Boolean).join(', ');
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

const nomDevise = d => { try { return new Intl.DisplayNames('fr', { type: 'currency' }).of(d); } catch { return d; } };
// Devise et taux. Les devises déjà utilisées viennent en premier, avec leur dernier taux.
export const devise = p => {
  const d = p.devise || 'EUR', deja = DEVISES.filter(x => x !== 'EUR' && base.taux[x]), autres = DEVISES.filter(x => x !== 'EUR' && !base.taux[x]).sort((a, b) => nomDevise(a).localeCompare(nomDevise(b), 'fr'));
  const o = x => `<option value="${x}" ${x === d ? 'selected' : ''}>${x} · ${esc(nomDevise(x))}</option>`;
  return `<div class="duo devise" data-d="${d}"><label class="champ"><span>Devise</span><select name="devise">${['EUR', ...deja].map(o).join('')}<option disabled>──────</option>${autres.map(o).join('')}</select></label>${
    champ(`1 € en <span class="code">${d}</span>`, 'taux', p.taux ? String(p.taux).replace('.', ',') : '', 'inputmode="decimal"')}</div><p class="sous equivalent"></p>`;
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
