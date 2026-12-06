# Connexion du panneau admin

La maquette de connexion fournie le 6 décembre 2026 est appliquée uniquement
lorsque `privatePortal` est actif. Les composants publics conservent leur ancienne
présentation. Les écrans e-mail et code OTP partagent le nouveau panneau vert.

## Fichiers et assets

- `libs/users/feature-auth/src/lib/users-feature-auth/users-feature-auth.html` :
  classes de présentation privée, titre et emplacement des messages.
- `auth-private.css` : formulaire et feuille mobile, styles limités à `.tp-auth`.
- `auth-brand-panel.html`, `auth-brand-panel.ts` et `auth-brand-private.css` :
  panneau vert, lueurs, motif et vague. Les styles privés sont isolés du panneau
  public existant.
- `apps/admin/public/admin-assets/auth/motif.svg` et `vague.svg` : fichiers SVG
  de la maquette fournie. Le logo reste celui du projet :
  `/admin-assets/logo-talaprix.png` ; le PNG de prévisualisation n’est pas ajouté.

L’appel OTP, ses paramètres, la validation, la session, les guards et les
redirections sont inchangés. La modification TypeScript de `UsersFeatureAuth`
se limite à la référence du fichier CSS.

Les liens légaux restent des liens absolus vers le web client en production :
`https://talaprix.com/conditions-utilisation` et
`https://talaprix.com/confidentialite`. Leur réponse HTTP 200 et leur titre de page
ont été vérifiés. Aucun lien vers un fragment du domaine admin n’est utilisé.

## Vérifications

Le test Angular ajoute un contrôle de la présentation privée et des destinations
légales. Le test OTP existant vérifie désormais les paramètres exacts de l’envoi
et de la vérification du code. Aucun test n’est supprimé ou désactivé.

Playwright a parcouru l’application locale à 1440, 820 et 390 px : état initial,
erreur de validation, limite d’envoi, chargement, saisie du code, code invalide
et redirection finale vers Utilisateurs. Les appels Auth sont interceptés dans
une session de navigateur isolée : aucun vrai code n’est envoyé. Le contrôle
vérifie les hauteurs, l’absence d’ombre du bouton, l’absence de halo du champ,
le masquage du bloc Administration retiré et l’absence de débordement horizontal.
Les captures sont comparées aux références fournies, avec le logo du projet.
