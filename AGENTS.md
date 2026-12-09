<!-- codebase-memory-mcp:start -->
For structural codebase exploration, use the installed `codebase-memory` skill.
<!-- codebase-memory-mcp:end -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Verification rules

- Do NOT run lint, typecheck, tests, or any build/verification command after individual file edits or mid-phase.
- Work through the whole phase first. Run verification ONCE, at the very end of the phase, when all planned changes for that phase are done.
- At the end of a phase, run only:
  1. `npm run lint && npm run typecheck`
  2. Only the test suites relevant to the changed areas (`npm run test:gateway` and/or `npm run test:management`), not both by default.
- If a check fails, fix the problems, then re-run only the failed command once. Do not loop on repeated full runs.
- Keep output small: pipe long output through `tail -n 40`, and in the final summary report only the failures, not the full logs.
- Between phases, do not re-verify earlier phases unless a later change touched them.