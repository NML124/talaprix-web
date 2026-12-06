# Scraping : mode d’emploi admin

## Ce qui fonctionne sans clic

La veille continue même si aucun admin n’ouvre le dashboard. Au contrôle du
6 décembre 2026, 10 canaux de fournisseurs connus sont actifs : six sites web
programmés toutes les six heures et quatre pages Facebook programmées chaque jour.
Les vérifications de prix des offres inscrites se font également automatiquement.
Le gratuit passe en premier ; le budget API partagé reste limité à 1 USD par jour.
Ces limites bornent la collecte : elles ne garantissent pas une couverture exhaustive.

Le système collecte les publications, extrait les produits/prix et cherche les
correspondances. Une vérification indépendante contrôle les preuves. Les offres
certaines concernant des produits existants peuvent être publiées automatiquement
par un service distinct. Les nouveaux produits, médias et identités incertaines
restent à examiner. Un résultat inchangé peut produire un reçu d’observation sans
créer d’offre ni d’historique de prix supplémentaire.

## Lancer une collecte ponctuelle

1. Ouvrir **Scraping → Préparer une collecte** (feuillet **Essais**).
2. Pour un nouveau fichier : charger l’Excel des vendeurs, choisir « Publications
   depuis le », puis **Vérifier le fichier**. Le premier contrôle ne lance pas
   Apify ni OpenAI.
3. Choisir les limites et vérifier le budget total. Si des canaux payants sont
   présents, renseigner le crédit réellement disponible, les appels texte autorisés
   et confirmer le budget ; lancer avec **Démarrer la collecte**.
4. Suivre la campagne avec son identifiant dans le même feuillet ; l’arrêt y est
   disponible. Pour les canaux déjà dans le classeur, **Vérifier le prévol** prépare
   l’essai contrôlé correspondant.

Un import Excel et une campagne ponctuelle n’activent pas automatiquement une
nouvelle politique récurrente. Le rattachement de la boutique et de ses canaux doit
être validé avant l’inscription à la veille autorisée.

## Lire les onglets

- **Exécutions** : collectes enregistrées.
- **Données brutes** : publications/captures d’origine.
- **Traitement** : produits et prix extraits ; un candidat n’est pas encore une offre.
- **Correspondances** : rapprochement avec les boutiques et produits existants.
- **Médias** : images et leur état de validation.
- **Validation** : dossiers qui exigent une décision humaine.
- **Publication** : plans examinables avant envoi au catalogue public.
- **Journal** : tâches réussies/échouées et décisions.

## Carte de veille

La même carte apparaît dans la vue d’ensemble et dans Scraping, avec les couleurs
et la police du dashboard. Elle est actualisée toutes les 30 secondes lorsque la
page est visible, ainsi qu’au retour sur la page ; **Actualiser** permet une lecture
immédiate. Elle n’engage aucun coût fournisseur et ne déclenche aucune collecte.

- **Veille en cours** : une collecte automatique ou un contrôle de prix a un bail
  valide au moment de la lecture. Les deux compteurs restent distincts.
- **Veille automatique activée** : des canaux sont programmés ; aucune tâche n’a
  été observée en cours à cet instant. Cela ne remplace pas la supervision des services.
- **Veille des prix configurée** : des offres sont inscrites même si les nouvelles
  collectes de fournisseurs sont suspendues.
- **État indisponible** : le serveur n’a pas répondu correctement ; aucun ancien
  état de succès n’est présenté comme actuel.

Les échéances et dernières observations sont en heure locale du navigateur.
Le budget engagé inclut les réservations de sécurité ; il n’est pas le montant
facturé. Une petite tâche peut finir entre deux rafraîchissements.

## Livraison

Le détail nécessite la migration `046_automation_live_status.sql` du dépôt scraping,
la route GET `resource=automation` de la branche backend
`feat/TP-20261206-scraping-watch-status`, puis cette branche frontend.
Sans route, la carte affiche une indisponibilité ; sans migration, elle ne simule
pas les compteurs d’activité. Aucune politique, fréquence ou enveloppe financière
n’est changée par cette évolution.

## Vérification locale

Tests/lint/compilation admin ; six tests du composant (états, erreur, budget,
réponses anciennes, rafraîchissement, destruction) ; 32 captures Playwright dans le
shell réel, en clair/sombre à 1440 et 390 px. Les appels navigateur utilisent une
session synthétique et des réponses interceptées. Le contrôle a aussi corrigé une
colonne de grille des cartes récentes qui débordait de la vue d’ensemble sur mobile.
Le bloc Produits récents a été extrait dans un composant de présentation pour
respecter la limite de 300 lignes par template. La passerelle et la migration ont leurs tests d’accès et PostgreSQL isolés dans
leurs dépôts respectifs. Aucun scrape réel n’a été lancé pour ces validations.
