# Accessibility

Jimmy is used for long stretches of real work, so it has to work with a keyboard, a screen reader,
a small screen and voice. This page says what that means in practice and how each part is checked.

## Principles

- A newcomer can tell what each control acts on. Pickers carry a label, one job uses one kind of
  control, and no raw identifier reaches the screen.
- Structure comes first: landmarks, one `h1` per page, real buttons and links, labelled fields.
- A change that happens without a page load is announced. A purely visual change is not.
- The keyboard path is the primary path. Voice and pointer input add to it.
- Motion respects the reduced-motion setting, and nothing depends on colour alone.

## What is in place

- **Skip link.** The first tab stop jumps to the main region and moves focus into it
  (`apps/web/src/pages/shell/skip-to-main.tsx`).
- **Landmarks and headings.** Pages use semantic regions and a single `h1`.
- **Names and labels.** Icon-only buttons carry an accessible name. Fields, switches and checkboxes
  are tied to a visible label.
- **Live regions.** Errors use `role="alert"` and updates use `role="status"`. New chat replies are
  announced once (`apps/web/src/pages/shell/chat/use-reply-announcement.ts`).
- **Contrast.** The dark and light palettes keep body, muted, faint, link and status text at WCAG AA
  or better (`packages/ui-tokens/src/index.ts`).
- **Reduced motion.** Loading spinners stop animating when the user asks for less motion.
- **Voice.** Dictation turns speech into text with ElevenLabs speech-to-text, and read-aloud speaks
  a reply with ElevenLabs text-to-speech (`apps/web/src/lib/calls/dictation.ts`,
  `apps/web/src/pages/shell/chat/use-read-aloud.ts`). The typed path always works without voice.
- **Languages.** The interface is available in English and Hindi.

## How it is checked

- **axe on real components** in `apps/web/src/lib/accessibility.test.tsx`
  (skip link, not-found page, loading state), `apps/web/src/lib/ui-accessibility.test.tsx`
  (labelled fields, switches, checkboxes, named icon buttons, and a negative case proving an unnamed
  icon button is caught) and `apps/web/src/components/status-messages.a11y.test.tsx` (error, warning
  and success notices, the inline error and the page-level status).
- **Skip link behaviour** in `apps/web/src/pages/shell/skip-to-main.test.tsx`: following the link
  moves focus to the main region.
- **WCAG AA contrast** in `packages/ui-tokens/src/contrast.test.ts`: every text and fill pair in
  both palettes, with translucent colours composited over the surface beneath.
- **Lint rules** in `biome.jsonc` flag a missing `alt`, a label without a control, a click handler
  on a static element and similar problems. A warning fails the build in CI and in the pre-commit
  hook.

## For contributors

Use the real element for the job, give every control a name, and add an axe test beside any new
component that introduces a new pattern. The commands are in `CONTRIBUTING.md`.
