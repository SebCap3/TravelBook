// Tout est gardé dans le navigateur du téléphone, sous une seule clé propre à TravelBook.
import { estDate, lienWeb, nombre } from './calculs.js';
const CLE = 'travelbook';

export const STATUTS = { idee: 'Idée', reserve: 'Réservé', realise: 'Réalisé' };
export const GENRES = {
  ev: { nom: 'EV', un: 'une station', ce: 'cette station', nouveau: 'Nouvelle station' },
  heb: { nom: 'Hébergements', un: 'un hébergement', ce: 'cet hébergement', nouveau: 'Nouvel hébergement' },
  act: { nom: 'Activités', un: 'une activité', ce: 'cette activité', nouveau: 'Nouvelle activité' },
};
const LISTES = {
  heb: ['Hôtel', 'Airbnb', 'Location de particulier', 'Camping', "Chambre d'hôtes", 'Gîte', 'Chez des proches'],
  act: ['Zoo', 'Randonnée', 'Balade à vélo', 'Marché', "Parc d'attractions", 'Musée', 'Visite', 'Plage'],
  com: ['Toilettes', 'Restaurant', 'Restauration rapide', 'Café', 'Boulangerie', 'Supermarché', 'Boutiques', 'Aire de jeux', 'Parc ou balade', 'Hôtel'],
  plat: ['Booking', 'Airbnb', 'Abritel', 'En direct'],
  mode: ['Train', 'Avion', 'Bus', 'Métro', 'Tramway', 'Bateau', 'Taxi ou VTC', 'Voiture de location'],
  frais: ['Péage', 'Parking', 'Repas', 'Courses', 'Souvenirs', 'Assurance'],
};
export const NOMS_LISTES = { heb: "Types d'hébergement", act: "Types d'activité", com: 'Commodités', plat: 'Plateformes', mode: 'Moyens de transport', frais: 'Catégories de frais' };

export const DEVISES = ['EUR', 'CHF', 'GBP', 'USD', 'AED', 'ALL', 'AUD', 'BRL', 'CAD', 'CNY', 'CZK', 'DKK', 'EGP', 'HUF', 'IDR', 'INR', 'ISK', 'JPY', 'KRW', 'MAD', 'MUR', 'MXN', 'NOK', 'NZD', 'PLN', 'RON', 'RSD', 'SEK', 'SGD', 'THB', 'TND', 'TRY', 'VND', 'XOF', 'XPF', 'ZAR'];

const vide = () => ({ taux: {}, suggestions: true, voyages: [], lieux: [], passages: [], listes: { heb: [], act: [], com: [], plat: [], mode: [], frais: [] }, modifie: 0, exporte: 0 });

const txt = (v, max = 4000) => typeof v === 'string' ? v.slice(0, max) : '';
const num = v => typeof v === 'number' ? nombre(v) : null;
const date = v => estDate(v) ? v : '';
const parmi = (v, l, d) => l.includes(v) ? v : d;
const id = v => /^[\w-]{1,60}$/.test(v) ? v : null;
const coord = (v, m) => typeof v === 'number' && Math.abs(v) <= m ? v : null;

// Les premières suggestions écrivaient « rue, code postal ville » dans l'adresse : on range chaque partie dans son champ.
function rangeAdresse(l) {
  const m = !l.cp && l.ville && l.adresse.match(/^(?:(.*), )?(\d{4,5}) (.+)$/);
  if (m && m[3] === l.ville) { l.adresse = m[1] || ''; l.cp = m[2]; }
  return l;
}

