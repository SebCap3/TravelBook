// Suggestions pendant la saisie d'une ville ou d'une adresse.
// Photon (komoot, données OpenStreetMap) couvre le monde. S'il échoue ou ne trouve rien, le géocodage de l'IGN prend le relais pour la France.
// Ces services sont faits pour un usage raisonnable : on attend une pause dans la frappe et on garde les réponses en mémoire.
import { base } from './donnees.js';
import { sansAccent } from './calculs.js';
const VILLES = ['city', 'locality', 'district'], REGIONS = [...VILLES, 'county', 'state', 'country', 'other'];
const COMMUNES = ['city', 'town', 'village', 'hamlet'];
const memoire = new Map();
let attente = 0, requete = null, boite = null, numero = 0;

const texte = v => typeof v === 'string' || typeof v === 'number' ? String(v) : '';
const joint = l => [...new Set(l.filter(Boolean))].join(', ');
const point = g => { const [lon, lat] = g?.coordinates || []; return Number.isFinite(lat) && Number.isFinite(lon) ? { lat: +lat.toFixed(6), lon: +lon.toFixed(6) } : null; };
const uniques = l => { const vus = new Set(); return l.filter(s => s?.lieu && !vus.has(s.lieu + s.detail) && vus.add(s.lieu + s.detail)); };
const lignes = j => Array.isArray(j?.features) ? j.features : [];

// Une suggestion : lieu et detail (affichage), adresse, cp, ville, pays, position. `adresse` est vide pour une commune.
export const lisPhoton = j => uniques(lignes(j).map(({ properties: p, geometry }) => {
  const pos = point(geometry); if (!pos || !p) return null;
  const nom = texte(p.name), rue = [texte(p.housenumber), texte(p.street)].filter(Boolean).join(' '), commune = COMMUNES.includes(p.osm_value);
  const cp = texte(p.postcode), ville = texte(p.city) || (commune ? nom : ''), pays = texte(p.country), lieu = nom || rue;
  return { lieu, detail: joint([nom && rue !== nom && rue, [cp, texte(p.city)].filter(Boolean).join(' '), texte(p.county), texte(p.state), pays].filter(x => x !== lieu)),
    adresse: commune ? '' : joint([nom !== texte(p.street) && nom, rue]), cp, ville, pays, ...pos };
}));
export const lisIgn = j => uniques(lignes(j).map(({ properties: p, geometry }) => {
  const pos = point(geometry); if (!pos || !p) return null;
  const commune = p.type === 'municipality', cp = texte(p.postcode), ville = texte(p.city), lieu = texte(p.name) || texte(p.label);
  return { lieu, detail: joint([commune ? cp : `${cp} ${ville}`.trim(), 'France']), adresse: commune ? '' : lieu, cp, ville, pays: 'France', ...pos };
}));

// Recherches à tenter dans l'ordre, jusqu'à la première qui donne un résultat.
export function tentatives(q, genre, ville = '', pays = '') {
  const photon = t => { const u = new URLSearchParams({ q: t, lang: 'fr', limit: '5' }); ({ ville: VILLES, region: REGIONS }[genre] || []).forEach(l => u.append('layer', l)); return ['https://photon.komoot.io/api/?' + u, lisPhoton]; };
  const ign = t => ['https://data.geopf.fr/geocodage/search?' + new URLSearchParams({ q: t, limit: '5', autocomplete: '1', ...(genre === 'ville' || genre === 'region' ? { type: 'municipality' } : {}) }), lisIgn];
  const contexte = genre === 'adresse' && ville && !sansAccent(q).includes(sansAccent(ville)) ? `${q}, ${ville}` : '';
  const enFrance = !pays || sansAccent(pays) === 'france';
  // La ville déjà saisie aide, mais ne doit pas bloquer si l'on cherche ailleurs.
  return [contexte && photon(contexte), contexte && enFrance && ign(contexte), photon(q), enFrance && ign(q)].filter(Boolean);
}

async function interroge([url, lis]) {
  if (memoire.has(url)) return memoire.get(url);
  const c = requete = new AbortController(), t = setTimeout(() => c.abort(), 5000);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(r.status); const l = lis(await r.json()); memoire.set(url, l); return l; }
  finally { clearTimeout(t); }
}

export function ferme() { clearTimeout(attente); numero++; requete?.abort(); requete = null; boite?.remove(); boite = null; }

export function suggere(champ, choisi) {
  ferme();
  const q = champ.value.trim(), genre = champ.dataset.suggere, f = champ.form, n = numero;
  if (!base.suggestions || q.length < 3 || !navigator.onLine) return;
  attente = setTimeout(async () => {
    const adresse = genre === 'adresse' || genre === 'ville';
    let l = [], reponses = 0;
    for (const t of tentatives(q, genre, adresse ? f.ville.value.trim() : '', adresse ? f.pays.value.trim() : '')) {
      try { l = await interroge(t); reponses++; } catch { /* on passe au service suivant */ }
      if (n !== numero || document.activeElement !== champ) return;
      if (l.length) break;
    }
    boite = document.createElement('div'); boite.className = 'suggestions'; boite.setAttribute('role', 'group'); boite.setAttribute('aria-label', 'Suggestions');
    if (!l.length) {
      const p = document.createElement('p'); p.textContent = reponses ? 'Aucune suggestion. La saisie à la main reste possible.' : 'Suggestions indisponibles pour le moment. La saisie à la main reste possible.';
      boite.append(p);
    }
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
