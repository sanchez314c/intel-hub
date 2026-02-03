# Intel Hub — Deployment

## Basic Deployment

```bash
git clone https://github.com/sanchez314c/intel-hub.git
cd intel-hub
npm install
# Set env vars in .env or ~/.api-keys
./run-source-linux.sh
```

Dashboard at `http://localhost:47391`.

## Systemd Service (Linux)

Create `/etc/systemd/system/intel-hub.service`:

```ini
[Unit]
Description=Intel Hub Intelligence Pipeline
After=network.target

[Service]
Type=simple
User=yourusername
WorkingDirectory=/path/to/intel-hub
EnvironmentFile=/path/to/intel-hub/.env
ExecStart=/usr/bin/npx tsx src/index.ts
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable intel-hub
sudo systemctl start intel-hub
sudo systemctl status intel-hub
```

## Environment Variables in Production

Set via `.env` file in project root, or export before starting:

```bash
export WEB_PORT=47391
export GROQ_API_KEY=your_key
# etc.
exec npx tsx src/index.ts
```

The `run-source-linux.sh` script loads `~/.api-keys` and `.env` automatically.

## Reverse Proxy (nginx)

To expose the dashboard publicly with nginx:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:47391;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }
}
```

The `Upgrade` and `Connection` headers are required for WebSocket proxying.

## Data Persistence

The SQLite database is at `./data/intel-hub.db` by default. To persist across deploys:

- Mount a volume to `./data/` if using containers
- Or set `INTEL_DB_PATH` to an absolute path outside the project directory

## Process Management with PM2

```bash
npm install -g pm2
pm2 start "npx tsx src/index.ts" --name intel-hub
pm2 save
pm2 startup
```

## Updating

```bash
git pull
npm install       # in case new deps were added
# restart service or pm2 restart intel-hub
```

There is no database migration system. Schema changes in `src/db/schema.ts` use `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS` — safe to re-run. If you add a column to an existing table, you'll need to either delete the DB file or write a manual ALTER TABLE.

## Release Process

1. Update `CHANGELOG.md` with version and date
2. Update `VERSION_MAP.md`
3. Tag: `git tag v1.x.x`
4. Push: `git push && git push --tags`

No CI/CD pipeline exists. Manual deploy only.
