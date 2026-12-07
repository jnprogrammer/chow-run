# Deploying Chow Run (Stage 0: one Lightsail server)

One small server runs everything: the app, the background worker, Postgres, and Caddy for HTTPS. Updates are one command. Allow about an hour the first time, mostly waiting on DNS and email verification.

**What it costs (check current AWS pricing):** a Lightsail instance with 2 GB of memory (roughly $12/month), Amazon SES at about $0.10 per 1,000 emails, a few cents of S3 for backups, and a domain name (about $10–15/year).

---

## 0. Before you start

1. **Merge to `main`.** The *Images* workflow in GitHub Actions builds two images: `ghcr.io/jnprogrammer/chow-run` (the app) and `ghcr.io/jnprogrammer/chow-run-worker` (worker, migrations, key generator).
2. **Make both images public** so the server can pull them without a password:
   GitHub → your profile → **Packages** → `chow-run` → **Package settings** → **Change visibility** → **Public**. Repeat for `chow-run-worker`.
   (The code is already public under the AGPL, so this exposes nothing new.)
3. **A domain name.** Buy one in Route 53 (AWS console → Route 53 → Registered domains) or at any registrar.

## 1. Create the server

In the [Lightsail console](https://lightsail.aws.amazon.com/):

1. **Create instance** → Linux/Unix → **OS Only → Ubuntu 24.04 LTS**.
2. Pick a plan with **at least 2 GB of memory**. Pick the region you'll also use for email (e.g. `us-east-1`).
3. Name it `chowrun` → **Create**.
4. **Networking** tab → **Create static IP** and attach it to the instance.
5. **Networking** tab → IPv4 firewall: make sure **HTTP (80)** and **HTTPS (443)** are allowed (SSH 22 is there by default).
6. **Snapshots** tab → turn on **automatic snapshots** (a whole-server safety net on top of the nightly database backups).

## 2. Point your domain at it

At your DNS provider, add:

| Type | Name | Value |
|---|---|---|
| A | `@` (your domain) | the static IP |
| A | `www` | the static IP |

## 3. Install Chow Run

In Lightsail, click the instance's **Connect using SSH** button (a terminal opens in your browser), then:

```bash
git clone https://github.com/jnprogrammer/chow-run.git
cd chow-run/deploy
sudo ./setup.sh your-domain.com
```

This installs Docker (from Ubuntu's own packages), creates `/opt/chowrun` with a `.env` holding a random database password and push-alert keys, schedules nightly backups, and starts everything. Open `https://your-domain.com`: the HTTPS certificate is issued automatically on first visit (give it a minute).

Runs, joining and paying already work. Sign-in emails need step 4.

## 4. Email for sign-in links (Amazon SES)

In the AWS console, **in the same region** as `AWS_REGION` in `.env`:

1. **SES → Identities → Create identity → Domain** → your domain. Leave *Easy DKIM* on. Add the 3 CNAME records it shows to your DNS. It turns *Verified* within minutes to hours.
2. **SES → Account dashboard → Request production access.** New accounts can only email addresses you've verified. Describe the use: *"Transactional sign-in links only, sent when a user requests one. Plain text, no marketing, no tracking."* Approval usually takes about a day. Until then, verify your own address (Identities → Create identity → Email address) to test.

## 5. A key for the server (IAM)

The server needs to send email and upload backups, and nothing else.

1. **S3 → Create bucket**, e.g. `chowrun-backups-<something-random>`, same region. Keep **Block all public access** on.
   Then **Management → Create lifecycle rule** → apply to all objects → **Expire current versions after 30 days** (matches the app's 30-day data retention).
2. **IAM → Users → Create user** `chowrun-server` (no console access).
3. **Add permissions → Create inline policy → JSON**, replacing the domain and bucket:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Sid": "SendSignInEmail",
         "Effect": "Allow",
         "Action": "ses:SendEmail",
         "Resource": "*",
         "Condition": { "StringEquals": { "ses:FromAddress": "no-reply@your-domain.com" } }
       },
       {
         "Sid": "WriteBackups",
         "Effect": "Allow",
         "Action": "s3:PutObject",
         "Resource": "arn:aws:s3:::chowrun-backups-your-bucket/*"
       }
     ]
   }
   ```

4. The user → **Security credentials → Create access key** → *Application running outside AWS*. Copy both values (the secret is shown once).

## 6. Fill in the settings

```bash
sudo nano /opt/chowrun/.env
```

Set `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `BACKUP_BUCKET`, and check `EMAIL_FROM` (it must use the verified domain). Save, then:

```bash
cd /opt/chowrun && sudo ./update.sh
sudo ./backup.sh          # test a backup now; you should see "copied to s3://..."
```

Sign in on the site to check email works.

## Everyday operations

| Task | Command (in `/opt/chowrun`) |
|---|---|
| Deploy the latest `main` | wait for the *Images* workflow to finish, then `sudo ./update.sh` |
| Roll back | set `CHOWRUN_TAG=<an earlier commit SHA>` in `.env`, then `sudo ./update.sh` |
| Logs | `sudo docker compose logs -f app worker` |
| Status | `sudo docker compose ps` |
| Backup now | `sudo ./backup.sh` |
| Restore a backup | `gunzip -c backups/<file>.sql.gz \| sudo docker compose exec -T db psql -U chowrun chowrun` |

Migrations run automatically on every update, before the app starts.

## Safety notes

- `/opt/chowrun/.env` holds every secret. It's readable by root only; never copy it anywhere public.
- Caddy's access logs are switched off on purpose: no record of who opened which run.
- The browser is told to block location, camera and microphone for the whole site (`Permissions-Policy`), on top of the code never asking.
- Growing beyond one server (managed Postgres, ECS, Kubernetes) is Stage 1–2 in `docs/PROJECT_PLAN.md`. The same images carry over.
