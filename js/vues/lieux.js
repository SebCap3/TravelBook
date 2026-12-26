import { base, trouve, pose, passagesDuLieu, supprimeLieu, nouvelId, choixListe, ajouteChoix, GENRES } from '../donnees.js';
import { distance, sansAccent, nombre, decimal, lienWeb, dateCourte, periode } from '../calculs.js';
import { esc, icone, entete, etoiles, champ, chiffre, zone, puces, liste, toast, versPlans, position } from '../ui.js';
import { statutPassage, prixPaye } from './voyages.js';

// Recherche, filtre et tri gardés tant que l'application est ouverte.
export const filtres = { ev: { q: '', f: new Set(), tri: 'recent' }, heb: { q: '', f: new Set(), tri: 'recent' }, act: { q: '', f: new Set(), tri: 'recent' } };
export let ici = null;
export const poseIci = p => { ici = p; };
const REFAIRE = 'À refaire';

const dernier = l => passagesDuLieu(l.id).find(p => p.statut === 'realise')?.date || '';
export function selection(g) {
  const { q, f, tri } = filtres[g], mots = sansAccent(q).split(/\s+/).filter(Boolean);
  const l = base.lieux.filter(l => l.genre === g).filter(l => {
    const t = sansAccent([l.nom, l.ville, l.type, l.adresse, l.cp, l.pays, l.sortie, l.commentaire, ...l.commodites.map(c => c.nom)].join(' '));
    if (!mots.every(m => t.includes(m))) return false;
    if (f.has(REFAIRE) && l.refaire !== 'oui') return false;
    const c = [...f].filter(x => x !== REFAIRE);
    // Station : toutes les commodités demandées. Autres carnets : l'un des types choisis.
    return !c.length || (g === 'ev' ? c.every(x => l.commodites.some(y => y.nom === x)) : c.includes(l.type));
  });
  const km = x => ici && x.lat != null ? distance(ici, x) : Infinity;
  const tris = { recent: (a, b) => (dernier(b) || '').localeCompare(dernier(a) || '') || b.cree - a.cree, nom: (a, b) => a.nom.localeCompare(b.nom, 'fr'), note: (a, b) => b.note - a.note, pres: (a, b) => (km(a) - km(b)) || 0 };
  return l.sort(tris[tri]);
}

const resume = l => l.genre === 'ev' ? [l.bornes != null && `${l.bornes} bornes`, l.puissance != null && `${decimal(l.puissance)} kW`, l.sortie] : [l.type, l.ville, l.genre === 'act' && l.duree];
export const fiche = (l, href) => `<a class="fiche ${l.genre}" href="${href}"><span class="pastille ${l.genre}">${icone(l.genre)}</span><span class="corps"><b>${esc(l.nom)}</b>
  <small>${[l.genre === 'ev' && l.ville, ...resume(l), ici && l.lat != null && `à ${decimal(distance(ici, l))}\u00a0km`].filter(Boolean).map(esc).join(' · ')}</small>
  ${l.commodites.length ? `<small>${l.commodites.map(c => esc(c.nom) + (c.min != null ? ` ${decimal(c.min)} min` : '')).join(', ')}</small>` : ''}
  ${l.note || l.refaire ? `<small>${etoiles(l.note)} ${l.refaire === 'oui' ? 'À refaire' : l.refaire === 'non' ? 'À éviter' : ''}</small>` : ''}</span></a>`;

export function resultats(g, vers = l => `#/l/${l.id}`) {
  const l = selection(g), total = base.lieux.filter(x => x.genre === g).length;
  if (l.length) return l.map(x => fiche(x, vers(x))).join('');
  return `<p class="vide">${total ? 'Aucune fiche ne correspond à cette recherche.' : { ev: "Aucune station pour l'instant. Sur place, « Je suis ici » crée la fiche avec la position.", heb: "Aucun hébergement pour l'instant : ceux déjà testés comme ceux repérés ont leur place ici.", act: "Aucune activité pour l'instant : randonnée, marché, zoo, tout ce qui mérite d'être noté." }[g]}</p>`;
}

