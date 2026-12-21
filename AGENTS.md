# Psysonic fork: project entry

Psysonic is a desktop client for self-hosted Subsonic-compatible music libraries, with deeper Navidrome integration. The fork uses `personal` for its own changes; `main` is the protected upstream synchronization branch. Start fork work from `origin/personal`; do not push feature or documentation changes to `main`. The upstream branch and release conventions in [CONTRIBUTING.md](CONTRIBUTING.md) are not fork delivery instructions.

## Start here

| Need | Entry |
| --- | --- |
| Current behavior | [Capability index](capabilities/README.md) |
| Document ownership and lifecycle | [Docs index](docs/README.md) |
| Active items and next actions | [Task board](docs/task-board.md) |
| Module boundaries and shared channels | [Architecture](docs/architecture/README.md) |
| Deferred features and restart criteria | [Deferred work](docs/deferred/README.md) |

Authority for current behavior: **implementation and tests → capabilities → docs**. Use the shared `capability-docs` skill when changing behavior and the [Psysonic docs-closeout skill](.agents/skills/psysonic-docs-closeout/SKILL.md) when closing work. Keep plans and unverified findings out of capability rules. If a change requires resolving an unclear product constraint or a shared-control conflict, stop that change and surface the evidence and options; continue unrelated work.

## Run and verify

- Install dependencies with `npm ci`; launch with `npm run tauri:dev` or the fork's root `dev-psysonic.cmd` / `dev-psysonic.command`. See [README](README.md) (Development section) for prerequisites and [CONTRIBUTING](CONTRIBUTING.md#local-checks) for applicable checks.
- Use `npm test` for frontend regression and `cargo test --workspace --all-targets` from `src-tauri` for Rust regression when relevant. Documentation-only work checks diff, links and evidence references; it does not establish runtime behavior.
- [Windows loopback Navidrome](server/README.md) is an optional independent server, not native folder import. Protect user music and ignored local server data; do not run blanket ignored-file cleanup.
