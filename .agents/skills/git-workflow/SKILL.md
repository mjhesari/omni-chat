---
name: git-workflow
description: Git branching, commit, fetch/pull, merge/rebase onto stage, submodule (apps/hami, apps/shop) pin bumps, and push conventions. Use when committing, creating or merging branches, syncing with origin/stage, fetching/pulling, resolving teammate “stage moved” situations, promoting to dev/main deploys, pushing, working inside a submodule, coordinating multi-dev roles (parent+Hami / parent+Shop / all), or when the user asks to apply the git workflow / split work into small commits.
---

# Git Workflow

Work in small, reversible increments. Never bundle unrelated changes.

Canonical human guide (cleanup log, dual shell snippets, submodule scenarios):
**`docs/en/09-git-workflow.md`** (Persian: `docs/fa/09-git-workflow.md`).
Multi-dev roles / parallel work (A parent+Hami, B parent+Shop, C all):
**`docs/en/12-team-git-collaboration.md`** (Persian: `docs/fa/12-team-git-collaboration.md`).
Commit scopes: `.agents/rules/commit-message-scopes.md`.

Agents on Windows: run git via **PowerShell**. Coworkers on macOS/Linux: same
git commands in **Bash** (see doc 09).

## Three repositories

| Repo | Owns |
|---|---|
| Parent `ivee-frontend` | `libs/`, docs, tooling, **gitlink pins** for apps |
| Submodule `apps/hami` → `hami-frontend` | Hami app code |
| Submodule `apps/shop` → `shop-frontend` | Shop app code |

Ask “whose file is this?” before committing. App paths → commit inside the
submodule, then bump the parent gitlink. Leave `.gitmodules` alone unless
intentionally adding/renaming a submodule (lock + canonical copies on
long-lived protected branches).

## Deployments

GitHub Actions deploy on push/PR/merge to **`dev`** and **`main`**:
- `main` → production (`example.com`)
- `dev` → test (`dev.example.com`)

`dev` is a **protected test-release line**, not the day-to-day integration tip.
Do not cut features from `dev`, PR into `dev`, or sync onto `dev` during normal
work — use **`stage`**. Promote only with explicit permission (doc 09).

## Branch model (every repo)

- `main` — production. **Never** commit, merge, or push here directly during development.
- `dev` — pre-prod / production-like testing (deployed). Not for day-to-day land/sync.
- `stage` — the integration branch. **All day-to-day work lands here first.**
- `feat|fix|refactor|chore/<name>` — short-lived work branches, always cut **from `stage`**.
- Do **not** treat a long-lived feature branch as the team base.

## Commits

- Commit **each separable part** as soon as it stands on its own — do NOT wait for a whole feature to be finished.
- Keep commits **small and focused**; avoid large, multi-concern diffs that touch many files at once.
- One logical change per commit. If a change spans scaffolding + logic, split it into separate commits.
- Use Conventional Commits: `type(scope): summary` (`feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `build`).
  - e.g. `chore(api): scaffold NestJS app`, `feat(auth): add OTP request endpoint`.
- Imperative, concise messages that explain the intent.
- For package scopes in this monorepo, also follow `.agents/rules/commit-message-scopes.md`.
- After advancing a submodule: parent commit like `chore: bump hami` (gitlink only).

## Branching & merging (land work) — parent

Cut each unit of work into its own branch **off current `stage`**.
A branch normally holds **several small commits**.
When done: merge into `stage`, then **delete** the feature branch.
Do not accumulate unrelated work on one branch.

```bash
git fetch origin
git checkout stage
git pull --ff-only origin stage
git checkout -b feat/my-thing
# ... small commits ...
git checkout stage
git pull --ff-only origin stage
git merge --ff-only feat/my-thing   # or: git merge feat/my-thing
git branch -d feat/my-thing
# push only when sharing: git push origin stage
```

## Submodule app work (e.g. Hami)

```powershell
# Parent: sync + pinned trees
git fetch origin
git checkout stage
git pull --ff-only origin stage
git submodule update --init --recursive

# Inside submodule — never commit on detached HEAD
Set-Location apps/hami
git fetch origin
git checkout stage
git pull --ff-only origin stage
git checkout -b feat/my-thing
# ... small commits in hami-frontend ...
git checkout stage
git pull --ff-only origin stage
git merge --ff-only feat/my-thing
git branch -d feat/my-thing
# push hami remote when sharing: git push origin stage

# Parent: record new pin
Set-Location ../..
git add apps/hami
git commit -m "chore: bump hami"
```

Same pattern for `apps/shop` / `shop-frontend`.

## Fetch / pull / sync with `stage` (teammate playbook)

When `origin/stage` moved and the developer is on another branch (or has several
WIP branches): **refresh `stage`, then update each active feature branch**. Do
**not** merge every personal branch into `stage` just to sync. Apply inside the
repo that moved; after parent pull, refresh submodules. Do **not** sync onto
`dev` for day-to-day work.

1. **Save WIP** — commit on the feature branch, or:
   `git stash push -u -m "wip before syncing stage"`
2. **Refresh local `stage`:**
   ```bash
   git fetch origin
   git checkout stage
   git pull --ff-only origin stage
   ```
   If `--ff-only` fails: **stop** — local `stage` diverged; do not invent a merge;
   ask whoever last pushed `stage`.
3. **Update the feature branch** onto current `stage`:
   - Prefer **rebase** if the branch is not shared widely:
     `git checkout feat/your-branch` then `git rebase origin/stage`
     (conflicts → `git add` → `git rebase --continue`; abort → `git rebase --abort`)
   - Prefer **merge** if others already pulled that branch:
     `git checkout feat/your-branch` then `git merge origin/stage`
4. `git stash pop` if a stash was used.
5. Repeat step 3 for **each** WIP branch still needed. Optionally
   `git branch --merged stage` and `git branch -d <name>` for obsolete locals.
   Do not delete remotes or force-delete (`-D`) unless the team agrees / commits
   are disposable.
6. Parent: `git submodule update --init --recursive` after pulling new pins.

## Conflict rule

On merge/rebase conflicts: **stop**, report conflicted paths, resolve
deliberately. Do not auto-pick unrelated sides without reading the file.

## Promoting to `dev` / `main` (milestones only)

- **`stage → dev`**: test deploy (`dev.example.com`) — verified builds + explicit permission. Triggers CI/CD.
- **`dev → main`**: production — milestone + verified builds (including on `dev`) + explicit permission. Triggers CI/CD.
- Never merge or push to `dev` / `main` on your own initiative during normal feature work.
- Do not expect parent merges to copy `.gitmodules` (`merge=ours`).

## Pushing

- **Do not push branches to `origin` unless explicitly asked** (sharing, PR, backup).
- Prefer PRs into **`stage`**, not `dev` or `main`.
- Keep `origin` clean — no throwaway or purely local branches pushed.
- Never force-push shared branches. Pushing `dev` or `main` **always** requires explicit user permission.
- Parent push ≠ submodule push; bump the parent gitlink after submodule `stage` advances when the monorepo should consume it.

## Safety

- Never change git config. Never commit secrets (`.env`, keys, tokens).
- Only commit when the working tree reflects one coherent, intentional change.
- Never commit inside a submodule on detached HEAD.
