# Passer le site sur un serveur Hetzner — guide pas à pas

Objectif : héberger le site **et** sa base de données sur un petit serveur Hetzner
(moins cher que Vercel + Supabase), avec des **sauvegardes automatiques, chiffrées
et copiées hors du serveur**.

> Règle d'or : **rien ne se supprime côté Vercel / Supabase tant que le nouveau
> serveur n'a pas tourné 2 semaines sans problème.** On peut toujours revenir en arrière.

Ce guide suppose que vous n'avez jamais géré de serveur. Chaque étape dit quoi faire,
où, et comment vérifier que ça a marché. Les blocs grisés se tapent dans le Terminal.
Comptez une demi-journée pour tout installer et tester, puis 15 minutes pour le basculement.

---

## Vue d'ensemble

| Étape | Quoi | Risque pour le site actuel |
|---|---|---|
| A | Sauvegarder Supabase (gratuit, à la main) | aucun |
| B | Créer le serveur chez Hetzner | aucun |
| C | Préparer et sécuriser le serveur | aucun |
| D | Installer le site + y copier vos données | aucun (le site actuel n'est pas touché) |
| E | Tester sur une adresse provisoire | aucun |
| F | Mettre en place les sauvegardes automatiques | aucun |
| G | **Basculer** le vrai domaine | le seul moment « sensible » |
| H | Utiliser et mettre à jour le site ensuite | — |

À partir de l'étape G seulement, les visiteurs arrivent sur le nouveau serveur.

---

## A. Sauvegarder Supabase maintenant (formule gratuite : oui, c'est possible)

La formule gratuite de Supabase n'a **pas** de sauvegardes automatiques, mais vous pouvez
toujours faire une copie complète à la main. C'est ce que fait le script du projet.

1. Dans Supabase : **Connect → Session pooler** → copiez l'adresse (elle commence par
   `postgresql://`, port **5432**). Remplacez `[YOUR-PASSWORD]` par le mot de passe de la base.
2. Dans le Terminal de votre Mac :
   ```bash
   cd "/Users/arinfo/Desktop/all services/allservices-refonte"
   ./scripts/backup-db.sh
   ```
3. Collez l'adresse (rien ne s'affiche, c'est normal) puis Entrée.
4. Le script doit finir par `OK : …sql.gz` et afficher le nombre de tables (6 environ).
   Le fichier est dans `~/Backups/allservices/`. **Gardez-le précieusement** : il contient
   les données clients.

À refaire juste avant le basculement (étape G).

---

## B. Créer le serveur chez Hetzner

