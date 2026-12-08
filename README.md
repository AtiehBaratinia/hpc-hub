<p align="center">
  <img src="wiki/docs/assets/logo.png" alt="HPC Hub" width="112">
</p>

<h1 align="center">HPC Hub</h1>

<p align="center"><b>Focus on your research, not on the cluster.</b><br>Every HPC cluster you use, in one simple app.</p>

<p align="center">
  <a href="https://github.com/bavanDA/hpc-hub/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/bavanDA/hpc-hub?include_prereleases"></a>
  <a href="https://hpchub.staylazy.app/install.html"><img alt="Windows, macOS, Linux and Android" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Android-blue"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/bavanDA/hpc-hub"></a>
</p>

<p align="center">
  <a href="https://hpchub.staylazy.app">Docs</a>
  ·
  <a href="https://github.com/bavanDA/hpc-hub/releases">Download</a>
</p>

<p align="center">
  <img src="docs/screenshots/clusters.png" alt="HPC Hub cluster list" width="760">
</p>

## Why you need HPC Hub

### You want to give an agent a task and check back tomorrow

A customer let [Claude Opus 5.5](https://www.anthropic.com/claude-opus-5-5) run overnight, and it stayed on task for over 18 hours across six repositories. [Claude Fable 5.2 agents](https://www.anthropic.com/claude-fable-and-mythos-5-2) worked around the clock for eight days on a prototype operating system, and [GPT-5.1-Codex-Max](https://openai.com/index/gpt-5-1-codex-max/) worked on tasks for more than 24 hours. In HPC Hub, Claude, Codex, Cursor, and Antigravity run on a compute node next to your code and data. You can close your laptop, and the session keeps running until your job's time runs out.

### You want your agent to work with GitHub

Agents can clone repositories, commit changes, push them, and open pull requests. In HPC Hub, Tools installs `gh`, GitHub's own tool, in your home folder without root access. It also starts GitHub sign-in and sets your Git name and email.

### You'd rather use chat than a terminal

Claude, Codex, Cursor, and Antigravity open in a chat view where you can type, read answers, and paste pictures. The terminal is one click away.

### Your cluster is down before a deadline

Request service units on another cluster through [ACCESS](https://allocations.access-ci.org), then add that cluster in HPC Hub. Open Projects and copy your project to the new cluster. Its Claude chats come along, so the agent can pick up where it stopped. You can move large datasets through Globus.

## Features

<table>
  <tr>
    <td width="50%" valign="top"><b>Connect.</b> One button handles the VPN, SSH, and Duo (or the authenticator code), depending on the cluster.<br><br><b>A node by size.</b> Pick Light CPU, Heavy CPU, or GPU, and set the queue and priority, instead of writing Slurm commands.<br><br><b>On the node.</b> Open VS Code, Claude, Codex, or a terminal. VS Code shows each step until it is ready, including the GitHub code. The session keeps running after you close the laptop, until the job's time runs out.</td>
    <td width="50%" valign="top"><img src="docs/screenshots/vscode.png" alt="VS Code shows each step until it is ready" width="100%"></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/screenshots/projects.png" alt="Projects in HPC Hub" width="100%"></td>
    <td width="50%" valign="top"><b>Projects.</b> One click opens a folder in VS Code, Claude, or Files. Copy a project to another cluster.<br><br><b>Files.</b> Browse, preview PDFs and images, edit, upload, download, copy between clusters, and Globus transfers.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Jobs and usage.</b> Your jobs, history, service units, and storage.<br><br><b>Updates.</b> One-click updates in the app.</td>
    <td width="50%" valign="top"><img src="docs/screenshots/jobs.png" alt="Jobs, history, service units, and storage" width="100%"></td>
  </tr>
</table>

<p align="center"><a href="FEATURES.md"><b>See all features</b></a></p>

## Install

Free and open source, for Windows, macOS (Apple silicon), Linux and Android.

**Windows** (PowerShell)

```powershell
irm https://github.com/bavanDA/hpc-hub/releases/latest/download/install.ps1 | iex
```

**macOS and Linux** (Terminal)

```sh
curl -fsSL https://github.com/bavanDA/hpc-hub/releases/latest/download/install.sh | sh
```

To try fixes before they're released, the beta: the same lines with `releases/download/beta/` in place of
`releases/latest/download/`, for example `irm https://github.com/bavanDA/hpc-hub/releases/download/beta/install.ps1 | iex`.

Or download from [Releases](https://github.com/bavanDA/hpc-hub/releases). Guide: [hpchub.staylazy.app/install.html](https://hpchub.staylazy.app/install.html).

**Android** (preview): the same pages, made for your phone. Sign in by scanning a QR code from the desktop app, and approve
Duo on the phone. It isn't in a store yet: see the [Android guide](https://hpchub.staylazy.app/phone.html).

## Supported clusters

Built in: SDSC Expanse, NJIT Wulver, and Yale Bouchet. Adding yours is [one file](CONTRIBUTING.md).

## Contributing

We welcome contributions of every size. You can:

- **Fix an issue**: pick one from [Issues](https://github.com/bavanDA/hpc-hub/issues) or report a bug you found.
- **Add a feature**: open an issue first so we can agree on the idea, then send a pull request.
- **Add your cluster**: one file makes it built in for everyone who uses it, at a university, a lab or a company.
- **Improve the docs**: the guides at [hpchub.staylazy.app](https://hpchub.staylazy.app) live in `wiki/docs`.

[CONTRIBUTING.md](CONTRIBUTING.md) shows how to set up, test and send your change.

## Safety

- **Your passwords stay on your device**, in its own secure store: Credential Manager on Windows, Keychain on macOS,
  the system keyring on Linux (such as GNOME Keyring), and an encrypted file locked by the Android Keystore on Android.
- **No HPC Hub account and no tracking.** The app talks only to your clusters, GitHub (for updates) and services you
  choose, such as Globus.
- **Updates are signed**: the app checks every in-app update's signature before installing it.
- **Installers are not code-signed yet**, so Windows and macOS may warn the first time you open HPC Hub. The
  [install guide](https://hpchub.staylazy.app/install.html) shows what to click.

## License

MIT. See [LICENSE](LICENSE).
