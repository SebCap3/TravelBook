// Calculs purs, sans accès à la page ni au stockage : testés par tests/calculs.test.mjs.
const JOUR = 864e5;
const utc = d => Date.parse(d + 'T00:00:00Z');
export const estDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(utc(d)) && new Date(utc(d)).toISOString().startsWith(d);
export const aujourdhui = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
export const ajoute = (d, n) => new Date(utc(d) + n * JOUR).toISOString().slice(0, 10);
export const ecart = (a, b) => Math.round((utc(b) - utc(a)) / JOUR);

const format = (d, o) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...o }).format(utc(d));
export const dateCourte = d => format(d, { day: 'numeric', month: 'short', year: 'numeric' });
export const dateJour = d => format(d, { weekday: 'long', day: 'numeric', month: 'long' });
export function periode(a, b) {
  if (!a) return b ? `jusqu'au ${dateCourte(b)}` : '';
  if (!b || a === b) return dateCourte(a);
  const memeAn = a.slice(0, 4) === b.slice(0, 4);
  return `${format(a, { day: 'numeric', month: 'short', ...(memeAn ? {} : { year: 'numeric' }) })} – ${dateCourte(b)}`;
}

// « 12,5 » comme « 12.5 » ; null si vide ou invalide.
export function nombre(v) {
  const s = String(v ?? '').replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export const argent = (n, devise = 'EUR') => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: devise, minimumFractionDigits: 0, maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n).replace(/([,.]\d)(?!\d)/, '$10');
export const euros = n => argent(n);
// Taux au sens « 1 € = taux devise », gardé avec chaque dépense : un nouveau taux ne change pas les anciennes.
export const enEuros = (n, p) => p.devise && p.devise !== 'EUR' ? (n || 0) / p.taux : n || 0;
export const decimal = n => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n);

// Première adresse web d'un texte partagé (ABRP ajoute parfois une phrase autour du lien).
export function lienWeb(t) {
  const m = String(t || '').match(/https?:\/\/[^\s<>"']+/i);
  if (m) return m[0];
  const nu = String(t || '').trim();
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(nu) ? 'https://' + nu : '';
}

export function distance(a, b) {
  const r = x => x * Math.PI / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const finSejour = p => p.fin && p.fin > p.date ? p.fin : ajoute(p.date, 1);

// Programme jour par jour : départs du matin, étapes et activités, puis où l'on dort.
export function programme(voyage, tous) {
  const passages = tous.filter(p => p.genre !== 'frais');
  const dates = new Set(), sansDate = [];
  if (voyage.debut && voyage.fin && voyage.fin >= voyage.debut && ecart(voyage.debut, voyage.fin) <= 120)
    for (let d = voyage.debut; d <= voyage.fin; d = ajoute(d, 1)) dates.add(d);
  for (const p of passages) {
    if (!p.date) { sansDate.push(p); continue; }
    dates.add(p.date);
    if (p.genre === 'heb') dates.add(finSejour(p));
  }
  const nuits = passages.filter(p => p.genre === 'heb' && p.date);
  // Un train ou un vol de nuit tient lieu d'hébergement.
  const enRoute = d => passages.some(p => p.genre === 'tra' && p.date && p.date <= d && d < p.fin);
  const jours = [...dates].sort().map(date => ({
    date,
    departs: nuits.filter(p => finSejour(p) === date),
    items: passages.filter(p => p.genre !== 'heb' && p.date === date)
      .sort((a, b) => (a.heure || '99').localeCompare(b.heure || '99') || a.ordre - b.ordre),
    nuits: nuits.filter(p => p.date <= date && date < finSejour(p)),
    nuitLibre: !!(voyage.debut && voyage.fin && date >= voyage.debut && date < voyage.fin) && !enRoute(date) && !nuits.some(p => p.date <= date && date < finSejour(p)),
  }));
  return { jours, sansDate };
}

// Une recharge ou une étape se paie sur place : elle est payée dès qu'elle est faite.
export function montantPaye(p) {
  const prix = enEuros(p.prix, p);
  if (p.genre === 'ev' || p.genre === 'etape') return p.statut === 'realise' ? prix : 0;
  return p.paiement === 'oui' ? prix : p.paiement === 'acompte' ? Math.min(enEuros(p.acompte, p), prix) : 0;
}
// Totaux en centimes pour éviter les écarts d'arrondi. `autres` détaille les frais par catégorie.
export function depenses(passages) {
  const t = { ev: 0, heb: 0, act: 0, etape: 0, tra: 0, frais: 0 }, autres = {}, c = n => Math.round(n * 100);
  let total = 0, paye = 0;
  for (const p of passages) {
    const n = c(enEuros(p.prix, p));
    t[p.genre] += n; total += n; paye += c(montantPaye(p));
    if (p.genre === 'frais') autres[p.type] = (autres[p.type] || 0) + n;
  }
  const e = o => Object.fromEntries(Object.entries(o).map(([k, n]) => [k, n / 100]));
  return { ...e(t), autres: e(autres), total: total / 100, paye: paye / 100, reste: (total - paye) / 100 };
}

// Annulations encore possibles dans les `n` prochains jours.
export const annulations = (passages, jour, n = 14) => passages
  .filter(p => p.annulation && p.statut === 'reserve' && p.annulation >= jour && ecart(jour, p.annulation) <= n)
  .sort((a, b) => a.annulation.localeCompare(b.annulation));

export const sansAccent = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