1. Créez un compte sur **console.hetzner.cloud** (une pièce d'identité peut être demandée).
2. **Créez votre clé de connexion** (comme un badge pour entrer sur le serveur).
   Dans le Terminal de votre Mac :
   ```bash
   ssh-keygen -t ed25519 -C "allservices-hetzner"
   cat ~/.ssh/id_ed25519.pub
   ```
   (Entrée à chaque question ou choisissez une phrase secrète.) Copiez la ligne affichée.
3. Dans Hetzner : votre projet → **Security → SSH Keys → Add SSH Key** → collez la ligne.
4. **Create Server** :
   - **Location** : Nuremberg ou Falkenstein (Allemagne, donc Union européenne).
   - **Image** : Ubuntu 24.04.
   - **Type** : *Shared vCPU, x86* — le plus petit modèle avec **4 Go de RAM** (CX22 ou équivalent).
     (4 Go sont nécessaires pour construire le site.)
   - **Backups** : cochez **Enable backups** (≈ +20 % du prix : un instantané automatique du
     serveur entier chaque jour, 7 gardés).
   - **SSH Key** : sélectionnez la vôtre.
   - **Firewall** : créez-en un qui autorise en entrée uniquement **TCP 22, 80 et 443**.
   - Nom : `allservices`.
5. Notez l'**adresse IP** du serveur (ex. `203.0.113.10`).

---

## C. Préparer et sécuriser le serveur

Connectez-vous (remplacez par votre IP) :
```bash
ssh root@203.0.113.10
```
Répondez `yes` à la première question. Ensuite, sur le serveur :

```bash
apt update && apt -y upgrade
apt -y install ufw fail2ban unattended-upgrades git rsync curl
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw --force enable
systemctl enable --now fail2ban
```
Ces commandes mettent le système à jour, bloquent tout sauf les ports utiles, bannissent les
robots qui essaient de deviner un mot de passe, et activent les mises à jour de sécurité automatiques.

Ajoutez un peu de mémoire de secours (évite les plantages pendant la construction du site) :
```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

Installez Docker (script officiel de Docker) :
```bash
curl -fsSL https://get.docker.com | sh
docker --version && docker compose version
```
Les deux commandes doivent afficher un numéro de version.

---

## D. Installer le site et y copier vos données

1. **Récupérer le code** :
   ```bash
   git clone https://github.com/MygrVictor/Allservices.git /opt/allservices
   cd /opt/allservices
   git checkout hetzner-deploiement
   ```
   (Si le dépôt est privé, GitHub demandera un identifiant : utilisez un *Personal access token*
   en lecture seule, ou une « deploy key » — dites-le moi si vous bloquez ici.)
2. **Créer le fichier de réglages** :
   ```bash
   cp deploy/env.production.example .env
   chmod 600 .env
   openssl rand -hex 24      # génère un mot de passe pour la base : copiez-le
   nano .env
   ```
   Dans `nano` : remplissez chaque ligne. Le mot de passe de la base va à **trois** endroits
   (`POSTGRES_PASSWORD`, `DATABASE_URL`, `DIRECT_URL`). Les clés de paiement, d'email et les
   identifiants admin se copient depuis **Vercel → votre projet → Settings → Environment
   Variables**. Enregistrez avec `Ctrl+O`, Entrée, quittez avec `Ctrl+X`.
   **Ne collez jamais ces secrets dans une conversation.**
3. **Démarrer seulement la base** :
   ```bash
   docker compose up -d db
   docker compose ps          # « db » doit être « healthy »
   ```
4. **Envoyer la sauvegarde Supabase sur le serveur**. Depuis votre **Mac** (pas le serveur) :
   ```bash
   scp ~/Backups/allservices/allservices-XXXX.sql.gz root@203.0.113.10:/root/
   ```
   (remplacez le nom du fichier par le vôtre, et l'IP).
5. **La restaurer**, sur le serveur :
   ```bash
   cd /opt/allservices
   ./scripts/server-restore.sh /root/allservices-XXXX.sql.gz
   ```
   Tapez `RESTAURER`. Le script vérifie le fichier avant de commencer, fait une copie de
   sécurité de l'existant, restaure « tout ou rien », puis affiche le nombre de commandes.
   **Comparez avec le back-office actuel.**
   ⚠️ **Cas particulier de ce site (constaté le 28/12/2026)** : en production sur Supabase, les
   colonnes des migrations `0005_order_number` et `0006_ski_rental_days` existent, mais ces deux
   migrations ne sont **pas enregistrées** dans la table `_prisma_migrations` (4 sur 6 seulement :
   elles ont été appliquées à la main). Au démarrage, le service `migrate` tenterait de les
   rejouer et échouerait (« colonne déjà existante »), donc le site ne démarrerait pas. Avant
   l'étape 6, dites à Prisma qu'elles sont déjà appliquées :
   ```bash
   docker compose run --rm migrate npx prisma migrate resolve --applied 0005_order_number
   docker compose run --rm migrate npx prisma migrate resolve --applied 0006_ski_rental_days
   ```
   (Cette commande ne modifie que le registre des migrations, jamais vos données. Elle ne
   concerne pas une base neuve, par exemple pour un nouveau client.)
6. **Construire et lancer le site** (la première fois : 5 à 10 minutes) :
   ```bash
   docker compose up -d --build
   docker compose ps
   docker compose logs -f app      # Ctrl+C pour quitter
   ```
   Les 4 éléments (`db`, `app`, `caddy`) doivent tourner ; `migrate` s'arrête tout seul après
   avoir fini (c'est normal). Les migrations n'ajoutent que ce qui manque, elles n'effacent rien.

---

## E. Tester sur une adresse provisoire

1. Chez **OVH** (Web Cloud → Noms de domaine → allservicesmontagne.com → **Zone DNS**) :
   ajoutez un enregistrement **A** : sous-domaine `test` → l'IP du serveur.
2. Sur le serveur, dans `.env` : `SITE_HOST`, `NEXT_PUBLIC_APP_URL` et `NEXT_PUBLIC_SITE_URL`
   valent déjà `test.allservicesmontagne.com`. Puis :
   ```bash
   docker compose up -d --build
   ```
3. Après quelques minutes, ouvrez `https://test.allservicesmontagne.com`. Le cadenas apparaît
   tout seul (certificat automatique).
4. **Liste de contrôle** : accueil, page Vacanciers, packs ski (photos), formulaire de commande
   avec une note, connexion au back-office, commandes visibles, bon de commande PDF avec la
   note, formulaire de contact (email reçu).
5. ⚠️ **Pas de vraie commande payante pendant les tests.** Systempay renvoie ses confirmations
   vers l'adresse du vrai site : sur l'adresse de test, une commande restera « en attente ».
   C'est normal.

---

## F. Sauvegardes automatiques (à faire AVANT le basculement)

Trois protections complémentaires :
1. les **instantanés Hetzner** du serveur (déjà activés à l'étape B) ;
2. une **copie de la base chaque nuit**, chiffrée, **envoyée hors du serveur** ;
3. un **test de restauration** mensuel.

### F1. La clé de chiffrement
```bash
openssl rand -base64 32 > /root/.allservices-backup.key
chmod 600 /root/.allservices-backup.key
cat /root/.allservices-backup.key
```
⚠️ **Copiez cette clé dans votre gestionnaire de mots de passe, maintenant.** Sans elle, les
sauvegardes sont illisibles — pour tout le monde, y compris nous.

### F2. Un espace de stockage hors du serveur (Hetzner Storage Box)
1. Hetzner Console → **Storage Boxes** → commandez le plus petit (1 To, ≈ 4 €/mois), même pays.
2. Dans ses réglages, activez **SSH support** et **External reachability**.
3. Sur le serveur, créez la clé d'accès et installez-la (remplacez `uXXXXXX` par votre
   identifiant Storage Box ; le mot de passe est celui de la Storage Box, demandé une seule fois) :
   ```bash
   ssh-keygen -t ed25519 -f /root/.ssh/storagebox_ed25519 -N ""
   cat /root/.ssh/storagebox_ed25519.pub | ssh -p23 uXXXXXX@uXXXXXX.your-storagebox.de install-ssh-key
   ssh -p23 -i /root/.ssh/storagebox_ed25519 uXXXXXX@uXXXXXX.your-storagebox.de mkdir allservices
   ```
   (Répondez `yes` à la question sur l'empreinte.)

### F3. Lancer une première sauvegarde à la main
```bash
cd /opt/allservices
BACKUP_REMOTE="uXXXXXX@uXXXXXX.your-storagebox.de:allservices/" ./scripts/server-backup.sh
```
Attendu : `OK : …`, puis `Copie distante OK`. Vérifiez que le fichier est bien arrivé :
```bash
ssh -p23 -i /root/.ssh/storagebox_ed25519 uXXXXXX@uXXXXXX.your-storagebox.de ls allservices
```

### F4. La rendre automatique (chaque nuit à 3 h 30)
```bash
crontab -e
```
Choisissez `nano` si on vous le demande, ajoutez en bas cette ligne (avec votre identifiant) :
```
30 3 * * * cd /opt/allservices && BACKUP_REMOTE="uXXXXXX@uXXXXXX.your-storagebox.de:allservices/" ./scripts/server-backup.sh >> /var/log/allservices-backup.log 2>&1
```
Pour voir le résultat de la nuit : `tail -20 /var/log/allservices-backup.log`.

### F5. Être prévenu si la sauvegarde ne se fait plus (recommandé, gratuit)
Créez un compte sur **healthchecks.io**, créez un « check » (période : 1 jour), copiez son
adresse de ping, et ajoutez `BACKUP_PING_URL="https://hc-ping.com/…"` devant
`./scripts/server-backup.sh` dans la ligne cron. Vous recevrez un email si une nuit est manquée.

### F6. Le test mensuel (indispensable)
Une sauvegarde jamais testée ne prouve rien. Une fois par mois, sur le serveur :
```bash
cd /opt/allservices && ./scripts/server-restore-test.sh
```
Le script restaure la dernière copie dans une base jetable et affiche le nombre de commandes,
de photos et de réglages. **Ces chiffres doivent correspondre au back-office.** La vraie base
n'est jamais touchée.

---

## G. Le basculement (jour J)

**Veille** : chez OVH, dans la zone DNS, baissez le **TTL** des enregistrements `@` et `www` à
`300` (5 minutes). Ainsi le changement se propage vite.

**Choisissez un moment très calme** (tôt le matin). Puis :

1. **Dernière sauvegarde Supabase** sur votre Mac (étape A) et envoi sur le serveur (D4).
2. Sur le serveur, **arrêtez le site** pendant la restauration :
   ```bash
   cd /opt/allservices
   docker compose stop app
   ./scripts/server-restore.sh /root/allservices-XXXX.sql.gz
   ```
   Contrôlez le nombre de commandes affiché.
3. Dans `.env`, mettez les vraies adresses :
   ```
   SITE_HOST=www.allservicesmontagne.com
   NEXT_PUBLIC_APP_URL=https://www.allservicesmontagne.com
   NEXT_PUBLIC_SITE_URL=https://www.allservicesmontagne.com
   ```
   Dans `deploy/Caddyfile`, **décommentez** le bloc `allservicesmontagne.com { redir … }`.
   Puis : `docker compose up -d --build`.
4. Chez OVH, dans la zone DNS :
   - `www` : **supprimez** l'enregistrement CNAME qui pointe vers Vercel, et créez un **A** vers l'IP du serveur ;
   - `@` (domaine sans www) : remplacez l'enregistrement **A** (Vercel) par l'IP du serveur ;
   - supprimez tout enregistrement **AAAA** pointant vers Vercel.
   Ne touchez à rien d'autre (surtout pas aux enregistrements **MX** et **TXT** : ce sont vos emails).
5. Attendez 5 à 10 minutes, puis ouvrez `https://www.allservicesmontagne.com`. Vérifiez la liste de
   l'étape E, **cette fois avec une vraie petite commande** pour confirmer le paiement
   et la confirmation (Systempay n'a rien à changer : l'adresse du site reste la même).
6. **Contrôle des commandes de la fenêtre de bascule** : pendant les quelques minutes où certains
   visiteurs arrivaient encore sur l'ancien site, une commande a pu être enregistrée dans
   Supabase *après* votre sauvegarde. Comparez le nombre de commandes Supabase et serveur ; en cas
   d'écart, **ne supprimez rien** — dites-le-moi, je les récupère.
7. **Mentions légales** : fusionnez la mise à jour (hébergeur = Hetzner) — voir le dernier commit de la branche.

### Retour arrière (si grave problème dans les premières heures)
Chez OVH, remettez les anciens enregistrements DNS (CNAME de `www` vers Vercel, A de `@`). Le
site revient sur Vercel/Supabase. ⚠️ Les commandes passées entre-temps sur le serveur ne seraient
pas dans Supabase : faites d'abord une sauvegarde du serveur (`./scripts/server-backup.sh`) et
demandez-moi de les reporter.

### Après le basculement
- **2 semaines de calme** → retirez le domaine du projet Vercel, puis **faites une dernière
  sauvegarde Supabase à conserver**, et seulement ensuite suspendez/résiliez Supabase.
- Remettez le TTL DNS à une valeur normale (3600).

---

## H. Au quotidien

**Mettre à jour le site** (après une modification fusionnée dans `main`) :
```bash
cd /opt/allservices
./scripts/server-backup.sh        # filet de sécurité avant toute mise à jour
git pull
docker compose up -d --build
```
(Sur Vercel c'était automatique ; ici c'est cette commande. Un déploiement automatique à chaque
modification est possible plus tard.)

**Le site ne répond plus ?**
```bash
cd /opt/allservices
docker compose ps                 # que tourne-t-il ?
docker compose logs --tail 100 app
df -h                             # disque plein ?
docker compose restart app
```

**Surveillance gratuite** : créez un moniteur sur **uptimerobot.com** (adresse du site, toutes les
5 minutes) pour être prévenu par email en cas de panne.

**Ne faites JAMAIS** sur le serveur : `docker compose down -v` (le `-v` supprime la base),
`docker volume rm`, ou `prisma migrate reset`. Pour arrêter : `docker compose stop`.

---

## Coûts (ordre de grandeur, à vérifier sur les tarifs Hetzner du jour)

| Poste | ≈ par mois |
|---|---|
| Serveur 4 Go | 4–5 € |
| Instantanés automatiques (+20 %) | ≈ 1 € |
| Storage Box 1 To (copies de la base) | ≈ 4 € |
| **Total** | **≈ 10 €** |

## Ce qui reste votre responsabilité (contrepartie du prix)
Hetzner fournit la machine ; **les mises à jour, la surveillance et les sauvegardes sont à
vous**. Les mises à jour de sécurité du système sont automatiques (étape C) ; vérifiez le journal
des sauvegardes de temps en temps (ou configurez healthchecks, F5) et faites le test mensuel (F6).
