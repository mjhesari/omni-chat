# CodexMonitor UI Implementation Plan

> Execution: native implementation in this session, preserving the current uncommitted agent work.

**Goal:** Apply the supplied CodexMonitor screenshot's dark desktop workspace design throughout OmniDesk.

**Architecture:** Keep existing routes, providers, API operations, preferences and translations. Restyle shared tokens and feature styles, reshape the shared shell, and add a responsive inspector using existing chat and gateway state.

**Tech Stack:** Next.js 16, React 19, CSS, Lucide, existing Persian/English i18n.

**Spec:** https://github.com/Dimillian/CodexMonitor/blob/main/screenshot.png

## Design

- Graphite canvas `#111218`, sidebar `#15161b`, raised panels `#20222b`, separators `#32343e`, text `#e8e8ed`, muted blue accent `#81b9d2`.
- Three desktop panes: compact project/navigation sidebar, flexible workspace, contextual inspector. Collapse the inspector into a dialog on smaller screens and retain the mobile navigation drawer.
- System typography for English; Vazirmatn for Persian. Compact toolbar, restrained rounded controls, blue user messages, mint assistant markers and quiet surface gradients.
- Use actual conversations, model capabilities, generation settings and connection state. Do not invent Git changes, usage quotas, projects or terminal actions.

## Tasks

- [x] Replace the existing purple/navy palette with shared graphite and blue tokens across all existing feature styles.
- [x] Reshape the shared shell and sidebar, add working inspector visibility controls and responsive drawers.
- [x] Add inspector views for context, recent conversations and the model catalog with native keyboard-accessible controls.
- [x] Adapt chat welcome, messages and composer to the reference's desktop workspace proportions; keep all existing chat actions.
- [x] Make management, catalog, analytics, settings and agent surfaces use the same visual system and fit narrower workspace panes.
- [ ] At the end of implementation, run `npm run lint && npm run typecheck` once; fix failures and rerun only a failed command once. Run only relevant existing gateway/management suites when their required server is available, without running a build.

## Review Focus

- Mobile drawers close and restore focus; hidden panes do not appear in keyboard navigation.
- Persian and English preserve readable direction, model identifiers and text-size preferences.
- Long titles, model names and table content stay within their panes.
- Chat streaming, model selection, storage notices and existing project review actions retain their behavior.
- Empty, unavailable and mock states remain truthful and offer the existing appropriate actions.

The local code graph has no index for this workspace; source inspection is the structural fallback. Browser tooling will be used if available, subject to the repository's end-of-phase verification restriction.
