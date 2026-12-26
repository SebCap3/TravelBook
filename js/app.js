import { base, charge, enregistre, illisible, retireChoix } from './donnees.js';
import { icone, toast, position } from './ui.js';
import { suggere, ferme } from './adresses.js';
import { nombre, enEuros, euros } from './calculs.js';
import * as V from './vues/voyages.js';
import * as F from './vues/lieux.js';
import * as P from './vues/passages.js';
import * as C from './vues/carte.js';
import * as R from './vues/reglages.js';

const app = document.getElementById('app'), onglets = document.getElementById('onglets');
const ONGLETS = [['voyages', 'Voyages'], ['ev', 'EV'], ['heb', 'Hébergements'], ['act', 'Activités'], ['carte', 'Carte']];
const defilements = {};
let courant = '';

function route() {
  const [chemin, query] = (location.hash.slice(2) || 'voyages').split('?');
  return { p: chemin.split('/'), q: new URLSearchParams(query) };
}
function affiche() {
  const { p: [a, i, m], q } = route();
  let h, form = false;
  if (a === 'v') { form = i === 'nouveau' || m === 'modifier'; h = form ? V.formVoyage(i, q) : V.vueVoyage(i); }
  else if (a === 'l') { form = i === 'nouveau' || m === 'modifier'; h = form ? F.formLieu(i, q) : F.vueLieu(i); }
  else if (a === 'p') { form = true; h = P.formPassage(i, q); }
  else if (a === 'choisir' && F.filtres[i]) h = F.vueChoisir(i, q);
  else if (F.filtres[a]) h = F.vueLieux(a);
  else if (a === 'carte') h = C.vueCarte(q);
  else if (a === 'reglages') h = R.vueReglages();
  else if (a === 'voyages') h = V.vueVoyages();
  if (!h) { location.replace('#/voyages'); return; }
  C.detruis(); ferme();
  if (courant) defilements[courant] = window.scrollY;
  const meme = courant === location.hash; courant = location.hash;
  app.innerHTML = h;
  equivalent();
  // En saisie, les onglets disparaissent pour ne pas perdre le formulaire d'un geste.
  onglets.hidden = form;
  onglets.innerHTML = ONGLETS.map(([k, t]) => `<a href="#/${k}" class="${k}" ${k === a ? 'aria-current="page"' : ''}>${icone(k)}<span>${t}</span></a>`).join('');
  if (a === 'carte') C.monteCarte(q);
  window.scrollTo(0, meme || !form ? defilements[courant] || 0 : 0);
}
const va = h => { if (location.hash === h) affiche(); else location.hash = h; };
// Après une saisie, le formulaire ne doit pas rester dans l'historique.
const remplace = h => { if (location.hash === h) affiche(); else location.replace(h); };

function notePosition(p, texte) {
  const f = app.querySelector('form'); if (!f) return;
  f.lat.value = p.lat; f.lon.value = p.lon;
  document.getElementById('etat-position').textContent = texte;
}

function choisitSuggestion(c, s) {
  const f = c.form, genre = c.dataset.suggere;
  if (genre !== 'adresse' && genre !== 'ville') { c.value = s.lieu; return; }
  f.ville.value = s.ville || (genre === 'ville' ? s.lieu : ''); f.cp.value = s.cp; f.pays.value = s.pays;
  if (genre === 'ville') return;
  f.adresse.value = s.adresse;
  // Une commune seule est trop imprécise pour placer un repère.
  if (s.adresse) notePosition(s, 'Position : ' + [s.lieu, s.detail].filter(Boolean).join(', '));
}
// Affiche la valeur en euros sous un montant saisi dans une autre devise.
function equivalent() {
  const f = app.querySelector('form[data-form=passage]'), e = f?.querySelector('.equivalent'); if (!e) return;
  const taux = nombre(f.taux.value), prix = nombre(f.prix.value), d = f.devise.value;
  e.textContent = d !== 'EUR' && taux && prix ? `Soit ${euros(Math.round(enEuros(prix, { devise: d, taux }) * 100) / 100)}` : '';
}

