# Présentation de la progression et du budget

La carte affiche une barre non interactive avec un pourcentage mesuré : offres
contrôlées une fois dans la journée / offres inscrites à la veille. Elle indique
aussi les canaux collectés. Le calcul est arrondi vers le bas : 100 % n’apparaît
que lorsque toutes les offres du dénominateur ont été contrôlées. Sans mesure ou
avec un dénominateur nul, aucun pourcentage n’est inventé. Le contrôle terminé peut
ne pas avoir produit de prix exploitable. Les compteurs repartent chaque jour,
selon Europe/Paris, et le parc inscrit peut évoluer.

L’encart Compte Apify, son état « À vérifier », les montants et le lien de
facturation sont retirés à la demande de l’admin. Le budget TalaPrix du jour reste
visible sur toute la largeur, sous la forme « 0,40 / 0,60 USD », avec
les libellés « Engagés / Restants ». Les légendes sous les barres sont espacées
de 16 px. Une alerte ponctuelle demeure uniquement lorsqu’une
limite Apify ou un refus de paiement est effectivement signalé ; aucune mention
« disponibilité inconnue » n’encombre la carte.

Le bouton d’actualisation utilise la classe partagée `workbook-refresh`, comme
celui du haut de la page. Son icône est remplacée par le même indicateur tournant
pendant la requête réelle, puis revient à son état normal à la fin. Le bouton
reste nommé pour les lecteurs d’écran, désactivé pendant le chargement, et respecte
la préférence de réduction des animations via le style commun existant.

Le détail reprend les dernières observations et la prochaine collecte. Le footer
est raccourci ; les cartes héritent du thème et de la police du dashboard. Elles
restent actualisées toutes les 30 secondes sur une page visible. Les métadonnées
Apify sont rafraîchies côté worker toutes les cinq minutes ; le navigateur ne reçoit
aucun jeton et ne contacte pas Apify.

Le backend correspondant est la branche `feat/TP-20261206-watch-progress-apify` de
`Merdi-dev12/talaprix-scraping-api`, migration `047_watch_progress_apify.sql` à appliquer
après sauvegarde avant le déploiement du worker. La route Edge existante suffit.
Sans ce backend, la carte indique que les compteurs sont en attente et que la
disponibilité Apify est inconnue.

Tests Angular (progression, zéro cible, vrai 100 %, erreurs et compte épuisé/inconnu),
lint et compilation admin réussis. Playwright a vérifié 48 captures à 1440 et 390 px,
en clair/sombre, ainsi que l’actualisation et les erreurs. Les appels des tests sont
interceptés avec une session synthétique. Aucun vrai lancement de collecte ne sert
à vérifier l’interface.

La carte est désormais réservée à la page Scraping et retirée de la vue d’ensemble.
Les titres du panneau admin utilisent Google Sans, le texte Google Sans Text,
chargés par le service officiel Google Fonts avec display=swap et une pile de
repli commune. Les styles restent limités à `.admin-app` et ne changent pas
la police du web client ou de la page de connexion. Les polices monospaces utiles
aux identifiants techniques sont conservées.
