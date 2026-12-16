# VPS setup and deployment guide

Target: one Ubuntu 24.04 LTS VPS running Docker Compose (Caddy, web, admin, api, Postgres, Redis). Starting size for R1 is about 2 vCPU, 4 GB RAM and 60 GB SSD; the TRD confirms it. Choose the region closest to your customers.

## 1. Server and DNS
1. Create the VPS with your SSH public key.
2. Point three DNS A records at its IP: your shop domain, the admin domain and the API domain (the DOMAIN, ADMIN_DOMAIN and API_DOMAIN values in .env). Caddy issues a free certificate for each automatically — a fourth domain costs nothing extra.

## 2. Harden the server (run as root once)
```
adduser --disabled-password --gecos "" deploy
usermod -aG sudo deploy
mkdir -p /home/deploy/.ssh && cp ~/.ssh/authorized_keys /home/deploy/.ssh/ && chown -R deploy:deploy /home/deploy/.ssh
# In /etc/ssh/sshd_config set: PermitRootLogin no, PasswordAuthentication no, then:
systemctl restart ssh
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable
apt update && apt install -y fail2ban unattended-upgrades rsync
timedatectl set-timezone Asia/Dhaka
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```
Open a second terminal and confirm you can log in as `deploy` before closing the root session.
Docker bypasses ufw for ports it publishes, so the compose file publishes only 80 and 443. Never publish the database or Redis.

## 3. Install Docker (as root)
```
curl -fsSL https://get.docker.com -o get-docker.sh && less get-docker.sh   # read it first
sh get-docker.sh
usermod -aG docker deploy
```
Limit container logs by creating /etc/docker/daemon.json with:
```
{ "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" } }
```
then `systemctl restart docker`.

## 4. App folder and secrets (as deploy)
```
sudo mkdir -p /opt/queens-export && sudo chown deploy:deploy /opt/queens-export
cd /opt/queens-export && mkdir -p deploy backups
nano .env        # paste from .env.example and fill real values
chmod 600 .env
```

## 5. GitHub setup
1. Create an SSH key only for deployments: `ssh-keygen -t ed25519 -f deploy_key -C "ci-deploy"`. Add deploy_key.pub to /home/deploy/.ssh/authorized_keys. Keep the private key only in GitHub.
2. Repository settings, Environments, create `production` and add yourself as a required reviewer.
3. Add these secrets: VPS_HOST, VPS_USER (deploy), VPS_SSH_KEY (private key), VPS_KNOWN_HOSTS (output of `ssh-keyscan -H your-server-ip`).
4. Add the variable NEXT_PUBLIC_SITE_URL.
5. Turn on branch protection for main: require the CI workflow to pass.

## 6. Backups
```
chmod +x /opt/queens-export/deploy/*.sh
crontab -e    # add:
0 3 * * * /opt/queens-export/deploy/backup.sh daily >> /var/log/qe-backup.log 2>&1
```
For an offsite copy install rclone, configure a remote (for example Backblaze B2) and set BACKUP_REMOTE in .env.
Test a restore before launch and after any major change:
```
docker compose -f deploy/docker-compose.prod.yml --env-file .env exec -T db psql -U $POSTGRES_USER -c "CREATE DATABASE restore_test;"
gunzip -c backups/<file>.sql.gz | docker compose -f deploy/docker-compose.prod.yml --env-file .env exec -T db psql -U $POSTGRES_USER -d restore_test
```
Check the tables and row counts, then drop restore_test.

## 7. Release and deploy
1. Merge to main after CI passes.
2. `git tag v1.0.0 && git push origin v1.0.0`.
3. GitHub builds both images, waits for your approval on the production environment, copies the deploy files, runs the backup, migrates, starts the new version and checks health. If the health check fails the app is rolled back to the previous tag.

## 8. Rollback
`ssh deploy@server "/opt/queens-export/deploy/deploy.sh v0.9.0"` with the previous tag. Migrations are not reverted, so write them backward compatible (expand, migrate, contract). If data was damaged, restore from the pre-deploy backup.

## 9. Operations
- Add an uptime monitor on https://API_DOMAIN/health and on the shop home page, with alerts to your phone.
- Alert on disk above 80 percent. Check logs with `docker compose -f deploy/docker-compose.prod.yml --env-file .env logs --tail 100 api`.
- Rotate secrets after any suspected leak and when staff leave. Keep staging keys separate from production keys.
- Update the server monthly (`sudo apt update && sudo apt upgrade`) and review dependency alerts in GitHub.

## What this assumes
Folders `apps/web/` and `apps/admin/` (Next.js with output standalone, run on Bun) and `apps/api/` (NestJS on Bun), each with the scripts typecheck, lint, test and build, and `migrate` for the api, plus a `/health` endpoint on the api. `apps/admin` is a separate app and a separate container from `apps/web` on purpose — the storefront takes far more traffic and ships no admin code or admin-only data, and the admin panel can be rate-limited, scaled and rolled back independently. If the TRD chooses a different stack, ask the devops-engineer agent to adapt these files.
