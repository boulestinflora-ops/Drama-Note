# Drama notes — version publique

Appli web installable (PWA) pour noter ses K-dramas et jouer à deux.
Sans étape de compilation : des fichiers statiques + une petite fonction Vercel.

| Dossier / fichier | Rôle |
|---|---|
| `index.html`, `styles.css`, `js/app.js` | L'interface |
| `js/config.js` | **À remplir** : adresse et clé publique Supabase |
| `js/api.js` | Accès aux données Supabase |
| `js/api-demo.js` | Mode démo (`/?demo=1`) : tout reste dans le navigateur |
| `api/tmdb.js` | Fonction Vercel qui interroge TMDB (variable `TMDB_TOKEN`) |
| `supabase/schema.sql` | Tables et règles de sécurité, à lancer une fois dans Supabase |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installation sur téléphone |
| `confidentialite.html`, `mentions-legales.html` | Pages légales (**à compléter** : passages surlignés) |
| `tests/` | Tests de sécurité de la base et de l'interface |

Le guide de mise en ligne pas à pas est fourni à part.

Licences : supabase-js (MIT, `vendor/LICENSE-supabase.txt`), polices sous SIL OFL (`fonts/LICENSE-OFL.txt`).
Données et images de séries : TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.

## Mise à jour « Version 2 » (décembre 2026)

Mode pari par salon, points figés à la révélation, ressenti par épisode, corbeille, revisionnage, critères perso, tier list, stats, journal, bilan.
L'appli marche avant et après la mise à jour de la base : tant que la base n'est pas à jour, les fonctions qui ont besoin des nouvelles colonnes
sont masquées ou signalées.

Pour activer tout : Supabase › SQL Editor › New query › coller **tout** `supabase/schema.sql` › Run (sans risque, il peut être relancé).

Tests : `python3 -m http.server 8770` dans ce dossier, puis `python3 tests/ui.py` et `python3 tests/ui2.py` (mode démo) ;
`python3 tests/rls_test.py` (règles de sécurité, sur un Postgres local).
