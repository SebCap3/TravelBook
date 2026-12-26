// Un « passage » relie une fiche à une date et, si on veut, à un voyage : nuit, recharge, sortie ou étape libre.
import { base, trouve, pose, supprimePassage, passagesDuVoyage, nouvelId, ajouteChoix, enregistre, STATUTS } from '../donnees.js';
import { aujourdhui, nombre } from '../calculs.js';
import { esc, entete, champ, chiffre, zone, puces, liste, toast } from '../ui.js';

const DEUX = [['idee', 'Prévu'], ['realise', 'Fait']];
const retour = p => p.voyage ? `#/v/${p.voyage}` : `#/l/${p.lieu}`;

export function formPassage(i, q) {
  let p = trouve('passages', i);
  if (!p) {
    const v = trouve('voyages', q.get('v')), l = trouve('lieux', q.get('l')), g = l ? l.genre : 'etape';
    if (!l && !v) return null;
    p = { genre: g, voyage: v?.id || null, lieu: l?.id || null, sens: q.get('s') || 'aller', statut: v ? (v.statut === 'realise' ? 'realise' : 'idee') : g === 'ev' ? 'realise' : 'idee',
      date: v ? (g === 'heb' ? v.debut : v.forme === 'trajet' ? (q.get('s') === 'retour' ? v.fin : v.debut) : '') : g === 'ev' ? aujourdhui() : '', fin: v && g === 'heb' ? v.fin : '' };
  }
  const l = trouve('lieux', p.lieu), g = p.genre, route = g === 'ev' || g === 'etape';
  const titre = l ? l.nom : p.id ? 'Étape' : 'Nouvelle étape';
  // Seules les recharges se rattachent à un trajet isolé.
  const voyages = base.voyages.filter(v => g === 'ev' || v.forme === 'voyage' || v.id === p.voyage).sort((a, b) => (b.debut || '9').localeCompare(a.debut || '9'));
  return entete(titre, retour(p), l && p.id ? `<a class="mini" href="#/l/${l.id}">Voir la fiche</a>` : '') + `<form data-form="passage" data-id="${p.id || ''}" data-g="${g}" data-l="${p.lieu || ''}" data-v="${p.voyage || ''}">
  ${g === 'etape' ? champ('Nom', 'nom', p.nom, 'required maxlength="200" placeholder="Départ maison, pause déjeuner, ville…"') : `<label class="champ"><span>Voyage (facultatif)</span><select name="voyage"><option value="">Hors voyage</option>${voyages.map(v => `<option value="${v.id}" ${v.id === p.voyage ? 'selected' : ''}>${esc(v.nom)}</option>`).join('')}</select></label>`}
  ${puces('Statut', 'statut', route ? DEUX : Object.entries(STATUTS), route && p.statut !== 'realise' ? 'idee' : p.statut)}
  ${route ? puces('Partie du trajet', 'sens', [['aller', 'Aller'], ['place', 'Sur place'], ['retour', 'Retour']], p.sens) : ''}
  <div class="duo">${g === 'heb' ? champ('Arrivée', 'date', p.date, 'type="date"') + champ('Départ', 'fin', p.fin, 'type="date"') : champ('Date', 'date', p.date, 'type="date"') + champ('Heure', 'heure', p.heure, 'type="time"')}</div>
  ${g === 'ev' ? `<div class="duo">${chiffre('Énergie (kWh)', 'kwh', p.kwh)}${chiffre('Durée (min)', 'minutes', p.minutes)}</div>` : ''}
  ${chiffre(g === 'heb' ? 'Prix du séjour (€)' : 'Coût (€)', 'prix', p.prix)}
  ${g === 'heb' || g === 'act' ? `${liste('Réservé via', 'plateforme', 'plat', p.plateforme)}${champ('Référence de réservation', 'reference', p.reference, 'maxlength="100"')}${champ("Annulation possible jusqu'au", 'annulation', p.annulation, 'type="date"')}` : ''}
  ${zone('Notes', 'notes', p.notes)}
  <p class="erreur" role="alert"></p><button class="bouton plein ${g}">Enregistrer</button></form>
  ${p.id ? `<button class="bouton danger" data-act="supprime-passage" data-id="${p.id}">${p.voyage ? 'Retirer du voyage' : 'Supprimer'}</button>` : ''}`;
}

export function enregistrePassage(f, { id, g, l, v }) {
  const t = k => (f.get(k) || '').trim(), av = trouve('passages', id);
  const n = (k, lib) => { if (t(k) && nombre(t(k)) === null) throw new Error(`${lib} : nombre attendu.`); return nombre(t(k)); };
  if (g === 'heb' && t('date') && t('fin') && t('fin') <= t('date')) throw new Error("Le départ doit être après l'arrivée.");
  if (g === 'heb' && t('fin') && !t('date')) throw new Error("Indiquer aussi la date d'arrivée.");
  const voyage = g === 'etape' ? v : t('voyage') || null, sens = t('sens') || 'aller';
  const memes = voyage ? passagesDuVoyage(voyage).filter(p => p.sens === sens && p.id !== id) : [];
  const ordre = av && av.voyage === voyage && av.sens === sens ? av.ordre : Math.max(-1, ...memes.map(p => p.ordre)) + 1;
  const p = { id: id || nouvelId(), genre: g, voyage, lieu: l || null, nom: t('nom'), statut: t('statut') || 'idee', sens, ordre, date: t('date'), fin: t('fin'), heure: t('heure'),
    prix: n('prix', 'Montant'), kwh: n('kwh', 'Énergie'), minutes: n('minutes', 'Durée'), plateforme: t('plateforme'), reference: t('reference'), annulation: t('annulation'), notes: t('notes') };
  if (t('plateformeAutre')) p.plateforme = ajouteChoix('plat', t('plateformeAutre'));
  pose('passages', p);
  const vo = trouve('voyages', voyage);
  if (vo?.statut === 'idee' && g === 'heb' && p.statut === 'reserve' && av?.statut !== 'reserve' && confirm(`Passer aussi « ${vo.nom} » en Réservé ?`)) { vo.statut = 'reserve'; enregistre(); }
  return retour(p);
}

export function retirePassage(i) {
  const p = trouve('passages', i);
  if (!confirm(p.voyage && p.lieu ? 'Retirer cet élément du voyage ? La fiche reste dans le carnet.' : 'Supprimer cet élément ?')) return null;
  supprimePassage(i); toast('Élément retiré'); return retour(p);
}
