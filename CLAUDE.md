# Règles pour Croquette

Ce dépôt peut être **public**. Ne jamais y mettre de données privées :
- pas de clés d'API, mots de passe, jetons ou secrets (même « temporaires ») ;
- pas d'adresses courriel, numéros de téléphone, noms de proches, contenu de courriels ou d'agenda ;
- pas de fichiers `.env` ni d'exports de données personnelles.

Les données personnelles de Louis restent dans ses comptes (Google Agenda, Gmail via les connecteurs Claude) ou dans son navigateur (localStorage). Si une future fonction a besoin d'un secret, il doit vivre hors du dépôt (variable d'environnement, service sécurisé), jamais dans le code.

Avant chaque commit, vérifier qu'aucune donnée privée n'est incluse.
