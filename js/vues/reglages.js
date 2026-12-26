import { base, sauvegarde, marqueExport, lisSauvegarde, remplace, NOMS_LISTES } from '../donnees.js';
import { aujourdhui, dateCourte } from '../calculs.js';
import { esc, entete, toast } from '../ui.js';

export function vueReglages() {
  const perso = Object.entries(base.listes).filter(([, l]) => l.length);
  return entete('Réglages', '#/voyages') + `<section class="bloc"><h2>Sauvegarde</h2>
  <p>Les données restent sur ce téléphone. Supprimer l'application de l'écran d'accueil les efface : garder une copie dans Fichiers ou iCloud Drive.</p>
  <p class="sous">${base.exporte ? `Dernière sauvegarde : ${dateCourte(aujourdhui(new Date(base.exporte)))}` : 'Aucune sauvegarde pour le moment'} · ${base.voyages.length} voyages, ${base.lieux.length} fiches</p>
  <button class="bouton plein" data-act="exporte">Exporter une sauvegarde</button>
  <label class="bouton">Importer une sauvegarde<input type="file" id="import" accept=".json,application/json"></label></section>
  ${perso.length ? `<section class="bloc"><h2>Choix ajoutés</h2><p class="sous">Les fiches qui les utilisent les gardent.</p>${perso.map(([k, l]) => `<h3>${NOMS_LISTES[k]}</h3>${l.map(n => `<div class="ligne"><span class="corps">${esc(n)}</span><button class="mini" data-act="retire-choix" data-k="${k}" data-n="${esc(n)}">Retirer</button></div>`).join('')}`).join('')}</section>` : ''}
  <section class="bloc"><h2>Suggestions d'adresses</h2><p>Pendant la saisie d'une ville ou d'une adresse, le texte tapé est envoyé au service Photon, puis à l'IGN si Photon ne trouve rien, pour proposer les lieux correspondants.</p>
  <label class="bascule"><input type="checkbox" id="suggestions" ${base.suggestions ? 'checked' : ''}> Proposer des adresses</label></section>
  <section class="bloc"><h2>Ce qui passe par Internet</h2><p>Le fond de carte et la recherche d'adresse interrogent OpenStreetMap, les suggestions d'adresses interrogent Photon et l'IGN, seulement quand on les utilise. Tout le reste fonctionne hors connexion.</p></section>`;
}

export async function exporte() {
  const nom = `TravelBook ${aujourdhui()}.json`, f = new File([sauvegarde()], nom, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; telecharge(f); }
  } else telecharge(f);
  marqueExport(); toast('Sauvegarde exportée');
}
function telecharge(f) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export async function importe(fichier) {
  let b;
  try { b = lisSauvegarde(await fichier.text()); } catch { alert("Ce fichier n'est pas une sauvegarde TravelBook."); return; }
  if ((base.voyages.length || base.lieux.length) && !confirm(`Remplacer les données de ce téléphone (${base.voyages.length} voyages, ${base.lieux.length} fiches) par celles du fichier (${b.voyages.length} voyages, ${b.lieux.length} fiches) ?`)) return;
  if (remplace(b)) toast('Sauvegarde importée');
}