const actions = {
  statut: d => { V.changeStatut(d.id, d.s); affiche(); },
  monte: d => { V.monte(d.id); affiche(); },
  'en-voyage': d => { V.enVoyage(d.id); affiche(); },
  'supprime-voyage': d => { if (V.retireVoyage(d.id)) remplace('#/voyages'); },
  'supprime-lieu': d => { const g = app.querySelector('form').dataset.g; if (F.retireLieu(d.id)) remplace('#/' + g); },
  'supprime-passage': d => { const h = P.retirePassage(d.id); if (h) remplace(h); },
  filtre: d => { const f = F.filtres[d.g].f; f.has(d.f) ? f.delete(d.f) : f.add(d.f); rafraichis(d.g); },
  'genre-carte': d => { C.basculeGenre(d.g); location.hash === '#/carte' ? affiche() : va('#/carte'); },
  'retire-choix': d => { retireChoix(d.k, d.n); affiche(); },
  exporte: async () => { await R.exporte(); affiche(); },
  ici: async (d, b) => { await occupe(b, 'Localisation…', async () => { F.poseIci(await position()); va('#/l/nouveau?g=ev&ici=1'); }); },
  'pos-gps': async (d, b) => occupe(b, 'Localisation…', async () => { const p = await position(); F.poseIci(p); notePosition(p, 'Position actuelle enregistrée'); }),
  'pos-adresse': async (d, b) => {
    const f = b.form, v = k => f[k].value.trim(), q = v('adresse') || v('ville') ? [v('adresse'), `${v('cp')} ${v('ville')}`.trim(), v('pays')].filter(Boolean).join(', ') : v('nom'), etat = document.getElementById('etat-position');
    if (!q) { etat.textContent = "Indiquer d'abord une adresse, une ville ou un nom."; return; }
    await occupe(b, 'Recherche…', async () => {
      let l; try { l = await F.chercheAdresse(q); } catch { throw new Error('Recherche impossible. Vérifier la connexion, ou placer le lieu sur la carte.'); }
      if (!l.length) throw new Error('Adresse introuvable. La simplifier, ou placer le lieu sur la carte.');
      etat.replaceChildren('Choisir le bon résultat :', ...l.map(x => { const e = document.createElement('button'); e.type = 'button'; e.className = 'resultat'; e.textContent = x.nom; e.onclick = () => { for (const k of ['cp', 'ville', 'pays']) if (!v(k)) f[k].value = x[k]; notePosition(x, 'Position : ' + x.nom); }; return e; }));
    });
  },
  'pos-carte': async (d, b) => { const f = b.form, p = await C.placeSurCarte(f.lat.value ? { lat: +f.lat.value, lon: +f.lon.value } : null, f.dataset.g); if (p) notePosition(p, 'Position choisie sur la carte'); },
};
async function occupe(b, texte, fn) {
  const t = b.textContent; b.disabled = true; b.textContent = texte;
  try { await fn(); } catch (e) { toast(e.message); } finally { b.disabled = false; b.textContent = t; }
}
function rafraichis(g) {
  const r = document.getElementById('resultats'), s = r.dataset.suite;
  r.innerHTML = F.resultats(g, s ? l => `#/p/nouveau?g=${g}&l=${l.id}&${s}` : undefined);
  app.querySelectorAll('[data-act=filtre]').forEach(b => b.setAttribute('aria-pressed', F.filtres[g].f.has(b.dataset.f)));
}

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) actions[b.dataset.act]?.(b.dataset, b); });
app.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, d = new FormData(f), x = f.dataset;
  try {
    remplace(x.form === 'voyage' ? V.enregistreVoyage(d, x.id, x.f) : x.form === 'lieu' ? F.enregistreLieu(d, x) : P.enregistrePassage(d, x));
  } catch (err) { f.querySelector('.erreur').textContent = err.message; }
});
app.addEventListener('focusout', e => { if (e.target.dataset.suggere) setTimeout(() => { if (document.activeElement !== e.target) ferme(); }, 250); });
app.addEventListener('input', e => {
  if (e.target.dataset.suggere) suggere(e.target, choisitSuggestion);
  if (['prix', 'taux'].includes(e.target.name)) equivalent();
  if (e.target.id === 'recherche') { F.filtres[e.target.dataset.g].q = e.target.value; rafraichis(e.target.dataset.g); }
  // Saisir une distance coche la commodité.
  if (e.target.classList.contains('min') && e.target.value) e.target.parentElement.querySelector('[type=checkbox]').checked = true;
});
app.addEventListener('change', async e => {
  if (e.target.id === 'tri') {
    const g = e.target.dataset.g;
    if (e.target.value === 'pres') { try { F.poseIci(await position()); } catch (err) { toast(err.message); e.target.value = F.filtres[g].tri; return; } }
    F.filtres[g].tri = e.target.value; rafraichis(g);
  }
  if (e.target.name === 'devise') {
    const f = e.target.form, d = e.target.value, b = f.querySelector('.devise');
    b.dataset.d = d; b.querySelector('.code').textContent = d; f.taux.value = String(base.taux[d] || '').replace('.', ','); equivalent();
  }
  if (e.target.id === 'suggestions') { base.suggestions = e.target.checked; enregistre(); }
  if (e.target.id === 'voyage-carte') { C.choisisVoyage(e.target.value); location.hash === '#/carte' ? affiche() : va('#/carte'); }
  if (e.target.id === 'import' && e.target.files[0]) { await R.importe(e.target.files[0]); affiche(); }
});

charge();
if (illisible) alert('Les données enregistrées sont illisibles. Une copie est conservée ; importer la dernière sauvegarde depuis les réglages.');
addEventListener('hashchange', affiche);
affiche();
navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js');
