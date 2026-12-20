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
