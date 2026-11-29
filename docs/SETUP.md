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
4. **Authentication > Emails > Magic Link** : remplace le contenu par celui de
   `supabase/templates/code-connexion.html` et l'objet par « Ton code de connexion à Fin ».
   L'app se connecte par **code** et non par lien, pour fonctionner aussi depuis l'icône installée
   sur l'iPhone.
5. **Authentication > URL Configuration** : « Site URL » = `https://fin.abdennour.tech`.
6. **Project Settings > API** : note l'**URL du projet** et la clé **anon public**.

> Remarque : l'envoi d'e-mails intégré à Supabase est limité à quelques e-mails par heure, ce qui
> suffit pour tes connexions. On le branchera sur Resend en phase 4.

## 2. GitHub (publication)

1. Dépôt `fintech` > **Settings > Pages** > « Build and deployment » > Source : **GitHub Actions**.
2. **Settings > Secrets and variables > Actions > onglet Variables** > « New repository variable » :
   - `VITE_SUPABASE_URL` = l'URL du projet Supabase ;
   - `VITE_SUPABASE_ANON_KEY` = la clé anon public.

   Ce sont des valeurs publiques (elles finissent dans l'app de toute façon) ; la sécurité repose
   sur les inscriptions fermées et, à partir de la phase 2, sur les règles RLS de la base.
3. Relance la publication : **Actions > Publier sur GitHub Pages > Run workflow**.

## 3. Domaine fin.abdennour.tech

1. Chez l'hébergeur DNS d'`abdennour.tech`, ajoute un enregistrement :
   - type `CNAME`, nom `fin`, valeur `abdennourkerpro.github.io`.
2. Dépôt > **Settings > Pages** > « Custom domain » : `fin.abdennour.tech` (déjà prérempli grâce au
   fichier `public/CNAME`), puis coche **Enforce HTTPS** dès que GitHub le propose (quelques minutes
   à quelques heures après le DNS).

## 4. Vérifier

1. Ouvre `https://fin.abdennour.tech` : l'écran « Connexion » s'affiche.
2. Saisis ton adresse, reçois le code, connecte-toi : l'accueil « Bonjour » s'affiche.
3. Sur l'iPhone, dans Safari : Partager > « Sur l'écran d'accueil ».

## Développer en local

```bash
cp .env.example .env.local   # puis remplis les deux valeurs
npm install
npm run dev                   # http://localhost:5173
npm test
```
