import { base, trouve, pose, passagesDuVoyage, passagesIsoles, supprimeVoyage, enregistre, nouvelId, rappelSauvegarde, STATUTS } from '../donnees.js';
import { aujourdhui, ecart, periode, dateCourte, dateJour, programme, depenses, montantPaye, argent, enEuros, annulations, euros, nombre, lienWeb } from '../calculs.js';
import { esc, icone, iconePassage, entete, champ, chiffre, zone, puces, toast, versPlans } from '../ui.js';

const ETAPES = Object.keys(STATUTS);
const trajetSeul = v => v.forme === 'trajet';
export const avancement = s => `<span class="avance" data-s="${s}"><i></i><i></i><i></i><b>${STATUTS[s]}</b></span>`;

function quand(v, j) {
  if (!v.debut || v.statut === 'realise') return '';
  const n = ecart(j, v.debut);
  if (n > 0) return n === 1 ? 'demain' : `dans ${n} jours`;
  if (v.fin ? j <= v.fin : n === 0) return 'en cours';
  return 'dates passées';
}

const carte = (v, j) => {
  const q = quand(v, j), cout = depenses(passagesDuVoyage(v.id)).total;
  return `<a class="panneau ${v.statut}" href="#/v/${v.id}"><strong>${esc(v.nom)}</strong>${v.destination ? `<span>${esc(v.destination)}</span>` : ''}
  <span class="bas">${trajetSeul(v) ? `<b>Trajet ${v.statut === 'realise' ? 'fait' : 'prévu'}</b>` : avancement(v.statut)}<em>${esc(periode(v.debut, v.fin) || 'Dates à définir')}${q ? `<br>${q}` : ''}${cout ? `<br>${euros(cout)}` : ''}</em></span></a>`;
};

export function vueVoyages() {
  const j = aujourdhui(), par = s => base.voyages.filter(v => v.statut === s && (s === 'realise' || !trajetSeul(v)));
  const croissant = (a, b) => (a.debut || '9').localeCompare(b.debut || '9');
  const groupes = [['Réservés', par('reserve').sort(croissant)], ['Idées', par('idee').sort(croissant)], ['Réalisés', par('realise').sort((a, b) => (b.debut || '').localeCompare(a.debut || ''))]];
  const trajets = base.voyages.filter(v => trajetSeul(v) && v.statut !== 'realise').sort(croissant), isoles = passagesIsoles();
  const faits = base.passages.filter(p => p.genre === 'tra' && !p.voyage && p.statut === 'realise').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const alertes = annulations(base.passages, j);
  return entete('Voyages', '', `<a class="rond" href="#/reglages" aria-label="Réglages et sauvegarde">${icone('reglages')}</a>`) +
    (rappelSauvegarde() ? `<a class="avis" href="#/reglages"><b>Sauvegarde à faire.</b> Des changements n'existent que sur ce téléphone.</a>` : '') +
    alertes.map(p => `<a class="avis" href="#/p/${p.id}"><b>${esc(nomPassage(p))}</b> : annulation possible jusqu'au ${dateCourte(p.annulation)}.</a>`).join('') +
    `<a class="bouton plein" href="#/v/nouveau">Nouveau voyage</a>
    <p class="sous seul">Ou un élément seul, sans voyage :</p><div class="quatre"><a class="bouton" href="#/v/nouveau?f=trajet">Trajet EV</a><a class="bouton" href="#/p/nouveau?g=tra">Train, avion…</a><a class="bouton" href="#/choisir/heb">Hébergement</a><a class="bouton" href="#/choisir/act">Activité</a></div>` +
    (trajets.length || isoles.length ? `<h2>Prévu hors voyage</h2><div class="pile">${trajets.map(v => carte(v, j)).join('')}${isoles.length ? `<div class="bloc isoles">${isoles.map(p => ligne(p, details(p))).join('')}</div>` : ''}</div>` : '') +
    (base.voyages.length || isoles.length || faits.length ? groupes.filter(g => g[1].length).map(([t, l]) => `<h2>${t}</h2><div class="pile">${l.map(v => carte(v, j)).join('')}</div>`).join('') + (faits.length ? `<h2>Transports réalisés hors voyage</h2><div class="bloc isoles">${faits.map(p => ligne(p, details(p))).join('')}</div>` : '')
      : `<p class="vide">Un voyage commence par une idée : un nom suffit. Les dates, l'hébergement, le trajet et les activités s'ajoutent ensuite.</p>`);
}

