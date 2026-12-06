# Présentation de la progression et du budget

La carte affiche une barre non interactive avec un pourcentage mesuré : offres
contrôlées une fois dans la journée / offres inscrites à la veille. Elle indique
aussi les canaux collectés. Le calcul est arrondi vers le bas : 100 % n’apparaît
que lorsque toutes les offres du dénominateur ont été contrôlées. Sans mesure ou
avec un dénominateur nul, aucun pourcentage n’est inventé. Le contrôle terminé peut
ne pas avoir produit de prix exploitable. Les compteurs repartent chaque jour,
selon Europe/Paris, et le parc inscrit peut évoluer.

Deux encarts séparent le budget TalaPrix du jour (plafond inchangé à 1 USD et
réservations incluses) de la marge avant limite d’usage Apify. Cette marge n’est
pas présentée comme un solde bancaire. Le compte Apify peut être disponible, limité
ou inconnu. L’alerte de limite ou de paiement n’est pas confondue avec une erreur de
connexion ou avec l’enveloppe quotidienne TalaPrix épuisée. La facturation s’ouvre
sur la console Apify sans rechargement ni modification de compte.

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
lint et compilation admin réussis. Playwright a vérifié 44 captures à 1440 et 390 px,
en clair/sombre, ainsi que l’actualisation et les erreurs. Les appels des tests sont
interceptés avec une session synthétique. Aucun vrai lancement de collecte ne sert
à vérifier l’interface.
