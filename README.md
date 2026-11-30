# Croquette

Assistante personnelle de Louis. Première version : une page web (`index.html`) avec Croquette au centre (une silhouette lumineuse faite de circuits, entourée de panneaux en verre) qui réagit quand elle écoute ou parle, un micro, et un tableau de bord (agenda, tâches, résumé du matin, courriels, projets).

Ouvrir `index.html` dans Chrome ou Edge pour essayer. Le micro demande une adresse https (ou un fichier local) pour fonctionner.

Le dossier `relais/` contient le relais Cloudflare (`croquette.js`) qui garde les clés secrètes hors du dépôt : `/voix` pour la voix ElevenLabs et `/cerveau` pour l'IA Claude. Les commandes locales (tâches, agenda, ville, météo) passent toujours en premier ; les autres questions vont à l'IA quand `AI_URL` est rempli.