// Remet des données lues (téléphone ou fichier importé) dans la forme attendue.
export function normalise(b) {
  const r = vide(), liste = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && id(x.id)) : [];
  if (!b || typeof b !== 'object') return r;
  r.voyages = liste(b.voyages).map(v => ({ id: v.id, nom: txt(v.nom, 200) || 'Voyage', forme: parmi(v.forme, ['voyage', 'trajet'], 'voyage'), destination: txt(v.destination, 200), debut: date(v.debut), fin: date(v.fin),
    statut: parmi(v.statut, Object.keys(STATUTS), 'idee'), budget: num(v.budget), abrpAller: lienWeb(v.abrpAller), abrpRetour: lienWeb(v.abrpRetour), notes: txt(v.notes) }));
  r.lieux = liste(b.lieux).filter(l => GENRES[l.genre]).map(l => {
    const lat = coord(l.lat, 90), lon = coord(l.lon, 180), ok = lat !== null && lon !== null;
    return rangeAdresse({ id: l.id, genre: l.genre, cp: txt(l.cp, 20), pays: txt(l.pays, 100), nom: txt(l.nom, 200) || 'Sans nom', type: txt(l.type, 60), ville: txt(l.ville, 200), adresse: txt(l.adresse, 400), lat: ok ? lat : null, lon: ok ? lon : null,
      lien: lienWeb(l.lien), note: Math.min(5, Math.round(num(l.note) || 0)), refaire: parmi(l.refaire, ['oui', 'non'], ''), commentaire: txt(l.commentaire),
      sortie: txt(l.sortie, 100), bornes: num(l.bornes), puissance: num(l.puissance), tarif: txt(l.tarif, 100), duree: txt(l.duree, 100), cree: num(l.cree) || 0,
      commodites: Array.isArray(l.commodites) ? l.commodites.filter(c => c && txt(c.nom)).map(c => ({ nom: txt(c.nom, 60), min: num(c.min) })) : [] });
  });
  // Un trajet isolé n'a que deux statuts : prévu ou fait.
  r.voyages.forEach(v => { if (v.forme === 'trajet' && v.statut === 'reserve') v.statut = 'idee'; });
  const vs = new Set(r.voyages.map(v => v.id)), ls = new Map(r.lieux.map(l => [l.id, l]));
  r.passages = liste(b.passages).filter(p => p.genre === 'tra' ? true : p.genre === 'etape' || p.genre === 'frais' ? vs.has(p.voyage) : ls.get(p.lieu)?.genre === p.genre).map(p => ({
    id: p.id, genre: p.genre, voyage: vs.has(p.voyage) ? p.voyage : null, lieu: ls.has(p.lieu) ? p.lieu : null, nom: txt(p.nom, 200),
    type: txt(p.type, 60), de: txt(p.de, 200), vers: txt(p.vers, 200), numero: txt(p.numero, 100), arrivee: /^\d\d:\d\d$/.test(p.arrivee) ? p.arrivee : '',
    // Avant l'ajout du paiement : ce qui était réalisé est considéré comme payé.
    paiement: parmi(p.paiement, ['non', 'acompte', 'oui'], p.statut === 'realise' ? 'oui' : 'non'), acompte: num(p.acompte),
    ...(DEVISES.includes(p.devise) && p.devise !== 'EUR' && num(p.taux) ? { devise: p.devise, taux: p.taux } : { devise: 'EUR', taux: null }),
    statut: parmi(p.statut, Object.keys(STATUTS), 'idee'), sens: parmi(p.sens, ['aller', 'place', 'retour'], 'aller'), ordre: num(p.ordre) || 0,
    date: date(p.date), fin: date(p.fin), heure: /^\d\d:\d\d$/.test(p.heure) ? p.heure : '', prix: num(p.prix), kwh: num(p.kwh), minutes: num(p.minutes),
    plateforme: txt(p.plateforme, 60), reference: txt(p.reference, 100), annulation: date(p.annulation), notes: txt(p.notes) }));
  for (const k in r.listes) if (Array.isArray(b.listes?.[k])) r.listes[k] = [...new Set(b.listes[k].map(x => txt(x, 60).trim()).filter(Boolean))];
  for (const d of DEVISES) if (num(b.taux?.[d])) r.taux[d] = b.taux[d];
  r.suggestions = b.suggestions !== false;
  r.modifie = num(b.modifie) || 0; r.exporte = num(b.exporte) || 0;
  return r;
}

export let base = vide();
export let illisible = false;
export function charge() {
  const brut = localStorage.getItem(CLE);
  if (!brut) return;
  try { base = normalise(JSON.parse(brut)); }
  catch { illisible = true; localStorage.setItem(CLE + '-illisible', brut); }
}
function ecrit() {
  try { localStorage.setItem(CLE, JSON.stringify(base)); return true; }
  catch { alert("L'enregistrement a échoué : le stockage du téléphone est plein ou bloqué. Exporter une sauvegarde depuis les réglages."); return false; }
}
export function enregistre() { base.modifie = Date.now(); return ecrit(); }

export const nouvelId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
export const trouve = (table, i) => base[table].find(x => x.id === i);
export function pose(table, objet) {
  const i = base[table].findIndex(x => x.id === objet.id);
  if (i < 0) base[table].push(objet); else base[table][i] = objet;
  return enregistre();
}
export const passagesDuVoyage = i => base.passages.filter(p => p.voyage === i);
export const passagesIsoles = () => base.passages.filter(p => !p.voyage && p.statut !== 'realise').sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || (a.heure || '99').localeCompare(b.heure || '99'));
export const passagesDuLieu = i => base.passages.filter(p => p.lieu === i).sort((a, b) => (b.date || '9').localeCompare(a.date || '9'));

// Les passages réalisés restent dans l'historique des fiches ; le reste du voyage disparaît.
export function supprimeVoyage(i) {
  base.passages = base.passages.filter(p => p.voyage !== i || (p.lieu && p.statut === 'realise')).map(p => p.voyage === i ? { ...p, voyage: null } : p);
  base.voyages = base.voyages.filter(v => v.id !== i);
  enregistre();
}
export function supprimeLieu(i) {
  base.passages = base.passages.filter(p => p.lieu !== i);
  base.lieux = base.lieux.filter(l => l.id !== i);
  enregistre();
}
export function supprimePassage(i) { base.passages = base.passages.filter(p => p.id !== i); enregistre(); }

export const choixListe = k => [...LISTES[k], ...base.listes[k]];
export function ajouteChoix(k, nom) {
  nom = nom.trim().slice(0, 60);
  const deja = choixListe(k).find(x => x.toLowerCase() === nom.toLowerCase());
  if (!deja) base.listes[k].push(nom);
  return deja || nom;
}
export function retireChoix(k, nom) { base.listes[k] = base.listes[k].filter(x => x !== nom); enregistre(); }

export const sauvegarde = () => JSON.stringify({ app: 'TravelBook', version: 1, donnees: base }, null, 1);
export function marqueExport() { base.exporte = Date.now(); ecrit(); }
export function lisSauvegarde(texte) {
  const f = JSON.parse(texte);
  if (f?.app !== 'TravelBook' || !f.donnees) throw new Error('format');
  return normalise(f.donnees);
}
export function remplace(b) { base = b; base.modifie = base.exporte = Date.now(); return ecrit(); }
export function rappelSauvegarde(t = Date.now()) {
  if (base.modifie <= base.exporte) return false;
  return base.exporte ? t - base.exporte > 14 * 864e5 : base.lieux.length + base.voyages.length >= 4;
}
