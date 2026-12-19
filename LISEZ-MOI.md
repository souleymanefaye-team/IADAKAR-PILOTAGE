# Plateforme de pilotage et suivi – IA de Dakar (Cloudflare + GitHub + VS Code)

**Tout est chez Cloudflare** : le site (**Pages**), l'API (**Pages Functions**, dossier `functions/`) et la base de données (**D1**, SQLite). Le code vit sur **GitHub** ; chaque `git push` redéploie le site. Aucun serveur à gérer, aucune carte bancaire requise (offres gratuites à cette échelle).

```
public/             le site (index.html)
functions/api/      l'API : connexion, droits, données, comptes
src/                configuration partagée (IEF, communes, champs) et hachage des mots de passe
migrations/         structure de la base D1
scripts/            création du premier administrateur
wrangler.toml       liaisons du site à D1 et Workers AI
.github/workflows/  migrations automatiques (facultatif)
```
**À installer** : VS Code, Node.js (LTS), Git. **Comptes** : GitHub, Cloudflare (gratuit).

## 1. Préparer la base (VS Code → Terminal → Nouveau terminal)
Ouvrir le dossier du projet (Fichier → Ouvrir le dossier), puis :
```
npm install
npx wrangler login
npx wrangler d1 create ia-dakar
```
La dernière commande affiche un `database_id` : le copier dans `wrangler.toml` à la place de `REMPLACER-PAR-LID-DE-LA-BASE`. Puis créer les tables :
```
npm run db:distante
```

## 2. Créer le premier administrateur
```
npm run admin -- "votre.adresse@exemple.com" "UnMotDePasseSolide"
```
(Mettre les deux valeurs entre guillemets. Le mot de passe fait 8 caractères minimum.)

## 3. Tester en local (facultatif)
```
npm run db:locale
npm run admin -- "test@exemple.com" "MotDePasse1" --local
npm run dev
```
Ouvrir http://localhost:8788.

## 4. GitHub
Dans VS Code : **Contrôle de code source → Initialiser le dépôt → Valider → Publier sur GitHub** (choisir **dépôt privé**). Ou :
```
git init && git add . && git commit -m "version initiale" && git branch -M main
git remote add origin https://github.com/VOTRE-COMPTE/ia-dakar-pilotage.git && git push -u origin main
```

## 5. Cloudflare Pages
1. https://dash.cloudflare.com → **Workers & Pages → Create → Pages → Connect to Git** → autoriser GitHub → choisir le dépôt.
2. **Framework preset : None** · **Build command : (vide)** · **Build output directory : `public`** → **Save and Deploy**. Laissez aussi la commande de déploiement vide : Pages gère lui-même le déploiement. Si une commande personnalisée est nécessaire, utilisez `npx wrangler pages deploy public` (et non `npx wrangler deploy`, réservé aux Workers). Ne connectez pas aussi ce dépôt à **Workers Builds** : c’est un projet Pages et le seul contrôle attendu après un push est **Cloudflare Pages**.
3. Le site est en ligne sur `https://<nom>.pages.dev` ; connectez-vous avec l'administrateur de l'étape 2.
4. Les bindings D1 (`DB`) et Workers AI (`AI`) sont déclarés dans `wrangler.toml`. Si Cloudflare indique qu'un binding manque, vérifiez dans **Settings → Bindings** que D1 est lié sous `DB` et Workers AI sous `AI`, puis relancez un déploiement.
5. Nom de domaine personnalisé : onglet **Custom domains** du projet.

## 6. Profils et droits (gérés par l'administrateur)
Tuile **Administration** de l'accueil : l'administrateur crée les comptes avec prénom, nom, e-mail, IEF de rattachement, téléphone et mot de passe (8 caractères minimum), puis attribue le profil. L'IEF est obligatoire pour tous les comptes ; pour les profils d'inspecteur et d'agent, elle doit correspondre au profil. L'administrateur peut aussi désactiver, réactiver ou supprimer un compte. Aucun utilisateur ne peut s'inscrire ni créer de compte.

| Profil | Rôle | Droits |
|---|---|---|
| `admin` | Administrateur | Tous les droits + gestion des comptes |
| `ia` | Inspection d'Académie | Tous les droits sur les données, toutes rubriques et IEF ; pas de gestion des comptes |
| `pl` | Planificateur | Consultation de tout, pilotage et calendrier de collecte |
| `i:<IEF>` | Inspecteur de l'IEF | Saisie, **validation**, suppression, registre des établissements et consultation des utilisateurs rattachés à son IEF |
| `a:<IEF>` | Agent de l'IEF | Saisie et modification (fiches non validées) pour son IEF |
| `b:<rubrique>` | Chargé de bureau | Saisie, validation, suppression, registre de sa rubrique, pour toutes les IEF |
| `c:<id>` | Profil personnalisé | Droits choisis par l'administrateur sur les rubriques autorisées, limités à l'IEF rattachée ; aucun accès à la gestion des comptes |

