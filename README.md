# TravelBook

Carnet de voyage pour iPhone : voyages, stations de recharge, hébergements, activités et carte.
Aucun compte ni serveur : les données restent sur le téléphone, jamais dans ce dépôt. L'application fonctionne hors ligne une fois ouverte, sauf le fond de carte et la recherche d'adresse (OpenStreetMap), et les suggestions d'adresses (Photon, puis géocodage IGN).

## Mise en ligne

Settings → Pages → *Deploy from a branch* → `main`, dossier `/ (root)`.
Sur iPhone : ouvrir l'adresse dans Safari, puis Partager → Sur l'écran d'accueil.
Commencer la saisie depuis l'icône : Safari et l'application installée ont chacun leurs données.

## Organisation

- **Fiches** (`lieux`) : une station, un hébergement ou une activité, enregistré une seule fois.
- **Voyages** (`voyages`) : statut Idée, Réservé ou Réalisé. Un trajet isolé est un voyage dont `forme` vaut `trajet` (Prévu ou Fait).
- **Passages** (`passages`) : le lien entre une fiche, une date et éventuellement un voyage. Les transports (`tra`), étapes libres (`etape`) et frais (`frais`) n'ont pas de fiche.

| Fichier | Rôle |
|---|---|
| `js/donnees.js` | Stockage, listes de types, sauvegarde |
| `js/calculs.js` | Dates, programme, budget, distances |
| `js/adresses.js` | Suggestions de villes et d'adresses |
| `js/vues/` | Un fichier par écran |
| `sw.js` | Hors connexion. À chaque nouveau fichier : compléter `FICHIERS` et changer `CACHE` |

## Tests

`node --test`

Carte : [Leaflet](https://leafletjs.com) (licence dans `lib/leaflet`), données © contributeurs OpenStreetMap.