export function formVoyage(i, q) {
  const v = trouve('voyages', i) || { statut: 'idee', forme: q.get('f') === 'trajet' ? 'trajet' : 'voyage' }, t = trajetSeul(v);
  return entete(t ? (v.id ? 'Modifier le trajet' : 'Nouveau trajet') : v.id ? 'Modifier le voyage' : 'Nouveau voyage', v.id ? `#/v/${v.id}` : '#/voyages') + `<form data-form="voyage" data-id="${v.id || ''}" data-f="${v.forme}">
    ${champ('Nom', 'nom', v.nom, 'required maxlength="200" ' + (t ? 'placeholder="Lyon – Annecy"' : 'placeholder="Vacances d\'été"'))}
    ${champ('Destination', 'destination', v.destination, 'maxlength="200" data-suggere="region"')}
    <div class="duo">${champ('Départ', 'debut', v.debut, 'type="date"')}${champ(t ? 'Retour (facultatif)' : 'Retour', 'fin', v.fin, 'type="date"')}</div>
    ${puces('Statut', 'statut', t ? [['idee', 'Prévu'], ['realise', 'Fait']] : Object.entries(STATUTS), v.statut)}
    ${t ? '' : chiffre('Budget prévu (€)', 'budget', v.budget)}
    ${champ('Lien ABRP aller', 'abrpAller', v.abrpAller, 'inputmode="url" autocapitalize="off"')}
    ${champ('Lien ABRP retour', 'abrpRetour', v.abrpRetour, 'inputmode="url" autocapitalize="off"')}
    ${zone('Notes', 'notes', v.notes)}
    <p class="erreur" role="alert"></p><button class="bouton plein">Enregistrer</button></form>
    ${v.id ? `<button class="bouton danger" data-act="supprime-voyage" data-id="${v.id}">Supprimer le ${t ? 'trajet' : 'voyage'}</button>` : ''}`;
}

export function enregistreVoyage(f, i, forme) {
  const d = Object.fromEntries(f);
  if (d.debut && d.fin && d.fin < d.debut) throw new Error('Le retour est avant le départ.');
  for (const k of ['abrpAller', 'abrpRetour']) if (d[k].trim() && !lienWeb(d[k])) throw new Error("Le lien ABRP n'est pas une adresse web.");
  if (d.budget?.trim() && nombre(d.budget) === null) throw new Error("Le budget n'est pas un nombre.");
  const avant = trouve('voyages', i);
  const v = { id: i || nouvelId(), nom: d.nom.trim() || 'Voyage', forme, destination: d.destination.trim(), debut: d.debut, fin: d.fin, statut: d.statut, budget: nombre(d.budget),
    abrpAller: lienWeb(d.abrpAller), abrpRetour: lienWeb(d.abrpRetour), notes: d.notes.trim() };
  pose('voyages', v);
  if (avant && avant.statut !== v.statut) suiteStatut(v);
  return `#/v/${v.id}`;
}

function suiteStatut(v) {
  if (v.statut !== 'realise') return;
  const reste = passagesDuVoyage(v.id).filter(p => p.statut !== 'realise');
  if (reste.length && confirm(`Marquer aussi comme réalisés les ${reste.length} éléments de ce ${v.forme} qui ne le sont pas encore ?`)) { reste.forEach(p => p.statut = 'realise'); enregistre(); }
}
export function changeStatut(i, s) { const v = trouve('voyages', i); v.statut = s; enregistre(); suiteStatut(v); }
export function enVoyage(i) { trouve('voyages', i).forme = 'voyage'; enregistre(); toast('Le trajet est devenu un voyage'); }
export function retireVoyage(i) {
  const { forme } = trouve('voyages', i);
  if (!confirm(`Supprimer ce ${forme} ? Les fiches et les passages déjà réalisés restent dans les carnets.`)) return false;
  supprimeVoyage(i); toast(forme === 'trajet' ? 'Trajet supprimé' : 'Voyage supprimé'); return true;
}

