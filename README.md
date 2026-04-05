# Dev Dashboard

A lightweight **single-page dashboard** that scans your projects folder, lists all directories, and lets you instantly open any project in VS Code via SSH Remote. Perfect for teams or individuals managing many projects across multiple machines.

Runs as a **Docker container** on Windows and automatically starts on boot. Access it securely over Tailscale from any device.

## Features

- **Instant project list** — scans your projects folder on every load; no config needed to add projects
- **Git metadata** — shows branch, latest commit time, and commit message for each git repo
- **GitHub detection** — auto-links to GitHub if repo is on GitHub
- **Smart filtering** — toggle between all projects, git repos, GitHub repos, and local-only folders
- **Quick search** — filter projects by name in real time
- **Hide folders** — hide utility folders (config, cache, etc.) per browser using browser storage
- **One-click VS Code** — open any project in VS Code on the host machine over SSH
- **Auto-start** — restarts automatically when Docker Desktop starts
- **Zero setup per project** — just add a folder

## Requirements

- Windows machine to act as the host
- Docker Desktop for Windows
- OpenSSH Server enabled on Windows
- Tailscale account (for remote access) or local network access
- VS Code with Remote - SSH extension (on client machines)

## Setup

### 1. Install Docker Desktop

Download from https://www.docker.com/products/docker-desktop/

Enable "Start Docker Desktop when you log in" in Settings → General.

### 2. Enable OpenSSH Server on Windows

Open **PowerShell as Administrator** and run:

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
Start-Service sshd
Set-Service -Name sshd -StartupType Automatic
```

Verify it's running:
```powershell
Get-Service sshd
```

### 3. Clone or download this project

```bash
git clone https://github.com/BenLHodder/dev-dashboard.git
cd dev-dashboard
```

### 4. Edit `docker-compose.yml`

Open the file and update these values to match your setup:

```yaml
environment:
  - PROJECTS_WIN_PATH=C:\Users\YourName\projects   # path where your projects live
  - SSH_USER=yourusername                           # your Windows login username
  - TAILSCALE_HOST=your-machine.tail1234.ts.net     # your Tailscale hostname

volumes:
  - C:\Users\YourName\projects:/projects:ro         # same path as PROJECTS_WIN_PATH
```

**To find your Tailscale hostname:** Go to https://login.tailscale.com/admin/machines

### 5. Build and start

In a terminal, from the project folder:

```bash
docker compose up -d --build
```

The container will start and automatically restart if it crashes or when Docker Desktop restarts.

### 6. Access the dashboard

From any device on your Tailscale network:

```
http://your-machine.tail1234.ts.net:3000
http://your-machine:3000
```

Or on the same local network:

```
http://<your-machine-ip>:3000
```

---

## Usage

### Project organization

Projects are discovered by scanning your `PROJECTS_WIN_PATH` folder. Each top-level directory becomes a project card.

Add new projects by simply creating a new folder — no restart needed. The dashboard rescans on every page load.

### Filters

- **all** — shows every project
- **git** — shows only git repositories
- **on github** — shows only repos with a GitHub remote
- **local only** — shows only git repos that are NOT on GitHub
- **hidden** — shows only projects you've hidden

### Search

Type in the search box to filter projects by name across all filters.

### Hiding projects

Click the **⋯** (three dots) menu on any project card and select **"hide"** to hide it. Hidden projects:

- Stay hidden in your browser using localStorage
- Don't appear in other browsers or devices
- Can be shown again by switching to the **"hidden"** filter and clicking **"show"**

### Opening in VS Code

Click **"open in VS Code"** to open a project folder on the host machine. This uses the Remote - SSH extension to connect over Tailscale.

**Requirements on your client machine:**
- VS Code installed
- Remote - SSH extension installed
- SSH keypair set up (or password auth enabled)

---

## Docker commands

```bash
# View live logs
docker compose logs -f

# Rebuild and restart (after editing docker-compose.yml)
docker compose up -d --build

# Stop the container
docker compose down

# Check status
docker compose ps
```

## Project structure

```
dev-dashboard/
  Dockerfile          ← container build image
  docker-compose.yml  ← container config and environment
  server.js           ← Node.js HTTP server + git scanner
  index.html          ← dashboard UI
  style.css           ← dashboard styles
  README.md
```

## How it works

1. **Backend (Node.js)** scans the projects folder on each `/api/projects` request
2. For each git repo, it fetches branch, latest commit time, and commit message
3. Detects GitHub remotes and builds a GitHub URL if present
4. Returns project list as JSON
5. **Frontend (browser)** renders cards, handles filtering/search, and manages a hidden list in localStorage
6. Clicking "open in VS Code" fires a `vscode://vscode-remote/ssh-remote+user@host/path` URI
7. Your OS passes this to VS Code, which connects over SSH via Tailscale

## Notes

- The dashboard does **not** restart automatically when you add projects — it scans fresh on each page load
- Hidden projects are stored **per browser** in localStorage, not per machine
- The SSH connection requires that OpenSSH Server is running on your Windows machine
- Commits are fetched with a 3-second timeout to keep the dashboard fast

## Troubleshooting

**"failed to load" error**
- Check that the container is running: `docker compose ps`
- View logs: `docker compose logs -f`
- Confirm `PROJECTS_DIR` path inside container matches the volume mount

**"open in VS Code" doesn't work**
- Verify Remote - SSH extension is installed in VS Code
- Check that SSH keys or password auth is configured
- Ensure SSH Server is running on your Windows machine: `Get-Service sshd`

**Projects not showing up**
- Make sure folders are in the correct path (`PROJECTS_WIN_PATH`)
- Refresh the browser
- Check docker logs for permission errors

---

## License

MIT
