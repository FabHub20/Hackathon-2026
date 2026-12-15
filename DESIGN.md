# CONTEXTE & MISSION

Lis d'abord le contexte du projet (`README.md`, `AGENTS.md` et le front Next.js existant).
Le backend FastAPI et les flux front sont déjà en place. Ta mission est une **refonte purement UI/UX et Accessibilité** du frontend Next.js (Tailwind, TypeScript, PWA) pour le pitch du hackathon.
**RÈGLE CRITIQUE :** Ne casse aucune route API, aucun appel backend, ni la gestion multilingue (`fr`, `it`, `co`). Concentre-toi uniquement sur le design system, la clarté UX pour seniors et le panneau d'accessibilité.

# DIRECTION ARTISTIQUE (ÉVITER LE DESIGN IA GÉNÉRIQUE)

Utilise strictement la palette définie dans le projet, mais traitée dans un style **« Éditorial & Patrimoine Corse »** (chaleureux, ultra-lisible en plein soleil, zéro effet SaaS générique : pas de glassmorphism, pas de dégradés flashy, pas d'ombres portées floues) :

- **Primaire :** `#5A3378` (Violet Petra Patrimonia) — pour les actions principales et l'état actif.
- **Secondaire :** `#D5B57B` (Or / Sable) — pour les accents, badges et repères visuels.
- **Fond principal :** `#FFFFFF` (et `#FAF8F5` léger pour les zones secondaires afin de reposer l'œil).
- **Texte & Bordures :** `#000000` pour les titres et bordures nettes (`1.5px solid`), `#333333` pour le corps de texte.
- **Typographie :** Charge **Atkinson Hyperlegible** (conçue pour la basse vision) pour le corps de texte et **Plus Jakarta Sans** (Bold) pour les titres.

# RÈGLES UX STRICTES (PUBLIC SENIOR & MOBILE-FIRST)

1. **Cibles tactiles géantes :** Tous les boutons, onglets et champs doivent faire au minimum `52px` de hauteur.
2. **Zéro icône orpheline :** Chaque icône doit toujours avoir son libellé texte visible à côté (traduit via le système i18n existant).
3. **1 écran = 1 tâche claire :** Aère les formulaires et le dashboard organisateur. Remplace les tableaux denses par de grandes cartes lisibles sur mobile, avec des badges de statut explicites (couleur + icône + texte).
4. **Navigation simplifiée :** Mets en avant le scénario du pitch (Préparer la foire → Planning bénévoles → Publier le programme) via une barre de navigation inférieure claire sur mobile, et un discret badge d'état réseau ("En ligne" / "Hors-ligne").

# MODULE D'ACCESSIBILITÉ GLOBAL (« CONFORT & VUE »)

Crée un composant réutilisable `<AccessibilityPanel />` (accessible depuis un bouton bien visible dans le header sur toutes les pages, publiques et organisateur), persisté dans `localStorage` :

1. **Taille du texte :** 3 paliers (`Normal`, `Grand +20%`, `Très grand +40%`) qui ajustent `document.documentElement.style.fontSize`.
2. **Mode Dyslexie :** Applique une classe globale augmentant `letter-spacing: 0.08em`, `word-spacing: 0.16em`, `line-height: 1.8`, alignement strict à gauche et police adaptée.
3. **Filtres Daltonisme :** Sélecteur (`Aucun`, `Protanopie`, `Deutéranopie`, `Tritanopie`) via des filtres SVG injectés dans le layout global.
4. **Contraste Renforcé :** Mode haut contraste strict (fond noir `#000` / texte jaune `#FFD700` ou fond blanc / bordures `#000` `2px`).
5. **Lecture vocale :** Bouton "Écouter la page" utilisant `window.speechSynthesis` (adapté à la langue active `fr-FR` / `it-IT`).

# PRIORITÉ D'EXÉCUTION & QUALITÉ

1. Mets d'abord en place les variables CSS / config Tailwind, les polices et le `<AccessibilityPanel />` dans le layout global.
2. Refonds en priorité les écrans montrés au pitch :
   - Page publique de la foire (programme, plan, offres locales, réservation 3 €).
   - Dashboard organisateur : gestion du programme + publication, gestion des bénévoles/créneaux, et suivi exposants.
3. Respecte strictement `AGENTS.md` : code modulaire, **aucun fichier de plus de 500 lignes**, et lance `npm run check` à la fin pour vérifier qu'il n'y a aucune erreur TypeScript ou lint.