export const nomPassage = p => p.lieu ? trouve('lieux', p.lieu)?.nom || '' : p.genre === 'tra' ? [p.de, p.vers].filter(Boolean).join(' → ') || p.type || 'Transport' : p.nom || p.type || 'Frais';
const ROUTE = ['ev', 'etape', 'tra'];
const horaire = p => p.genre === 'tra' && p.arrivee ? `${p.heure || '?'} → ${p.arrivee}${p.fin && p.date && p.fin > p.date ? ` (+${ecart(p.date, p.fin)} j)` : ''}` : p.heure;
export const prixPaye = p => p.prix != null && argent(p.prix, p.devise) + (p.devise !== 'EUR' ? ` (${euros(Math.round(enEuros(p.prix, p) * 100) / 100)})` : '') + (['ev', 'etape'].includes(p.genre) ? '' : p.paiement === 'oui' ? ' payé' : p.paiement === 'acompte' ? ` dont ${argent(Math.min(p.acompte || 0, p.prix), p.devise)} versés` : ' à payer');
export const statutPassage = p => p.genre === 'ev' || p.genre === 'etape' ? (p.statut === 'realise' ? 'Fait' : 'Prévu') : STATUTS[p.statut];
export const ligne = (p, detail, extra = '') => `<div class="ligne"><a href="#/p/${p.id}"><span class="pastille ${p.genre}">${iconePassage(p)}</span>
  <span class="corps"><b>${esc(nomPassage(p))}</b><small>${detail}</small></span></a>${extra}</div>`;

const details = p => [p.genre === 'tra' && nomPassage(p) !== p.type && p.type, p.genre !== 'frais' ? statutPassage(p) : nomPassage(p) !== p.type && p.type, p.genre === 'heb' ? periode(p.date, p.fin) : p.date && dateCourte(p.date), horaire(p), p.numero, p.genre === 'heb' && p.plateforme, prixPaye(p)].filter(Boolean).map(esc).join(' · ');

