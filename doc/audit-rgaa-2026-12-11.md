# Audit RGAA 4.1.2 — FiereLink, 11 décembre 2026

**Résultat : 98 % des critères applicables respectés (73 sur 74), « partiellement conforme ».**
106 critères : 73 conformes, 1 non conforme, 32 non applicables. Taux = conformes / (conformes + non conformes), arrondi à l'entier inférieur.

## Méthode et limites

- 142 pages testées automatiquement avec axe-core 4.14.1 (règles WCAG 2.1 A/AA, plus 2.2 AA et bonnes pratiques pour information), sous quatre profils : visiteur (17), administrateur (55), organisateur (51), bénévole (19). Version française.
- Vérifications automatisées complémentaires : parcours au clavier (focus visible sur les 25 premiers arrêts de chaque page), affichage à 320 px de large, espacement du texte augmenté (WCAG 1.4.12), structure des tableaux, titres, zones.
- Vérifications manuelles : lien d'évitement, fenêtres et menus déroulants (focus, Échap), relecture du code des composants partagés (champs, récapitulatif d'erreurs, tableaux, carte).
- **Non fait** : aucun test avec lecteur d'écran (NVDA, JAWS, VoiceOver), pas de validation W3C du code source, pas d'audit des versions EN/IT/CO page par page. Un audit externe trouverait probablement d'autres défauts : ce taux est celui d'une auto-évaluation.
- Résultats axe-core restants, hors RGAA 4.1.2 : `target-size` (WCAG 2.2, repères de carte serrés), `landmark-unique` (bonne pratique : plusieurs régions « carte »).

## Corrections apportées par cette branche

