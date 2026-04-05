const http = require("http");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

// ─── CONFIG ────────────────────────────────────────────────────────────────
// Inside Docker, projects are mounted at /projects
// But VS Code needs the real Windows path for the SSH URI
// Set PROJECTS_DIR to the mount path (default /projects)
// Set PROJECTS_WIN_PATH to the actual Windows path (e.g. C:/Users/YourName/projects)
const PORT = process.env.PORT || 3000;
const PROJECTS_DIR = process.env.PROJECTS_DIR || "/projects";
const PROJECTS_WIN_PATH = process.env.PROJECTS_WIN_PATH || null;
const SSH_USER = process.env.SSH_USER || "yourusername";
const TAILSCALE_HOST = process.env.TAILSCALE_HOST || "your-machine.tail1234.ts.net";
// ───────────────────────────────────────────────────────────────────────────

function git(cwd, cmd) {
    try {
        return execSync(`git -C "${cwd}" ${cmd}`, {
            encoding: "utf8",
            stdio: ["pipe", "pipe", "pipe"],
            timeout: 3000,
        }).trim();
    } catch (_) {
        return null;
    }
}

function getProjects() {
    let entries;
    try {
        entries = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true });
    } catch (e) {
        console.error(`Cannot read PROJECTS_DIR: ${PROJECTS_DIR}`, e.message);
        return [];
    }

    return entries
        .filter((d) => d.isDirectory())
        .map((d) => {
            const fullPath = path.join(PROJECTS_DIR, d.name);

            // For the VS Code URI, use the real Windows path
            const winBase = PROJECTS_WIN_PATH || PROJECTS_DIR;
            const winPath = (winBase + "/" + d.name).replace(/\\/g, "/").replace(/\/\//g, "/");

            const remote = git(fullPath, "remote get-url origin");
            let githubUrl = null;
            if (remote) {
                if (remote.startsWith("git@github.com:")) {
                    githubUrl = "https://github.com/" + remote.slice(15).replace(/\.git$/, "");
                } else if (remote.startsWith("https://github.com")) {
                    githubUrl = remote.replace(/\.git$/, "");
                }
            }

            const branch = git(fullPath, "rev-parse --abbrev-ref HEAD");
            const lastCommitRaw = git(fullPath, "log -1 --format=%ar|||%s");
            let lastCommitAge = null;
            let lastCommitMsg = null;
            if (lastCommitRaw) {
                const parts = lastCommitRaw.split("|||");
                lastCommitAge = parts[0] || null;
                lastCommitMsg = parts[1] || null;
            }

            const isGit = branch !== null;

            // vscode://vscode-remote/ssh-remote+user@host/path
            const vscodeUri = `vscode://vscode-remote/ssh-remote+${SSH_USER}@${TAILSCALE_HOST}/${winPath.replace(/^\//, "")}`;

            return { name: d.name, isGit, branch, githubUrl, lastCommitAge, lastCommitMsg, vscodeUri };
        })
        .sort((a, b) => {
            if (a.isGit !== b.isGit) return a.isGit ? -1 : 1;
            return a.name.localeCompare(b.name);
        });
}

const HTML_PATH = path.join(__dirname, "index.html");
const CSS_PATH = path.join(__dirname, "style.css");

const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);

    if (url.pathname === "/api/projects") {
        const projects = getProjects();
        res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ projects, host: TAILSCALE_HOST, sshUser: SSH_USER }));
        return;
    }

    if (url.pathname === "/style.css") {
        try {
            const css = fs.readFileSync(CSS_PATH, "utf8");
            res.writeHead(200, { "Content-Type": "text/css" });
            res.end(css);
        } catch {
            res.writeHead(404);
            res.end("style.css not found");
        }
        return;
    }

    if (url.pathname === "/" || url.pathname === "/index.html") {
        try {
            const html = fs.readFileSync(HTML_PATH, "utf8");
            res.writeHead(200, { "Content-Type": "text/html" });
            res.end(html);
        } catch {
            res.writeHead(500);
            res.end("index.html not found");
        }
        return;
    }

    res.writeHead(404);
    res.end("Not found");
});

server.listen(PORT, "0.0.0.0", () => {
    console.log(`\n  Dev dashboard running at http://0.0.0.0:${PORT}`);
    console.log(`  Projects dir (container): ${PROJECTS_DIR}`);
    console.log(`  Projects dir (Windows):   ${PROJECTS_WIN_PATH || "(same)"}`);
    console.log(`  SSH host: ${SSH_USER}@${TAILSCALE_HOST}\n`);
});
