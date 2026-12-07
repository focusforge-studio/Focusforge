# FocusForge — Application Web & Mobile (PWA)

Projet complet prêt à l'emploi, installable sur téléphone (iOS / Android) et ordinateur.

## Contenu du projet
- `index.html` : Configuration mobile + PWA (`manifest.json`)
- `src/App.jsx` : Application complète (Coach IA, Quêtes XP, Minuteur Focus, Synthétiseur Audio Web Audio API, Tunnel d'abonnement PRO, sauvegarde locale `localStorage`)
- `public/manifest.json` & `public/icon.svg` : Fichiers d'installation sur écran d'accueil mobile

## 1. Lancer l'application sur ton ordinateur
1. Installe **Node.js** (version 18 ou supérieure).
2. Ouvre un terminal dans ce dossier et exécute :
   ```bash
   npm install
   npm run dev
   ```
3. Ouvre l'adresse affichée (ex: `http://localhost:5173`).

## 2. Mettre l'application en ligne gratuitement (pour l'installer sur téléphone)
1. Crée un compte gratuit sur **Vercel** (`vercel.com`) ou **Netlify** (`netlify.com`).
2. Glisse-dépose ce dossier (ou connecte-le via GitHub).
3. Tu obtiens un lien `https://ton-appli.vercel.app`.
4. Ouvre ce lien sur ton smartphone (Safari sur iPhone ou Chrome sur Android) et appuie sur **"Ajouter à l'écran d'accueil"** : l'icône **FocusForge** s'installe comme une vraie application native.

## 3. Activer les vrais paiements (Stripe)
Dans `src/App.jsx`, remplace le bouton `Démarrer 7 jours d'essai gratuit` par ton lien de paiement **Stripe Payment Link** (créé gratuitement sur `dashboard.stripe.com` en 2 minutes sans code serveur).
