---
name: psysonic-docs-closeout
description: Close or hand off Psysonic fork work by updating the appropriate capability owner and routing project records.
---

Start at [AGENTS](../../../AGENTS.md) and the [docs index](../../../docs/README.md). Use the shared `docs-workflow` and `capability-docs` skills for semantic decisions.

- Route verified behavior to its owner under `capabilities/`. Keep active work in `docs/task-board.md` / `docs/workspace/`, postponements in `docs/deferred/`, and durable evidence for closed work in `docs/history/`. Repair links when moving a record.
- Check the intended branch and use `git diff --check` (and `git diff --cached --check` for staged changes). Use the shared `docs-governance` Markdown link checker if installed, bounded to the project entry points and changed pages. Use the shared capability checker if a capability is touched.
- Summarize what changed, where to read it, and the validation level. Do not claim runtime verification from link checks. Do not alter the protected upstream synchronization branch.
