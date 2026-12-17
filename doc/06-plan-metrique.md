# Plan simple et plan métrique

Le plan simple reste l’entrée par défaut de **Plan et stands**. Il conserve les zones, les stands, les inscriptions, les affectations et les fonctions de publication existantes. Enregistrer les saisies en cours avant de changer d’écran.

Pour préparer une implantation, sélectionner un site géolocalisé puis **Ouvrir le plan métrique · brouillon séparé**. Le nouveau plan est un brouillon privé partagé par les gestionnaires autorisés du site. Plusieurs personnes peuvent le consulter. En cas de conflit d’enregistrement, conserver une copie JSON avant de recharger. Ce fichier de secours contient le document interne, distinct du GeoJSON d’import.

- Choisir **Périmètre** puis poser trois points au minimum et fermer le tracé. Répéter pour ajouter un contour. On peut aussi prévisualiser puis ajouter un GeoJSON WGS84 Polygon ou MultiPolygon, longitude avant latitude, de 1 Mo maximum. Les contours intérieurs sont préservés.
- Les exclusions réduisent la surface exploitable. Les secteurs servent à organiser le dessin. Les recouvrements de terrains et d’exclusions sont comptés une seule fois.
- Choisir **Stand**. Saisir les dimensions en mètres puis cliquer sur le fond, ou faire glisser le pointeur pour dessiner un rectangle. Le cercle règle l’angle, le carré ajuste les dimensions. Les flèches déplacent le stand sélectionné de 1 cm, Maj + flèche de 10 cm lorsque le plan a le focus.
- **Plan 2D** permet de dessiner sans tuiles. **Carte** utilise le fournisseur de tuiles configuré. La précision des fonds et des coordonnées relevées limite le positionnement réel.
- Cliquer sur **Enregistrer** puis sur la flèche **Retour au plan simple**. Les modifications restent dans le brouillon. Le numéro identique de deux stands ne crée aucun lien.

## Architecture et validation

La migration Alembic 348abec927d1 ajoute la table des brouillons par site sans convertir les données historiques. La suppression du site supprime aussi son brouillon. Les anciennes géométries restent des repères en lecture seule. La publication publique continue à utiliser le plan simple.

Le document v1 utilise une projection Mercator transverse locale centrée sur les coordonnées du site lors du premier enregistrement. L’origine reste fixe. Axe X vers l’est, Y vers le nord, longueurs en millimètres et rotations horaires en centièmes de degré. Limites de 2 km, 128 surfaces, 10 000 sommets et 1 000 stands. Les conflits de révision sont refusés par le serveur. Les contrôles de collision et de sortie du terrain restent à développer.

Sur une base de test, appliquer les migrations avec `uv run alembic upgrade head` depuis back. Lancer `npm run check` à la racine. Depuis front/fierelink, exécuter `npm run e2e -- metric --project=desktop` avec la pile locale, les identifiants fictifs de la suite et E2E_BASE_URL. Pour le parcours complet, renseigner E2E_METRIC_URL avec l’URL locale de l’atelier d’un site de test vierge et géolocalisé. Ce test enregistre un terrain et un stand sur ce site. Sans cette variable, seuls les tests géométriques du module sont exécutés.
