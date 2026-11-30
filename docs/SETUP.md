# Mise en route (phase 1)

Ces étapes se font une seule fois. Compte environ 20 minutes. Tout est gratuit.

## 1. Supabase (données et connexion)

1. Crée un compte sur [supabase.com](https://supabase.com), puis un projet :
   - nom : `fintech` ;
   - région : Europe (Paris si proposée, sinon Francfort) ;
   - garde le mot de passe de la base dans ton gestionnaire de mots de passe.
2. **Authentication > Sign In / Providers > Email** :
   - laisse « Email » activé ;
   - désactive « Allow new users to sign up » (inscriptions fermées : toi seul pourras te connecter).
3. **Authentication > Users > Add user > Create new user** : ton adresse e-mail, sans mot de passe
   (coche « Auto Confirm User »).
4. **Authentication > URL Configuration** : « Site URL » = `https://fin.abdennour.tech`.
5. Note deux valeurs :
   - l'**URL du projet** : bouton vert **Connect** en haut de la page, ou **Integrations > Data API**
     (elle ressemble à `https://xxxxxxxxxxxx.supabase.co`) ;
   - la **Publishable key** : **Project Settings > API Keys**, ligne `sb_publishable_…`, bouton de
     copie (c'est l'ancienne clé « anon public »).

   **Ne copie jamais la « Secret key »** (`sb_secret_…`) : elle donne un accès total à ta base et ne
   doit apparaître nulle part, ni dans GitHub, ni dans l'app, ni dans un message.

La section suivante configure l'envoi des e-mails de connexion.

## 2. Resend (envoi des e-mails de connexion et des rappels)

Supabase n'autorise la modification du modèle d'e-mail que si les e-mails partent par ton propre
SMTP. L'app se connecte par **code** (et non par lien) pour fonctionner aussi depuis l'icône
installée sur l'iPhone, donc ce modèle est nécessaire. Resend est gratuit pour ton usage
(100 e-mails par jour) et sert aussi aux rappels de la phase 4.

1. Dans [Resend](https://resend.com), **Domains** : vérifie que `abdennour.tech` est bien
   **Verified** (SPF et DKIM en vert). Sinon, ajoute les enregistrements DNS indiqués.
2. **API Keys > Create API Key** : nom `supabase-fin`, permission « Sending access », domaine
   `abdennour.tech`. Copie la clé (elle ne s'affiche qu'une fois) dans ton gestionnaire de mots de
   passe.
3. Dans Supabase, **Authentication > Emails > Set up SMTP** (« SMTP Settings ») :
   - Sender email : `fin@abdennour.tech` (n'importe quelle adresse du domaine vérifié) ;
   - Sender name : `Fin` ;
   - Host : `smtp.resend.com` ;
   - Port : `465` ;
   - Username : `resend` ;
   - Password : la clé API de Resend.

   Enregistre.
4. **Authentication > Emails > Magic Link** : remplace le contenu par celui de
   `supabase/templates/code-connexion.html` (onglet « Source ») et l'objet par
   « Ton code de connexion à Fin ». Enregistre.
5. **Authentication > Rate Limits** : vérifie la limite d'e-mails par heure (avec un SMTP
   personnalisé elle est relevée ; garde une valeur raisonnable, par exemple 10).

> Si Resend refuse l'envoi (« domain not verified »), c'est presque toujours que le domaine de
> l'adresse d'expédition n'est pas celui vérifié dans Resend.


## 3. GitHub (publication)

1. Dépôt `fintech` > **Settings > Pages** > « Build and deployment » > Source : **GitHub Actions**.
2. **Settings > Secrets and variables > Actions > onglet Variables** > « New repository variable » :
   - `VITE_SUPABASE_URL` = l'URL du projet Supabase ;
   - `VITE_SUPABASE_ANON_KEY` = la **Publishable key** (le nom de la variable garde « ANON » car le
     code l'attend ainsi).

   Ce sont des valeurs publiques (elles finissent dans l'app de toute façon) ; la sécurité repose
   sur les inscriptions fermées et, à partir de la phase 2, sur les règles RLS de la base.
3. Relance la publication : **Actions > Publier sur GitHub Pages > Run workflow**.

## 4. Domaine fin.abdennour.tech

1. Chez l'hébergeur DNS d'`abdennour.tech`, ajoute un enregistrement :
   - type `CNAME`, nom `fin`, valeur `abdennourkerpro.github.io`.
2. Dépôt > **Settings > Pages** > « Custom domain » : `fin.abdennour.tech` (déjà prérempli grâce au
   fichier `public/CNAME`), puis coche **Enforce HTTPS** dès que GitHub le propose (quelques minutes
   à quelques heures après le DNS).

## 5. Vérifier

1. Ouvre `https://fin.abdennour.tech` : l'écran « Connexion » s'affiche.
2. Saisis ton adresse, reçois le code, connecte-toi : l'accueil « Bonjour » s'affiche.
3. Sur l'iPhone, dans Safari : Partager > « Sur l'écran d'accueil ».

## 6. Phase 2 : créer les tables du profil et du plan

À faire une seule fois, après la fusion de la phase 2 (le script peut être relancé sans risque).

1. Ouvre ton projet Supabase, puis **SQL Editor** dans le menu de gauche.
2. Clique sur **New query**.
3. Copie tout le contenu de [`supabase/migrations/20261130000000_profil_et_plan.sql`](../supabase/migrations/20261130000000_profil_et_plan.sql), colle-le, puis clique sur **Run**.
4. Le résultat doit afficher « Success. No rows returned ». Dans **Table Editor**, tu vois maintenant `profiles`, `profile_versions` et `plans`, chacune marquée « RLS enabled ».

Sans cette étape, les écrans « Mon profil » et « Ton plan » affichent une erreur de lecture.

## 7. Vérification automatique des tarifs (rien à configurer)

Chaque lundi vers 7 h, et à chaque publication, GitHub relit gratuitement les pages officielles de tarifs listées dans `src/data/fee-checks.json`. L'app affiche ensuite « vérifiés le … » sous chaque plateforme.

Si un tarif attendu n'apparaît plus sur sa page, une issue « Tarifs à revérifier » s'ouvre sur le dépôt et GitHub t'envoie un e-mail. L'app affiche alors « à revérifier » sous la plateforme concernée, jusqu'à la mise à jour du catalogue.

## 8. Phase 3 : créer la table des comptes

À faire une seule fois, après la fusion de la phase 3 :

1. Supabase > **SQL Editor** > **New query**.
2. Colle tout le contenu de [`supabase/migrations/20261201000000_comptes.sql`](../supabase/migrations/20261201000000_comptes.sql), puis **Run**.
3. Dans **Table Editor**, la table `accounts` apparaît, marquée « RLS enabled ».

Sans cette étape, l'écran « Mes comptes » affiche une erreur de lecture.

## 9. Phase 4 : point du mois et rappel par e-mail

Le rappel est envoyé par Supabase lui-même, chaque matin, via l'API de Resend. C'est gratuit et il n'y a aucun serveur à gérer. La clé Resend reste dans le coffre chiffré de Supabase (Vault) et n'est jamais dans le code.

1. **Créer les tables et la tâche planifiée.** Supabase > **SQL Editor** > **New query** : colle tout le contenu de [`supabase/migrations/20261202000000_point_du_mois.sql`](../supabase/migrations/20261202000000_point_du_mois.sql), puis **Run**.
   - Si une erreur parle de `pg_cron` ou `pg_net`, active ces deux extensions dans **Database > Extensions**, puis relance le script.
2. **Ranger la clé Resend dans le coffre.** Dans Resend, **API Keys > Create API Key** : nom `fin-rappels`, permission « Sending access », domaine `abdennour.tech`. Puis, dans une nouvelle requête du SQL Editor, remplace `re_xxx` par ta clé et lance :

   ```sql
   select vault.create_secret('re_xxx', 'resend_api_key');
   ```

   Efface ensuite la requête : la clé ne doit pas rester dans l'historique de l'éditeur.
3. **Tester tout de suite.** Lance `select public.send_monthly_reminders(true);`. Le résultat doit être `1`, et l'e-mail « Ton point du mois : 2 minutes » arrive dans ta boîte en moins d'une minute. Sinon, regarde **Resend > Logs**.

Le rappel part ensuite le jour choisi dans l'écran « Point du mois » (le 5 par défaut), vers 8 h.

## 10. Phase 5 : suivi et bilan

Supabase > **SQL Editor** > **New query** : colle tout le contenu de [`supabase/migrations/20261203000000_suivi.sql`](../supabase/migrations/20261203000000_suivi.sql), puis **Run**. Le script crée la table des bilans et met à jour le rappel du mois : quand un bilan est dû (6, 12, 18 et 24 mois après ton premier versement, puis tous les ans), l'e-mail du mois le signale avec un lien vers l'écran « Bilan ».

Rien d'autre à faire : la clé Resend déjà rangée dans le coffre est réutilisée. Pour vérifier, `select public.send_monthly_reminders(true);` doit toujours renvoyer `1`.

Le taux du Livret A utilisé pour la comparaison est écrit dans le code avec sa date (`src/domain/tracking.ts`). Il change le 1er février et le 1er août : après la prochaine révision, l'app affiche un avertissement jusqu'à sa mise à jour.

## 11. Phase 6 : retraits

Supabase > **SQL Editor** > **New query** : colle tout le contenu de [`supabase/migrations/20261204000000_retraits.sql`](../supabase/migrations/20261204000000_retraits.sql), puis **Run**. Le script crée la table des retraits et met à jour le rappel du mois : à l'échéance de retrait (selon le rythme de ton profil), l'e-mail du mois le signale avec un lien vers l'écran « Mon retrait ».

Pour vérifier, `select public.send_monthly_reminders(true);` doit toujours renvoyer `1`.

Les règles fiscales utilisées pour l'estimation (prélèvements sociaux, impôt, abattement) sont écrites dans `src/domain/withdrawals.ts` avec leur date de relevé.

## Développer en local

```bash
cp .env.example .env.local   # puis remplis les deux valeurs
npm install
npm run dev                   # http://localhost:5173
npm test
```
