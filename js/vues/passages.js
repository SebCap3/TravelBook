// Un « passage » relie une fiche à une date et, si on veut, à un voyage : nuit, recharge, sortie ou étape libre.
import { base, trouve, pose, supprimePassage, passagesDuVoyage, nouvelId, ajouteChoix, enregistre, STATUTS } from '../donnees.js';
import { aujourdhui, nombre } from '../calculs.js';
import { esc, entete, champ, chiffre, zone, puces, liste, devise, toast } from '../ui.js';

const DEUX = [['idee', 'Prévu'], ['realise', 'Fait']];
const retour = p => p.voyage ? `#/v/${p.voyage}` : p.lieu ? `#/l/${p.lieu}` : '#/voyages';

export function formPassage(i, q) {
  let p = trouve('passages', i);
  if (!p) {
    const v = trouve('voyages', q.get('v')), l = trouve('lieux', q.get('l')), g = l ? l.genre : ['tra', 'frais'].includes(q.get('g')) ? q.get('g') : 'etape', retourne = q.get('s') === 'retour';
    if (!l && !v && g !== 'tra') return null;
    p = { genre: g, voyage: v?.id || null, lieu: l?.id || null, sens: q.get('s') || 'aller', paiement: g === 'frais' || v?.statut === 'realise' ? 'oui' : 'non', statut: g === 'frais' ? 'realise' : v ? (v.statut === 'realise' ? 'realise' : 'idee') : g === 'ev' ? 'realise' : 'idee',
      date: v ? (g === 'heb' ? v.debut : v.forme === 'trajet' || (g === 'tra' && q.get('s') !== 'place') ? (retourne ? v.fin : v.debut) : '') : g === 'ev' ? aujourdhui() : '', fin: v && g === 'heb' ? v.fin : '' };
  }
  const l = trouve('lieux', p.lieu), g = p.genre, route = g === 'ev' || g === 'etape';
  const paie = ['heb', 'act', 'tra', 'frais'].includes(g);
  const titre = l ? l.nom : g === 'tra' ? (p.id ? 'Transport' : 'Nouveau transport') : g === 'frais' ? (p.id ? 'Frais' : 'Nouveaux frais') : p.id ? 'Étape' : 'Nouvelle étape';
  // Seuls les recharges et les transports se rattachent à un trajet isolé.
  const voyages = base.voyages.filter(v => g === 'ev' || g === 'tra' || v.forme === 'voyage' || v.id === p.voyage).sort((a, b) => (b.debut || '9').localeCompare(a.debut || '9'));
  return entete(titre, retour(p), l && p.id ? `<a class="mini" href="#/l/${l.id}">Voir la fiche</a>` : '') + `<form data-form="passage" data-id="${p.id || ''}" data-g="${g}" data-l="${p.lieu || ''}" data-v="${p.voyage || ''}">
  ${g === 'frais' ? liste('Catégorie', 'type', 'frais', p.type) + champ('Précision (facultatif)', 'nom', p.nom, 'maxlength="200" placeholder="Péage A41, restaurant du port…"') : ''}
  ${g === 'tra' ? liste('Moyen de transport', 'type', 'mode', p.type) + `<div class="duo">${champ('De', 'de', p.de, 'maxlength="200" data-suggere="lieu" placeholder="Gare, aéroport, arrêt"')}${champ('Vers', 'vers', p.vers, 'maxlength="200" data-suggere="lieu"')}</div>${champ('Compagnie, numéro ou ligne', 'numero', p.numero, 'maxlength="100" placeholder="TGV 6607, ligne 4…"')}` : ''}
  ${g === 'frais' ? '' : g === 'etape' ? champ('Nom', 'nom', p.nom, 'required maxlength="200" placeholder="Départ maison, pause déjeuner, ville…"') : `<label class="champ"><span>Voyage (facultatif)</span><select name="voyage"><option value="">Hors voyage</option>${voyages.map(v => `<option value="${v.id}" ${v.id === p.voyage ? 'selected' : ''}>${esc(v.nom)}</option>`).join('')}</select></label>`}
  ${g === 'frais' ? '' : puces('Statut', 'statut', route ? DEUX : Object.entries(STATUTS), route && p.statut !== 'realise' ? 'idee' : p.statut)}
  ${route || g === 'tra' ? puces('Partie du trajet', 'sens', [['aller', 'Aller'], ['place', 'Sur place'], ['retour', 'Retour']], p.sens) : ''}
  <div class="duo">${g === 'tra' ? champ('Date de départ', 'date', p.date, 'type="date"') + champ('Heure', 'heure', p.heure, 'type="time"') + champ("Date d'arrivée", 'fin', p.fin, 'type="date"') + champ('Heure', 'arrivee', p.arrivee, 'type="time"') : g === 'frais' ? champ('Date', 'date', p.date, 'type="date"') + chiffre('Montant', 'prix', p.prix) : g === 'heb' ? champ('Arrivée', 'date', p.date, 'type="date"') + champ('Départ', 'fin', p.fin, 'type="date"') : champ('Date', 'date', p.date, 'type="date"') + champ('Heure', 'heure', p.heure, 'type="time"')}</div>
  ${g === 'ev' ? `<div class="duo">${chiffre('Énergie (kWh)', 'kwh', p.kwh)}${chiffre('Durée (min)', 'minutes', p.minutes)}</div>` : ''}
  ${g === 'frais' ? '' : chiffre(g === 'heb' ? 'Prix du séjour' : 'Coût', 'prix', p.prix)}
  ${devise(p)}
  ${paie ? `<div class="paiement">${puces('Paiement', 'paiement', [['non', 'À payer'], ['acompte', 'Acompte versé'], ['oui', 'Payé']], p.paiement)}${chiffre("Montant de l'acompte", 'acompte', p.acompte)}</div>` : ''}
  ${g === 'heb' || g === 'act' || g === 'tra' ? `${liste('Réservé via', 'plateforme', 'plat', p.plateforme)}${champ('Référence de réservation', 'reference', p.reference, 'maxlength="100"')}${champ("Annulation possible jusqu'au", 'annulation', p.annulation, 'type="date"')}` : ''}
  ${zone('Notes', 'notes', p.notes)}
  <p class="erreur" role="alert"></p><button class="bouton plein ${g}">Enregistrer</button></form>
  ${p.id ? `<button class="bouton danger" data-act="supprime-passage" data-id="${p.id}">${p.voyage && p.lieu ? 'Retirer du voyage' : 'Supprimer'}</button>` : ''}`;
}

