# Taxi Leblanc

Application web de réservation de taxi : site public, réservation avec ou sans compte, espaces client, chauffeur et administrateur, messagerie, notifications push et bons de transport CPAM.

Site : https://taxi-leblanc.fr

## Fonctionnalités

- **Site public** : services, tarifs, estimation de prix, FAQ, guides (transport médical CPAM, aéroports)
- **Réservation** : avec compte ou en invité (suivi par code de réservation + email)
- **Espace client** : réservations, adresses favorites, messagerie avec le chauffeur, avis, réclamations
- **Espace chauffeur** : courses disponibles, calendrier, historique, création de course, statut
- **Administration** : réservations, affectation des chauffeurs, tarifs par paliers, utilisateurs, avis, réclamations, paramètres
- **PWA** : installable sur téléphone, notifications push (Web Push)

## Technique

| Couche | Choix |
|--------|-------|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Styles | Tailwind CSS 3 |
| Base de données | PostgreSQL + Prisma 7 (client généré dans `src/generated/prisma`) |
| Authentification | JWT dans un cookie `httpOnly` (`auth-session`), mots de passe hachés avec bcrypt |
| Validation | Zod sur toutes les entrées d'API |
| Email | Nodemailer (SMTP) |

## Démarrage

Prérequis : Node.js 20 ou plus, une base PostgreSQL.

```bash
cp .env.example .env.local   # puis remplir les valeurs
npm install                  # lance aussi `prisma generate`
npm run prisma:push          # crée les tables
npm run dev                  # http://localhost:3000
```

Le premier compte administrateur se crée sur `/admin/setup` avec la valeur de `ADMIN_SECRET`. Cette page se ferme d'elle-même dès qu'un administrateur existe ; les suivants se gèrent depuis `/admin/utilisateurs`.

## Commandes

```bash
npm run dev      # serveur de développement
npm run build    # version de production
npm run start    # lance la version de production
npm run lint     # ESLint
```

## Structure

```
src/app/            pages (site public, auth, dashboard, admin) et routes d'API
src/components/     composants par domaine (booking, driver, admin, chat…)
src/lib/            auth (JWT, session, limites de débit), email, push, tarifs, CPAM
src/persistence/    client Prisma et requêtes par domaine
prisma/             schéma, migrations, données de démonstration
public/             manifest PWA, service worker, robots.txt
```

## Sécurité

- Ne jamais versionner `.env.local`. `JWT_SECRET` et `ADMIN_SECRET` : 32 octets aléatoires chacun, différents par environnement.
- Les limites de débit sont en mémoire : elles conviennent à un seul processus Node. Derrière plusieurs instances, passer par Redis.
- Le serveur doit être derrière un reverse proxy HTTPS qui renseigne `x-forwarded-for` et `x-forwarded-proto`.