export function vueVoyage(i) {
  const v = trouve('voyages', i); if (!v) return null;
  const seul = trajetSeul(v), ps = passagesDuVoyage(i), j = aujourdhui(), dep = depenses(ps), pr = programme(v, ps);
  const de = g => ps.filter(p => p.genre === g).sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || (a.heure || '99').localeCompare(b.heure || '99'));
  const trajet = s => ps.filter(p => ROUTE.includes(p.genre) && p.sens === s).sort((a, b) => a.ordre - b.ordre);
  const plans = p => { const l = trouve('lieux', p.lieu) || { nom: p.genre === 'tra' ? p.de : p.nom }; return !l.nom ? '' : `<a class="mini" href="${esc(versPlans(l))}" target="_blank" rel="noopener">Plans</a>`; };
  const sens = (s, t, abrp) => {
    const l = trajet(s);
    return `<h3>${t}${abrp ? ` <a class="mini" href="${esc(abrp)}" target="_blank" rel="noopener">Ouvrir ABRP</a>` : ''}</h3>${l.map((p, k) => ligne(p, details(p),
      plans(p) + (k ? `<button class="mini carre" data-act="monte" data-id="${p.id}" aria-label="Monter ${esc(nomPassage(p))}">${icone('haut')}</button>` : ''))).join('')}
      <div class="ajouts"><a href="#/choisir/ev?v=${i}&s=${s}">+ Station</a><a href="#/p/nouveau?g=tra&v=${i}&s=${s}">+ Transport</a><a href="#/p/nouveau?g=etape&v=${i}&s=${s}">+ Étape libre</a></div>`;
  };
  const passe = v.statut !== 'realise' && (v.fin || v.debut) && (v.fin || v.debut) < j;
  const texteJour = p => [horaire(p), p.genre === 'ev' ? 'Recharge' : p.genre === 'tra' ? p.type : '', p.numero, statutPassage(p)].filter(Boolean).join(' · ');
  return entete(v.nom, '#/voyages', `<a class="mini" href="#/v/${i}/modifier">Modifier</a>`) + `
  <p class="sous">${[v.destination, periode(v.debut, v.fin)].filter(Boolean).map(esc).join(' · ') || 'Dates et destination à définir'}</p>
  <div class="statuts" role="group" aria-label="Statut">${(seul ? ['idee', 'realise'] : ETAPES).map(s => `<button data-act="statut" data-id="${i}" data-s="${s}" aria-pressed="${s === v.statut}" class="${ETAPES.indexOf(s) <= ETAPES.indexOf(v.statut) ? 'fait' : ''}"><i></i>${seul ? (s === 'idee' ? 'Prévu' : 'Fait') : STATUTS[s]}</button>`).join('')}</div>
  ${passe ? `<p class="avis">Les dates sont passées. ${seul ? 'Si le trajet a eu lieu, le passer en « Fait ».' : 'Si le voyage a eu lieu, le passer en « Réalisé ».'}</p>` : ''}
  ${annulations(ps, j).map(p => `<a class="avis" href="#/p/${p.id}"><b>${esc(nomPassage(p))}</b> : annulation possible jusqu'au ${dateCourte(p.annulation)}.</a>`).join('')}
  ${seul ? '' : `<section class="bloc heb"><h2>Hébergements</h2>${de('heb').map(p => ligne(p, details(p), plans(p))).join('')}<div class="ajouts"><a href="#/choisir/heb?v=${i}">+ Hébergement</a></div></section>`}
  <section class="bloc ev"><h2>Trajet</h2>${sens('aller', 'Aller', v.abrpAller)}${seul ? '' : sens('place', 'Sur place')}${sens('retour', 'Retour', v.abrpRetour)}</section>
  ${seul ? '' : `<section class="bloc act"><h2>Activités</h2>${de('act').map(p => ligne(p, details(p), plans(p))).join('')}<div class="ajouts"><a href="#/choisir/act?v=${i}">+ Activité</a></div></section>
  <section class="bloc"><h2>Programme</h2>${pr.jours.length ? pr.jours.map(d => `<div class="jour"><h3>${dateJour(d.date)}</h3>
    ${d.departs.map(p => `<p>Départ de ${esc(nomPassage(p))}</p>`).join('')}
    ${d.items.map(p => ligne(p, esc(texteJour(p)))).join('')}
    ${d.nuits.map(p => `<p class="nuit">Nuit : <a href="#/p/${p.id}">${esc(nomPassage(p))}</a></p>`).join('')}
    ${d.nuitLibre ? '<p class="nuit libre">Nuit : hébergement à trouver</p>' : ''}</div>`).join('') : `<p class="sous">Le programme se remplit dès que le voyage ou ses éléments ont une date.</p>`}
    ${pr.jours.length && pr.sansDate.length ? `<div class="jour"><h3>Sans date</h3>${pr.sansDate.map(p => ligne(p, esc(statutPassage(p)))).join('')}</div>` : ''}</section>`}
  <section class="bloc frais"><h2>Frais</h2>${de('frais').map(p => ligne(p, details(p))).join('')}<div class="ajouts"><a href="#/p/nouveau?g=frais&v=${i}">+ Frais</a></div>
  <h3>Récapitulatif</h3><dl class="compte">${[['Hébergements', dep.heb], ['Transports', dep.tra], ['Recharges et étapes', dep.ev + dep.etape], ['Activités', dep.act], ...Object.entries(dep.autres).map(([k, n]) => [esc(k || 'Autres frais'), n])].filter(x => x[1]).map(([t, n]) => `<dt>${t}</dt><dd>${euros(n)}</dd>`).join('')}
    <dt><b>Coût total</b></dt><dd><b>${euros(dep.total)}</b></dd>${dep.total ? `<dt>Déjà payé</dt><dd>${euros(dep.paye)}</dd><dt>Reste à payer</dt><dd>${euros(dep.reste)}</dd>` : ''}${v.budget != null ? `<dt>${dep.total > v.budget ? 'Dépassement du budget de' : 'Disponible sur le budget de'} ${euros(v.budget)}</dt><dd>${euros(Math.round(Math.abs(v.budget - dep.total) * 100) / 100)}</dd>` : ''}</dl></section>
  ${v.notes ? `<section class="bloc"><h2>Notes</h2><p class="texte">${esc(v.notes)}</p></section>` : ''}
  ${seul ? `<button class="bouton" data-act="en-voyage" data-id="${i}">Transformer en voyage complet</button>` : ''}`;
}

export function monte(i) {
  const p = trouve('passages', i);
  const l = passagesDuVoyage(p.voyage).filter(x => ROUTE.includes(x.genre) && x.sens === p.sens).sort((a, b) => a.ordre - b.ordre);
  const k = l.indexOf(p); if (k < 1) return;
  [l[k - 1], l[k]] = [l[k], l[k - 1]];
  l.forEach((x, n) => x.ordre = n); enregistre();
}