export function enregistrePassage(f, { id, g, l, v }) {
  const t = k => (f.get(k) || '').trim(), av = trouve('passages', id);
  const n = (k, lib) => { if (t(k) && nombre(t(k)) === null) throw new Error(`${lib} : nombre attendu.`); return nombre(t(k)); };
  if (g === 'heb' && t('date') && t('fin') && t('fin') <= t('date')) throw new Error("Le départ doit être après l'arrivée.");
  if (g === 'heb' && t('fin') && !t('date')) throw new Error("Indiquer aussi la date d'arrivée.");
  if (g === 'tra' && t('fin') && (!t('date') || t('fin') < t('date'))) throw new Error(t('date') ? "L'arrivée est avant le départ." : 'Indiquer aussi la date de départ.');
  if (g === 'tra' && t('arrivee') && t('heure') && t('arrivee') < t('heure') && t('date') && (!t('fin') || t('fin') === t('date'))) throw new Error("L'arrivée est avant le départ. Pour une arrivée le lendemain, indiquer la date d'arrivée.");
  if (g === 'tra' && !t('type') && !t('typeAutre')) throw new Error('Choisir un moyen de transport.');
  if (g === 'frais' && nombre(t('prix')) === null) throw new Error('Indiquer le montant.');
  if (t('paiement') === 'acompte' && nombre(t('acompte')) === null) throw new Error("Indiquer le montant de l'acompte.");
  if (t('paiement') === 'acompte' && nombre(t('acompte')) > (nombre(t('prix')) ?? 0)) throw new Error("L'acompte dépasse le prix indiqué.");
  const dev = t('devise') || 'EUR', taux = dev === 'EUR' ? null : nombre(t('taux'));
  if (dev !== 'EUR' && t('prix') && !taux) throw new Error(`Indiquer le taux : combien de ${dev} pour 1 € ?`);
  const voyage = g === 'etape' || g === 'frais' ? v : t('voyage') || null, sens = t('sens') || 'aller';
  const memes = voyage ? passagesDuVoyage(voyage).filter(p => p.sens === sens && p.id !== id) : [];
  const ordre = av && av.voyage === voyage && av.sens === sens ? av.ordre : Math.max(-1, ...memes.map(p => p.ordre)) + 1;
  const p = { id: id || nouvelId(), genre: g, voyage, lieu: l || null, nom: t('nom'), statut: g === 'frais' ? 'realise' : t('statut') || 'idee', type: t('type'), de: t('de'), vers: t('vers'), numero: t('numero'), arrivee: t('arrivee'),
    paiement: t('paiement') || 'non', acompte: t('paiement') === 'acompte' ? n('acompte', 'Acompte') : null, devise: taux ? dev : 'EUR', taux, sens, ordre, date: t('date'), fin: t('fin'), heure: t('heure'),
    prix: n('prix', 'Montant'), kwh: n('kwh', 'Énergie'), minutes: n('minutes', 'Durée'), plateforme: t('plateforme'), reference: t('reference'), annulation: t('annulation'), notes: t('notes') };
  if (t('plateformeAutre')) p.plateforme = ajouteChoix('plat', t('plateformeAutre'));
  if (taux) base.taux[dev] = taux;
  if (t('typeAutre')) p.type = ajouteChoix(g === 'tra' ? 'mode' : 'frais', t('typeAutre'));
  pose('passages', p);
  const vo = trouve('voyages', voyage);
  if (vo?.statut === 'idee' && (g === 'heb' || g === 'tra') && p.statut === 'reserve' && av?.statut !== 'reserve' && confirm(`Passer aussi « ${vo.nom} » en Réservé ?`)) { vo.statut = 'reserve'; enregistre(); }
  return retour(p);
}

export function retirePassage(i) {
  const p = trouve('passages', i);
  if (!confirm(p.voyage && p.lieu ? 'Retirer cet élément du voyage ? La fiche reste dans le carnet.' : 'Supprimer cet élément ?')) return null;
  supprimePassage(i); toast('Élément retiré'); return retour(p);
}