function outils(g) {
  const utiles = choixCourants(g), F = filtres[g];
  return `<input type="search" id="recherche" data-g="${g}" value="${esc(F.q)}" placeholder="Rechercher" aria-label="Rechercher">
  ${utiles.length ? `<div class="puces defile">${utiles.map(t => `<button data-act="filtre" data-g="${g}" data-f="${esc(t)}" aria-pressed="${F.f.has(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
  <label class="tri">Trier par <select id="tri" data-g="${g}">${[['recent', 'plus récent'], ['pres', 'plus proche'], ['note', 'meilleure note'], ['nom', 'nom']].map(([v, t]) => `<option value="${v}" ${v === F.tri ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
}
// Ne propose que les filtres qui servent à au moins une fiche.
function choixCourants(g) {
  const l = base.lieux.filter(x => x.genre === g);
  const s = new Set(l.flatMap(x => g === 'ev' ? x.commodites.map(c => c.nom) : [x.type]).filter(Boolean));
  filtres[g].f.forEach(x => { if (x !== REFAIRE) s.add(x); });
  return [...(l.some(x => x.refaire === 'oui') || filtres[g].f.has(REFAIRE) ? [REFAIRE] : []), ...[...s].sort((a, b) => a.localeCompare(b, 'fr'))];
}

export const vueLieux = g => entete(GENRES[g].nom) + `<div class="actions">${g === 'ev' ? `<button class="bouton plein ev" data-act="ici">Je suis ici</button><a class="bouton" href="#/l/nouveau?g=ev">Ajouter</a>` : `<a class="bouton plein ${g}" href="#/l/nouveau?g=${g}">Ajouter ${GENRES[g].un}</a>`}</div>
  ${base.lieux.some(l => l.genre === g) ? outils(g) : ''}<div id="resultats" class="pile">${resultats(g)}</div>`;

export function vueChoisir(g, q) {
  const v = trouve('voyages', q.get('v'));
  const suite = v ? `v=${v.id}&s=${q.get('s') || 'aller'}` : 'seul=1';
  return entete(`Ajouter ${GENRES[g].un}`, v ? `#/v/${v.id}` : '#/voyages') + `<a class="bouton plein ${g}" href="#/l/nouveau?g=${g}&${suite}">${GENRES[g].nouveau}</a>
  ${base.lieux.some(l => l.genre === g) ? `<h2>Déjà dans le carnet</h2>${outils(g)}<div id="resultats" class="pile" data-suite="${esc(suite)}">${resultats(g, l => `#/p/nouveau?g=${g}&l=${l.id}&${suite}`)}</div>` : ''}`;
}

export function vueLieu(i) {
  const l = trouve('lieux', i); if (!l) return null;
  const ps = passagesDuLieu(i), faits = ps.filter(p => p.statut === 'realise');
  const infos = [[l.genre === 'ev' ? 'Bornes' : '', l.bornes], ['Puissance', l.puissance != null ? `${decimal(l.puissance)} kW` : ''], ['Sortie', l.sortie], ['Type', l.type], ['Adresse', l.adresse], ['Ville', [l.cp, l.ville].filter(Boolean).join(' ')], ['Pays', l.pays], ['Tarif', l.tarif], ['Durée', l.duree], ['Avis', l.refaire === 'oui' ? 'À refaire' : l.refaire === 'non' ? 'À éviter' : '']].filter(([k, v]) => k && v != null && v !== '');
  const kwh = faits.reduce((s, p) => s + (p.kwh || 0), 0);
  return entete(l.nom, `#/${l.genre}`, `<a class="mini" href="#/l/${i}/modifier">Modifier</a>`) + `${l.note ? `<p class="sous">${etoiles(l.note)}</p>` : ''}
  <div class="actions"><a class="bouton plein ${l.genre}" href="${esc(versPlans(l))}" target="_blank" rel="noopener">Itinéraire</a>${l.lien ? `<a class="bouton" href="${esc(l.lien)}" target="_blank" rel="noopener">Site web</a>` : ''}${l.lat != null ? `<a class="bouton" href="#/carte?l=${i}">Carte</a>` : ''}</div>
  ${infos.length ? `<section class="bloc ${l.genre}"><dl class="compte">${infos.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>` : ''}
  ${l.commodites.length ? `<section class="bloc"><h2>À proximité</h2><dl class="compte">${l.commodites.map(c => `<dt>${esc(c.nom)}</dt><dd>${c.min != null ? `${decimal(c.min)} min à pied` : ''}</dd>`).join('')}</dl></section>` : ''}
  ${l.commentaire ? `<section class="bloc"><h2>Commentaire</h2><p class="texte">${esc(l.commentaire)}</p></section>` : ''}
  <section class="bloc"><h2>${l.genre === 'ev' ? 'Arrêts' : l.genre === 'heb' ? 'Séjours' : 'Sorties'}</h2>
  ${faits.length ? `<p class="sous">${faits.length} réalisé${faits.length > 1 ? 's' : ''}${kwh ? ` · ${decimal(kwh)} kWh` : ''}</p>` : ''}
  ${ps.map(p => { const v = trouve('voyages', p.voyage); return `<div class="ligne"><a href="#/p/${p.id}"><span class="corps"><b>${esc((p.genre === 'heb' ? periode(p.date, p.fin) : p.date && dateCourte(p.date)) || 'Sans date')}</b>
    <small>${[statutPassage(p), v?.nom, p.kwh != null && `${decimal(p.kwh)} kWh`, p.minutes != null && `${decimal(p.minutes)} min`, prixPaye(p)].filter(Boolean).map(esc).join(' · ')}</small></span></a>${v ? `<a class="mini" href="#/v/${v.id}">Voyage</a>` : ''}</div>`; }).join('')}
  <div class="ajouts"><a href="#/p/nouveau?g=${l.genre}&l=${i}">+ ${l.genre === 'ev' ? 'Arrêt' : l.genre === 'heb' ? 'Séjour' : 'Sortie'}</a></div></section>`;
}

export function formLieu(i, q) {
  const l = trouve('lieux', i) || { genre: GENRES[q.get('g')] ? q.get('g') : 'ev', commodites: [], refaire: '', note: 0, lat: null, lon: null };
  if (!l.id && q.get('ici') && ici) Object.assign(l, ici);
  const g = l.genre, v = q.get('v'), noms = [...new Set([...choixListe('com'), ...l.commodites.map(c => c.nom)])];
  return entete(l.id ? 'Modifier la fiche' : GENRES[g].nouveau, l.id ? `#/l/${l.id}` : v ? `#/v/${v}` : q.get('seul') ? `#/choisir/${g}` : `#/${g}`) + `<form data-form="lieu" data-id="${l.id || ''}" data-g="${g}" data-v="${esc(v || '')}" data-s="${esc(q.get('s') || '')}" data-seul="${q.get('seul') ? 1 : ''}">
  ${champ('Nom', 'nom', l.nom, `required maxlength="200" ${g === 'ev' ? 'placeholder="Superchargeur de…"' : ''}`)}
  ${g === 'ev' ? '' : liste('Type', 'type', g, l.type)}
  <fieldset class="champ lieu"><legend>Emplacement</legend>${champ('Adresse ou nom du lieu', 'adresse', l.adresse, 'maxlength="400" data-suggere="adresse"')}<div class="duo cpville">${champ('Code postal', 'cp', l.cp, 'maxlength="20"')}${champ('Ville', 'ville', l.ville, 'maxlength="200" data-suggere="ville"')}</div>${champ('Pays', 'pays', l.pays, 'maxlength="100"')}
  <input type="hidden" name="lat" value="${l.lat ?? ''}"><input type="hidden" name="lon" value="${l.lon ?? ''}"><p id="etat-position" class="sous">${l.lat != null ? 'Position enregistrée' : 'Sans position, la fiche n\'apparaît pas sur la carte.'}</p>
  <div class="ajouts"><button type="button" data-act="pos-gps">Ma position</button><button type="button" data-act="pos-adresse">Chercher l'adresse</button><button type="button" data-act="pos-carte">Placer sur la carte</button></div></fieldset>
  ${g === 'ev' ? `${champ('Sortie d\'autoroute', 'sortie', l.sortie, 'maxlength="100" placeholder="A7, sortie 14"')}<div class="duo">${chiffre('Nombre de bornes', 'bornes', l.bornes)}${chiffre('Puissance (kW)', 'puissance', l.puissance)}</div>
  <fieldset class="champ"><legend>Commodités (minutes à pied, facultatif)</legend><div class="commodites">${noms.map((n, k) => { const c = l.commodites.find(c => c.nom === n); return `<div><label><input type="checkbox" name="com" value="${esc(n)}" ${c ? 'checked' : ''}> ${esc(n)}</label><input class="min" name="min-${esc(n)}" inputmode="decimal" placeholder="min" aria-label="${esc(n)}, minutes à pied" value="${c?.min != null ? String(c.min).replace('.', ',') : ''}"></div>`; }).join('')}</div></fieldset>${champ('Autre (sera ajouté à la liste)', 'comAutre', '', 'maxlength="60"')}` : ''}
  ${g === 'act' ? `<div class="duo">${champ('Tarif', 'tarif', l.tarif, 'maxlength="100" placeholder="Gratuit, 25 €…"')}${champ('Durée', 'duree', l.duree, 'maxlength="100" placeholder="2 h, journée…"')}</div>` : ''}
  ${champ('Site web', 'lien', l.lien, 'inputmode="url" autocapitalize="off"')}
  ${puces('Note', 'note', [['0', 'Aucune'], ...[1, 2, 3, 4, 5].map(n => [String(n), `${n} ★`])], String(l.note))}
  ${puces('Avis', 'refaire', [['', 'Pas encore'], ['oui', 'À refaire'], ['non', 'À éviter']], l.refaire)}
  ${zone('Commentaire', 'commentaire', l.commentaire)}
  <p class="erreur" role="alert"></p><button class="bouton plein ${g}">Enregistrer</button></form>
  ${l.id ? `<button class="bouton danger" data-act="supprime-lieu" data-id="${l.id}">Supprimer la fiche</button>` : ''}`;
}

export function enregistreLieu(f, { id, g, v, s, seul }) {
  const t = k => (f.get(k) || '').trim(), av = trouve('lieux', id);
  const n = (k, lib) => { if (t(k) && nombre(t(k)) === null) throw new Error(`${lib} : nombre attendu.`); return nombre(t(k)); };
  if (t('lien') && !lienWeb(t('lien'))) throw new Error("Le site web n'est pas une adresse valide.");
  const commodites = f.getAll('com').map(nom => ({ nom, min: n('min-' + nom, nom) }));
  const l = { id: id || nouvelId(), genre: g, nom: t('nom') || 'Sans nom', type: t('type'), cp: t('cp'), pays: t('pays'), ville: t('ville'), adresse: t('adresse'), lat: t('lat') ? +t('lat') : null, lon: t('lon') ? +t('lon') : null,
    lien: lienWeb(t('lien')), note: +t('note') || 0, refaire: t('refaire'), commentaire: t('commentaire'), sortie: t('sortie'), bornes: n('bornes', 'Bornes'), puissance: n('puissance', 'Puissance'),
    tarif: t('tarif'), duree: t('duree'), cree: av?.cree || Date.now(), commodites };
  if (t('typeAutre')) l.type = ajouteChoix(g, t('typeAutre'));
  if (t('comAutre')) { const c = ajouteChoix('com', t('comAutre')); if (!commodites.some(x => x.nom === c)) commodites.push({ nom: c, min: null }); }
  pose('lieux', l);
  return v ? `#/p/nouveau?g=${g}&l=${l.id}&v=${v}&s=${s}` : seul ? `#/p/nouveau?g=${g}&l=${l.id}` : `#/l/${l.id}`;
}

export function retireLieu(i) {
  const n = passagesDuLieu(i).length, l = trouve('lieux', i);
  if (!confirm(`Supprimer ${GENRES[l.genre].ce}${n ? `, ainsi que ses ${n} passages notés, y compris dans les voyages` : ''} ?`)) return false;
  supprimeLieu(i); toast('Fiche supprimée'); return true;
}

export async function chercheAdresse(q) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&accept-language=fr&q=' + encodeURIComponent(q));
  if (!r.ok) throw new Error();
  return (await r.json()).map(x => ({ nom: String(x.display_name), cp: x.address?.postcode || '', ville: x.address?.city || x.address?.town || x.address?.village || x.address?.municipality || '', pays: x.address?.country || '', lat: +(+x.lat).toFixed(6), lon: +(+x.lon).toFixed(6) })).filter(x => Number.isFinite(x.lat) && Number.isFinite(x.lon));
}
export { position };