Circuit : l'agent saisit (« Saisi ») → l'inspecteur de l'IEF, l'Inspection d'Académie ou le chargé de bureau **valide** (« Validé », verrouillée pour les agents). L'administrateur ne peut pas modifier son propre profil ni sa propre activation (créer un second administrateur).

Dans **Administration**, l'administrateur peut créer un profil personnalisé en sélectionnant les rubriques et les droits de consultation, saisie/modification, validation/suppression/registre et calendrier. Les échéances personnalisées sont propres à l'IEF rattachée. Un profil ne peut être supprimé tant qu'il est attribué à un compte.

### Collecte, qualité et analyse
- **Importer** : les profils autorisés, y compris l'administrateur, peuvent charger un CSV (5 Mo maximum) pour une rubrique. Téléchargez le modèle, vérifiez l'aperçu, puis confirmez : les fiches sont ajoutées au statut « Saisi » ; les doublons, fiches existantes et données invalides sont écartés.
- **Saisie des données scolaires** : les rubriques Élémentaire, Cycle fondamental, Secondaire et Daara/EBJA comprennent aussi les nombres de tables-bancs en bon et mauvais état, tableaux, bureaux (mobilier), salles de classe fonctionnelles et non fonctionnelles.
- **Qualité** : filtrez par rubrique et type de contrôle, recherchez une anomalie, ouvrez les fiches à corriger, validez les saisies autorisées, complétez les fiches manquantes et exportez un rapport CSV.
- **Pièces périodiques** : l’Inspection d’Académie configure les types et le nombre attendu par IEF et par mois. Chaque pièce est suivie individuellement avec les états « Traité », « En cours » ou « Non traité ». L’IA consulte les compteurs par IEF ; chaque IEF ne voit et ne modifie que son propre suivi.
- **Analyses** : comparez les effectifs et indicateurs par IEF, observez leur évolution par année, exportez le rapport en CSV et demandez à l'assistant IA une interprétation argumentée et des recommandations.
- **Synthèse DIPE** : l’outil réservé au DIPE présente les 10 sections et 19 tableaux du modèle. Les effectifs issus des fiches DIPE sont calculés automatiquement ; les autres indicateurs sont saisissables et sauvegardés par IEF et année scolaire. Le rapport peut être exporté en CSV ou imprimé en PDF. La consultation et la modification suivent les droits DIPE du profil.

## 7. Exploitation
- **Mise à jour du site** : modifier dans VS Code → valider → synchroniser (push) : Cloudflare redéploie seul.
- **Évolution de la base** : ajouter une migration SQL avec le prochain numéro séquentiel (la dernière actuelle est `0005_periodic_pieces.sql`), puis exécuter `npm run db:distante` avant de déployer le code qui l'utilise, ou appliquer les migrations automatiquement via GitHub (secrets `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID`, jeton avec la permission « D1 : Edit »).
- **Sauvegarde** : `npm run sauvegarde` (fichier `sauvegarde.sql`, non versionné). Cloudflare D1 propose aussi la restauration à un instant donné (Time Travel).
- **Si vous modifiez les rubriques ou champs** dans `public/index.html`, mettez à jour `src/config.js` (même liste) : l'API refuse les données absentes de cette liste.

## Sécurité et limites
- Mots de passe hachés (PBKDF2-SHA256), sessions de 12 h en cookie `HttpOnly`/`Secure`/`SameSite=Strict`, blocage après 10 échecs de connexion, droits et validations vérifiés **côté serveur**. Les profils standard conservent leurs accès existants ; les profils personnalisés sont limités côté API à leur IEF et à leurs rubriques, sans droit de gestion des comptes.
- Dépôt GitHub **privé** recommandé. Aucun secret n'est stocké dans le dépôt.
- L'assistant IA utilise Cloudflare Workers AI (`@cf/meta/llama-3.1-8b-instruct`) à la demande. Seuls des indicateurs agrégés, l'année, la rubrique et les IEF autorisées sont transmis ; aucune donnée nominative ou fiche brute ne l'est. Les réponses sont des aides à l'analyse et doivent être vérifiées. L'usage de Workers AI peut entraîner une facturation selon le forfait Cloudflare.
- Si la connexion renvoie l'erreur **1102** (dépassement du temps de calcul de l'offre gratuite lors du hachage du mot de passe), passer à l'offre Workers payante (environ 5 $/mois) : le reste de l'application fonctionne dans l'offre gratuite.
