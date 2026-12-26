// Suggestions pendant la saisie d'une ville ou d'une adresse. Service : Photon (komoot), sur données OpenStreetMap.
// Son serveur public est réservé aux usages légers : on attend une pause dans la frappe et on garde les réponses en mémoire.
import { base } from './donnees.js';
const VILLES = ['city', 'locality', 'district'], REGIONS = [...VILLES, 'county', 'state', 'country', 'other'];
const memoire = new Map();
let attente = 0, requete = null, boite = null, numero = 0;

// Transforme une réponse Photon en suggestions : texte à écrire dans le champ, ville, précision et position.
export function lisPhoton(j) {
  const vus = new Set();
  return (Array.isArray(j?.features) ? j.features : []).map(({ properties: p = {}, geometry: g }) => {
    const [lon, lat] = g?.coordinates || [], rue = [p.housenumber, p.street].filter(Boolean).join(' ');
    const lieu = String(p.name || rue || ''), ville = String(p.city || (['city', 'town', 'village', 'hamlet'].includes(p.osm_value) ? p.name : '') || '');
    const adresse = [...new Set([p.name !== p.street && p.name, rue, p.postcode && ville !== p.name ? `${p.postcode} ${ville}`.trim() : ''].filter(Boolean))].join(', ');
    const detail = [...new Set([p.name && rue !== p.name && rue, [p.postcode, p.city].filter(Boolean).join(' '), p.county, p.state, p.country].filter(x => x && x !== lieu))].join(', ');
    return { lieu, ville, adresse, detail, lat: Number.isFinite(lat) ? +lat.toFixed(6) : null, lon: Number.isFinite(lon) ? +lon.toFixed(6) : null };
  }).filter(s => s.lieu && s.lat !== null && s.lon !== null && !vus.has(s.lieu + s.detail) && vus.add(s.lieu + s.detail));
}

export function ferme() { clearTimeout(attente); requete?.abort(); requete = null; numero++; boite?.remove(); boite = null; }

export function suggere(champ, choisi) {
  ferme();
  const q = champ.value.trim(), genre = champ.dataset.suggere;
  if (!base.suggestions || q.length < 3 || !navigator.onLine) return;
  const n = numero;
  attente = setTimeout(async () => {
    const ville = genre === 'adresse' ? champ.form.ville?.value.trim() : '';
    const u = new URLSearchParams({ q: ville && !q.toLowerCase().includes(ville.toLowerCase()) ? `${q}, ${ville}` : q, lang: 'fr', limit: '5' });
    ({ ville: VILLES, region: REGIONS }[genre] || []).forEach(l => u.append('layer', l));
    const url = 'https://photon.komoot.io/api/?' + u;
    let l = memoire.get(url);
    if (!l) {
      requete = new AbortController();
      // Sans réseau ou si le service ne répond pas, on continue simplement à la main.
      try { const r = await fetch(url, { signal: requete.signal }); if (!r.ok) return; l = lisPhoton(await r.json()); memoire.set(url, l); } catch { return; }
    }
    if (n !== numero || !l.length || document.activeElement !== champ) return;
    boite = document.createElement('div'); boite.className = 'suggestions'; boite.setAttribute('role', 'group'); boite.setAttribute('aria-label', 'Suggestions');
    boite.append(...l.map(s => {
      const b = document.createElement('button'), t = document.createElement('b'), d = document.createElement('small');
      b.type = 'button'; t.textContent = s.lieu; d.textContent = s.detail; b.append(t, d);
      b.addEventListener('pointerdown', e => e.preventDefault()); // garde le champ actif
      b.addEventListener('click', () => { ferme(); choisi(champ, s); });
      return b;
    }));
    (champ.closest('.duo') || champ.closest('.champ')).after(boite);
  }, 400);
}
