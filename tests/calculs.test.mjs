import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/calculs.js';
import { normalise } from '../js/donnees.js';
import { lisPhoton, lisIgn, tentatives } from '../js/adresses.js';

const p = x => ({ genre: 'act', date: '', fin: '', heure: '', ordre: 0, prix: null, statut: 'idee', annulation: '', ...x });

test('dates : changement de mois et heure d\'été', () => {
  assert.equal(C.ajoute('2027-03-27', 2), '2027-03-29');
  assert.equal(C.ecart('2027-03-27', '2027-04-01'), 5);
  assert.equal(C.estDate('2027-02-30'), false);
});
test('nombres à la française', () => {
  assert.equal(C.nombre('1 250,50 €'), 1250.5);
  assert.equal(C.nombre(''), null); assert.equal(C.nombre('abc'), null); assert.equal(C.nombre('0'), 0);
});
test('liens : seuls http et https passent', () => {
  assert.equal(C.lienWeb('Mon trajet https://abetterrouteplanner.com/?plan=1 ok'), 'https://abetterrouteplanner.com/?plan=1');
  assert.equal(C.lienWeb('camping.fr/lac'), 'https://camping.fr/lac');
  assert.equal(C.lienWeb('javascript:alert(1)'), '');
});
test('distance Paris - Lyon', () => assert.ok(Math.abs(C.distance({ lat: 48.8566, lon: 2.3522 }, { lat: 45.764, lon: 4.8357 }) - 392) < 3));
test('programme : nuits, départ, nuit libre et sans date', () => {
  const v = { debut: '2027-07-10', fin: '2027-07-13' };
  const r = C.programme(v, [p({ id: 'h', genre: 'heb', date: '2027-07-10', fin: '2027-07-12' }), p({ id: 'b', date: '2027-07-11' }), p({ id: 'a', date: '2027-07-11', heure: '09:00' }), p({ id: 's' })]);
  assert.equal(r.jours.length, 4);
  assert.deepEqual(r.jours.map(j => j.nuits.length), [1, 1, 0, 0]);
  assert.deepEqual(r.jours.map(j => j.nuitLibre), [false, false, true, false]);
  assert.equal(r.jours[2].departs[0].id, 'h');
  assert.deepEqual(r.jours[1].items.map(x => x.id), ['a', 'b']);
  assert.equal(r.sansDate[0].id, 's');
});
test('dépenses et annulations', () => {
  assert.equal(C.depenses([p({ prix: 0.1 }), p({ genre: 'ev', prix: 0.2 })]).total, 0.3);
  const a = [p({ annulation: '2027-07-05', statut: 'reserve' }), p({ annulation: '2027-07-05' }), p({ annulation: '2027-06-01', statut: 'reserve' })];
  assert.equal(C.annulations(a, '2027-07-01').length, 1);
});
test('import : données abîmées écartées', () => {
  const b = normalise({ voyages: [{ id: 'v', nom: 'Été', statut: 'x' }, { id: '"><b>' }], lieux: [{ id: 'l', genre: 'ev', nom: 'A', lat: 45, lon: 'z', lien: 'javascript:1' }],
    passages: [{ id: 'p', genre: 'ev', lieu: 'l', voyage: 'parti' }, { id: 'q', genre: 'heb', lieu: 'l' }] });
  assert.equal(b.voyages.length, 1); assert.equal(b.voyages[0].statut, 'idee');
  assert.equal(b.lieux[0].lat, null); assert.equal(b.lieux[0].lien, '');
  assert.equal(b.passages.length, 1); assert.equal(b.passages[0].voyage, null);
  assert.equal(normalise(null).voyages.length, 0);
});
test('anciennes données : un voyage sans forme reste un voyage', () => {
  const b = normalise({ voyages: [{ id: 'a', nom: 'A', statut: 'reserve' }, { id: 'b', nom: 'B', statut: 'reserve', forme: 'trajet' }] });
  assert.deepEqual(b.voyages.map(v => [v.forme, v.statut]), [['voyage', 'reserve'], ['trajet', 'idee']]);
});
test('récapitulatif : payé, acompte, recharge faite et frais par catégorie', () => {
  const d = C.depenses([p({ genre: 'heb', prix: 300, paiement: 'acompte', acompte: 90 }), p({ genre: 'tra', prix: 59.9, paiement: 'oui' }), p({ genre: 'ev', prix: 10.1, statut: 'realise' }), p({ genre: 'ev', prix: 5 }),
    p({ genre: 'frais', type: 'Péage', prix: 12.3, paiement: 'oui' }), p({ genre: 'frais', type: 'Péage', prix: 1, paiement: 'non' })]);
  assert.deepEqual([d.total, d.paye, d.reste], [388.3, 172.3, 216]);
  assert.deepEqual(d.autres, { 'Péage': 13.3 });
});
test('un trajet de nuit compte comme hébergement', () => {
  const r = C.programme({ debut: '2027-07-10', fin: '2027-07-12' }, [p({ genre: 'tra', date: '2027-07-10', fin: '2027-07-11' }), p({ genre: 'frais', date: '2027-07-20' })]);
  assert.deepEqual(r.jours.map(j => j.nuitLibre), [false, true, false]);
});
test('anciennes données : un passage réalisé est repris comme payé', () => {
  const b = normalise({ lieux: [{ id: 'l', genre: 'act', nom: 'Zoo' }], passages: [{ id: 'a', genre: 'act', lieu: 'l', statut: 'realise', prix: 20 }, { id: 'b', genre: 'act', lieu: 'l', statut: 'reserve', prix: 20 }, { id: 't', genre: 'tra', type: 'Train' }] });
  assert.deepEqual(b.passages.map(x => x.paiement), ['oui', 'non', 'non']);
});
test('devises : conversion, acompte et taux manquant', () => {
  const d = C.depenses([p({ genre: 'heb', prix: 190, devise: 'CHF', taux: 0.95, paiement: 'acompte', acompte: 95 }), p({ prix: 50, devise: 'EUR', paiement: 'oui' })]);
  assert.deepEqual([d.total, d.paye, d.reste], [250, 150, 100]);
  const f = x => normalise({ lieux: [{ id: 'l', genre: 'act', nom: 'Z' }], passages: [{ id: 'a', genre: 'act', lieu: 'l', prix: 5, ...x }] }).passages[0];
  assert.equal(f({}).devise, 'EUR'); assert.equal(f({ devise: 'USD', taux: 0 }).devise, 'EUR'); assert.equal(f({ devise: 'USD', taux: 1.1 }).taux, 1.1);
});
test('montants affichés', () => {
  const n = s => s.replace(/[\u00a0\u202f]/g, ' ');
  assert.equal(n(C.euros(14.2)), '14,20 €'); assert.equal(n(C.euros(1200)), '1 200 €'); assert.equal(n(C.euros(3.25)), '3,25 €'); assert.match(n(C.argent(12000, 'JPY')), /^12 000 /);
});
test('suggestions : adresse, ville et réponse abîmée', () => {
  const l = lisPhoton({ features: [
    { properties: { housenumber: '12', street: 'Rue du Lac', postcode: '74000', city: 'Annecy', country: 'France', osm_value: 'house' }, geometry: { coordinates: [6.13, 45.9] } },
    { properties: { name: 'Annecy', state: 'Auvergne-Rhône-Alpes', country: 'France', osm_value: 'city' }, geometry: { coordinates: [6.12, 45.89] } },
    { properties: { name: 'X' } }] });
  assert.equal(l.length, 2); assert.equal(l[0].adresse, '12 Rue du Lac'); assert.deepEqual([l[0].cp, l[0].ville, l[0].pays], ['74000', 'Annecy', 'France']); assert.equal(l[1].adresse, ''); assert.equal(l[1].ville, 'Annecy');
  assert.deepEqual(lisPhoton(null), []);
});
test('suggestions IGN et ordre des recherches', () => {
  const l = lisIgn({ features: [{ properties: { type: 'municipality', name: 'Auxerre', city: 'Auxerre', postcode: '89000' }, geometry: { coordinates: [3.57, 47.8] } }, { properties: { type: 'street', name: 'Rue de Paris', city: 'Auxerre', postcode: '89000' }, geometry: { coordinates: [3.57, 47.8] } }] });
  assert.deepEqual([l[0].adresse, l[0].ville, l[0].cp], ['', 'Auxerre', '89000']); assert.equal(l[1].adresse, 'Rue de Paris');
  const u = (...a) => tentatives(...a).map(x => new URL(x[0])).map(x => [x.host.split('.')[0], x.searchParams.get('q')].join(':'));
  assert.deepEqual(u('Auxerre', 'adresse', 'Poitiers'), ['photon:Auxerre, Poitiers', 'data:Auxerre, Poitiers', 'photon:Auxerre', 'data:Auxerre']);
  assert.deepEqual(u('Genève', 'ville', '', 'Suisse'), ['photon:Genève']);
});
test('ancienne adresse sur une ligne : code postal et ville séparés', () => {
  const f = x => { const l = normalise({ lieux: [{ id: 'l', genre: 'act', nom: 'N', ...x }] }).lieux[0]; return [l.adresse, l.cp, l.ville]; };
  assert.deepEqual(f({ adresse: 'Futuroscope, Avenue René Monory, 86360 Chasseneuil-du-Poitou', ville: 'Chasseneuil-du-Poitou' }), ['Futuroscope, Avenue René Monory', '86360', 'Chasseneuil-du-Poitou']);
  assert.deepEqual(f({ adresse: '12 rue du Lac', ville: 'Annecy' }), ['12 rue du Lac', '', 'Annecy']);
});