Fenêtre « Accessibilité » retirée (focus qui s'échappait et se perdait, 7.1) ; sélecteur de langue en bouton déplié et nom accessible reprenant le texte visible (7.1, 6.1) ; repères de carte nommés (7.1) ; affichage sans défilement horizontal à 320 px (10.11) ; contraste des bordures de champs (3.3) ; légendes d'images (1.9) ; hiérarchie des titres de l'accueil (9.1) ; animation limitée dans le temps (13.8) ; Échap ferme les infobulles de la carte (10.13) ; bouton d'effacement de recherche traduit (8.7) ; plan du site (12.1, 12.3, 12.4) ; déclaration d'accessibilité et mention en pied de page sur toutes les pages.

## Reste à faire pour viser 100 %

- **8.7** : traduire les libellés codés en dur en français dans l'espace organisateur, et compléter la traduction corse (ou marquer `lang="fr"` les textes de repli).
- Faire tester les parcours principaux (inscription exposant, réservation, questionnaire, connexion) avec un lecteur d'écran.
- Ajouter une adresse de contact dédiée à l'accessibilité dans la déclaration.

## Grille

| Critère | Intitulé | Résultat | Remarque |
|---|---|---|---|
| **1. Images** | | | |
| 1.1 | Images porteuses d’information avec alternative | C | Photos en role="img" + aria-label, QR code avec alt |
| 1.2 | Images de décoration ignorées | C | SVG décoratifs en aria-hidden, alt="" sur les images décoratives |
| 1.3 | Alternative pertinente | C |  |
| 1.4 | Alternative des CAPTCHA / images-test | NA | Aucun CAPTCHA |
| 1.5 | Solution d’accès alternative au CAPTCHA | NA |  |
| 1.6 | Description détaillée si nécessaire | NA | Pas d’image complexe ; la carte a une liste équivalente |
| 1.7 | Description détaillée pertinente | NA |  |
| 1.8 | Images texte remplaçables par du texte | NA | Seul le logo contient du texte |
| 1.9 | Légendes d’images correctement reliées | C | figure role="figure" + aria-label reprenant la légende (corrigé) |
| **2. Cadres** | | | |
| 2.1 | Cadres avec titre | NA | Aucun iframe |
| 2.2 | Titre de cadre pertinent | NA |  |
| **3. Couleurs** | | | |
| 3.1 | Information pas donnée par la couleur seule | C | États avec texte (badges) |
| 3.2 | Contraste texte / fond | C | axe-core : aucune erreur sur 134 pages |
| 3.3 | Contraste des composants d’interface et éléments graphiques | C | Bordure des champs passée de 1,7:1 à 4,1:1 (corrigé) ; anneau de focus doré + halo violet |
| **4. Multimédia** | | | |
| 4.1 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.2 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.3 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.4 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.5 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.6 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.7 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.8 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.9 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.10 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.11 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.12 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| 4.13 | Médias temporels / non temporels | NA | Aucun média audio ou vidéo |
| **5. Tableaux** | | | |
| 5.1 | Résumé des tableaux complexes | NA | Pas de tableau complexe |
| 5.2 | Résumé pertinent | NA |  |
| 5.3 | Linéarisation des tableaux de mise en forme | NA | Pas de tableau de mise en forme |
| 5.4 | Titre des tableaux de données | C | caption |
| 5.5 | Titre pertinent | C |  |
| 5.6 | En-têtes déclarés | C | th scope="col" / scope="row" |
| 5.7 | Cellules reliées aux en-têtes | C |  |
| 5.8 | Pas d’éléments de données dans les tableaux de mise en forme | NA |  |
| **6. Liens** | | | |
| 6.1 | Liens explicites | C | Nom accessible reprenant le texte visible (sélecteur de langue et lien « Modifier » des créneaux corrigés) |
| 6.2 | Liens avec intitulé | C |  |
| **7. Scripts** | | | |
| 7.1 | Scripts compatibles avec les technologies d’assistance | C | Fenêtre « Accessibilité » retirée ; menu de langue en bouton déplié ; repères de carte nommés (corrigé) |
| 7.2 | Alternative pertinente aux scripts | C | Listes équivalentes à la carte |
| 7.3 | Scripts contrôlables au clavier | C | Carte Leaflet utilisable au clavier (flèches, +/−, Entrée sur les repères) |
| 7.4 | Changement de contexte annoncé | C |  |
| 7.5 | Messages de statut restitués | C | Région role="status" + récapitulatif d’erreurs role="alert" |
| **8. Éléments obligatoires** | | | |
| 8.1 | Type de document | C |  |
| 8.2 | Code source valide | C | Rendu React/Next.js ; pas de doublon d’id signalé |
| 8.3 | Langue par défaut | C | html lang |
| 8.4 | Code de langue pertinent | C |  |
| 8.5 | Titre de page | C | Toutes les routes ont un titre |
| 8.6 | Titre de page pertinent | C |  |
| 8.7 | Changements de langue indiqués | NC | Versions EN/IT/CO : textes non traduits affichés en français sans lang="fr" ; libellés codés en dur en français dans l’espace organisateur |
| 8.8 | Code de langue des changements valide | C | lang/hreflang sur le sélecteur de langue |
| 8.9 | Balises non utilisées à des fins de présentation | C |  |
| 8.10 | Sens de lecture | NA | Pas de langue de droite à gauche |
| **9. Structuration** | | | |
| 9.1 | Hiérarchie de titres pertinente | C | Cartes de foire passées de h3 à h2 sous le h1 de l’accueil (corrigé) |
| 9.2 | Structure du document (zones) | C | header / nav / main / footer |
| 9.3 | Listes correctement structurées | C |  |
| 9.4 | Citations | NA |  |
| **10. Présentation** | | | |
| 10.1 | Feuilles de style pour la présentation | C |  |
| 10.2 | Contenu visible présent sans CSS | C |  |
| 10.3 | Information compréhensible sans CSS | C |  |
| 10.4 | Lisible à 200 % | C |  |
| 10.5 | Couleurs de fond et de police déclarées ensemble | C |  |
| 10.6 | Liens distinguables du texte | C | Liens soulignés |
| 10.7 | Prise de focus visible | C | Vérifié au clavier, aucun élément sans indicateur |
| 10.8 | Contenus cachés ignorés | C |  |
| 10.9 | Information pas donnée par la forme ou la position seule | C |  |
| 10.10 | Idem (implémentation) | C |  |
| 10.11 | Pas de défilement horizontal à 320 px | C | Actions de section, fieldsets, cartes mobiles et tableau d’impression (corrigé) |
| 10.12 | Espacement du texte redéfinissable | C | Testé (1,5 interligne, 0,12 em…) : rien de tronqué |
| 10.13 | Contenus additionnels au survol / focus contrôlables | C | Échap ferme les infobulles de la carte (corrigé) |
| 10.14 | Contenus additionnels CSS accessibles au clavier | C |  |
| **11. Formulaires** | | | |
| 11.1 | Champs avec étiquette | C | label for |
| 11.2 | Étiquette pertinente | C |  |
| 11.3 | Étiquettes cohérentes | C |  |
| 11.4 | Étiquette accolée au champ | C |  |
| 11.5 | Champs de même nature regroupés | C | fieldset |
| 11.6 | Légende de regroupement | C | legend |
| 11.7 | Légende pertinente | C |  |
| 11.8 | Listes de choix regroupées | C |  |
| 11.9 | Intitulé de bouton pertinent | C |  |
| 11.10 | Contrôle de saisie pertinent | C | Erreurs reliées par aria-describedby + récapitulatif |
| 11.11 | Suggestions de correction | C |  |
| 11.12 | Données financières, juridiques ou personnelles modifiables / confirmables | C | Dossier exposant modifiable avant « Envoyer mon dossier » ; confirmations « Oui, supprimer » |
| 11.13 | Finalité des champs déductible (autocomplete) | C |  |
| **12. Navigation** | | | |
| 12.1 | Deux systèmes de navigation | C | Menu + plan du site (ajouté) |
| 12.2 | Menus et navigation cohérents | C |  |
| 12.3 | Plan du site pertinent | C |  |
| 12.4 | Plan du site atteignable de manière identique | C | Lien en pied de page sur toutes les pages |
| 12.5 | Moteur de recherche | NA | Pas de moteur de recherche global |
| 12.6 | Zones de regroupement atteignables ou évitables | C |  |
| 12.7 | Lien d’évitement | C | « Aller au contenu principal » testé |
| 12.8 | Ordre de tabulation cohérent | C |  |
| 12.9 | Pas de piège au clavier | C |  |
| 12.10 | Raccourcis clavier à une touche contrôlables | NA | Aucun |
| 12.11 | Contenus additionnels atteignables au clavier | C |  |
| **13. Consultation** | | | |
| 13.1 | Limite de temps contrôlable | NA |  |
| 13.2 | Pas d’ouverture de fenêtre sans action | C |  |
| 13.3 | Documents bureautiques en téléchargement | NA | Documents déposés par les utilisateurs |
| 13.4 | Version accessible pertinente | NA |  |
| 13.5 | Contenus cryptiques | C |  |
| 13.6 | Alternative aux contenus cryptiques | NA |  |
| 13.7 | Pas de flash | C |  |
| 13.8 | Contenu en mouvement contrôlable | C | Animation des fanions limitée à 4,8 s (corrigé) ; prefers-reduced-motion respecté |
| 13.9 | Orientation libre | C |  |
| 13.10 | Gestes complexes doublés | C | Boutons +/− sur la carte |
| 13.11 | Actions déclenchées au pointeur annulables | C |  |
| 13.12 | Pas de changement de contexte au mouvement de l’appareil | C |  |
