# Recherche des utilisateurs — interface admin

Le nouvel écran remplace uniquement le contenu de l’onglet Utilisateurs (et de
l’écran Équipe qui réutilise ce composant). La sidebar, l’en-tête, les routes et
le sélecteur de thème du dashboard restent ceux de l’application.

## Présentation retenue

La maquette fournie sert de base. Les corrections demandées pendant la revue
priment sur ses valeurs : palette et police héritées du dashboard, titre à poids
500, champ de 52 px sur ordinateur et 44 px sur mobile. Les exemples cliquables
et la ligne « 3 caractères minimum · combinez nom et date » ont été retirés.
Le compteur demandé est conservé au-dessus du titre lorsqu’il est disponible.
Aucun compteur fictif n’est affiché en cas d’échec de son chargement.

Au départ, aucun annuaire, message vide ou avertissement ne s’affiche. Une recherche
explicite exige toujours trois caractères. Une réponse vide affiche « Aucun
utilisateur trouvé » et une suggestion pour préciser la saisie. Une panne affiche
une courte indication distincte, avec un bouton qui relance la même recherche.
Modifier ou effacer la saisie retire les résultats et messages précédents.

Les résultats sont regroupés dans une carte. Toute la ligne ouvre la fiche
existante. Les actions du compte sont disponibles dans cette fiche. Aucun tag de
critère reconnu n’est inventé : l’API ne fournit pas cette information.

## Confidentialité et contrat

Aucun endpoint, corps de requête, contrôle de session ou contrat de masquage n’est
modifié. Les recherches restent envoyées par POST. Le téléphone et l’e-mail restent
masqués par le serveur, et les champs de remplacement restent vides. Le composant
refuse les réponses anciennes sans `privacy_version: 1`.

Le backend correspondant est la branche `feat/TP-20261205-private-user-search`
du dépôt `Merdi-dev12/talaprix-supabase-api`. Sa migration
`20261205010000_private_admin_user_search.sql` et sa fonction `admin-users` doivent
être livrées ensemble. Fusionner le frontend seul ne rend pas les RPC disponibles.
Le workflow Edge existant n’applique pas les migrations SQL automatiquement.

## Vérification locale du 6 décembre 2026

- `nx run-many -t test lint build -p admin-feature-admin admin` : réussi, y compris
  la compilation Angular de production et ses vérifications de templates/types.
  Le budget maximal de compilation est conservé.
- Tests backend précédents relancés : 10 tests SQL et 8 tests HTTP réussis.
- Playwright sur l’application réelle, avec son shell : 20 captures à 1440 × 960
  et 390 × 844, en clair et sombre, pour les états initial, vide, erreur,
  chargement et résultats. Contrôles du thème partagé, de la police héritée,
  de l’absence de débordement horizontal, des hauteurs du champ, du seuil de
  saisie, de la relance, de l’effacement et de l’ouverture/fermeture de fiche.
- Les tests navigateur utilisent une session synthétique isolée et interceptent
  les appels API. Aucune donnée réelle n’est modifiée. Cette validation ne prouve
  pas que la migration ou la fonction ont été installées en production.
