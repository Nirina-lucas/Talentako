# Base de données Talentako (Supabase)

Les migrations sont dans `db/migrations/`, numérotées. **On les applique à la main**, dans l'ordre :

1. Ouvrir Supabase → projet Talentako → **SQL Editor** → *New query*.
2. Coller le contenu de `001_profils_et_categories.sql`, cliquer **Run**.
3. Recommencer avec `002_…`, `003_…`, jusqu'à `008_…`.

Chaque fichier est **rejouable** : il n'efface rien et n'ajoute que ce qui manque (`if not exists`, `create or replace`, politiques supprimées puis recréées). Les tables du site actuel (`profiles`, `artworks`, `quotes`, `posts`, `replies`) sont conservées et complétées ; leurs données restent en place.

**001 à 008 appliquées le 16 décembre 2026, 009 le 17 décembre 2026, 010 le 21 décembre 2026, 011 le 29 décembre 2026** sur le projet zmqlwcvkybzjqkbcwvvp (sauvegarde des 5 tables prise juste avant, hors du dépôt).
Adaptations à la base réelle : la fonction existante `handle_new_user` (déclencheur `on_auth_user_created`) est mise à jour au lieu d'en ajouter une seconde ;
les contraintes `quotes_status_check` et `posts_topic_check` sont élargies en gardant les valeurs de l'ancien site, qui continue donc de fonctionner.

Les 8 fichiers ont été testés deux fois de suite sur une base PostgreSQL locale qui imite Supabase. Un parcours complet a aussi été joué avec les vrais droits d'accès : demande, offres confirmées, artiste choisi, acompte, remise, réception, avis, notifications.

## Ce que contient chaque migration

| Fichier | Contenu |
|---|---|
| 001 | Profils enrichis (contacts, réseaux, visibilité, `onboarded`), 20 catégories d'art, création automatique du profil à l'inscription (e-mail ou Google) |
| 002 | Œuvres complétées (photos, dimensions, disponibilité, statut), « j'aime » sur les œuvres, seaux d'images `artworks`, `avatars`, `messages` |
| 003 | Demandes de devis à **prix souhaité** (table `quotes` complétée), offres confirmées par les artistes (`quote_offers`). Le prix souhaité est **illisible pour les visiteurs non connectés** |
| 004 | Messagerie privée : conversations, membres, messages, temps réel |
| 005 | Commandes (œuvre ou devis) et leurs étapes : `commander_oeuvre`, `confirmer_offre`, `choisir_artiste`, `avancer_commande` |
| 006 | Communauté : publications, commentaires, « j'aime » ; une demande de devis publique paraît automatiquement dans le fil |
| 007 | Avis vérifiés (seulement après réception confirmée), réponse de l'artiste, vue `artist_stats` (note, avis, ventes) |
| 008 | Notifications sur toutes les actions (messages, offres, étapes de commande, j'aime, commentaires, avis) |
| 009 | Catégories ajoutées par les membres (fonction `ajouter_categorie`, logo = icône ou image), date de modification des publications et demandes (la publication suit sa demande), suppression d'une demande bloquée une fois l'artiste choisi, publications enregistrées (`post_saves`, privées) |
| 010 | Communauté en 4 sujets (Devis, Collaboration, Matériel, Question ; « Tarifs » et « Autre » deviennent Question), champs propres à chaque sujet (type d'art, ville, prix, vente/recherche). Une seule conversation par duo (doublons fusionnés sans perte, `ouvrir_conversation` verrouillée par duo), archivage et suppression « pour moi » (`ranger_conversation`), un nouveau message fait réapparaître la conversation |
| 011 | Matériel à vendre (`materials`, artistes seulement), quantités (`stock` des œuvres et du matériel, `quantity` des commandes), fonction `commander` (œuvre ou matériel), commande par message (`commander_par_message`), le stock baisse à la réception. Toutes les ventes passent par `orders` : `artist_stats.nb_ventes` les compte toutes. Commandes personnalisées privées (`format`, `features`) ; « Matériel » quitte la Communauté |

## Réglages à faire dans le tableau de bord Supabase

- **Connexion Google** : *Authentication → Sign In / Providers → Google* : activer, coller l'ID client et le secret créés dans Google Cloud Console. Dans Google Cloud, l'URI de redirection autorisée est `https://zmqlwcvkybzjqkbcwvvp.supabase.co/auth/v1/callback`.
- **URL du site** : *Authentication → URL Configuration* : *Site URL* = l'adresse de production, et ajouter dans *Redirect URLs* : `http://localhost:3000/auth/callback`, l'adresse de production suivie de `/auth/callback`, et celle des prévisualisations Vercel (`https://*-<équipe>.vercel.app/auth/callback`).
- **Confirmation d'e-mail** : à votre choix (*Authentication → Sign In / Providers → Email*). Si elle est activée, l'inscription affiche « Vérifiez votre boîte mail ».

## Sécurité

- Le mot de passe de la base n'est utilisé ni par l'application ni par ces migrations. S'il a circulé (chat, e-mail), le changer : *Project Settings → Database → Reset database password*.
- L'application n'utilise que la clé **anon** (publique). Toutes les règles d'accès sont dans les politiques RLS et les fonctions `security definer` ci-dessus.
