# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses semantic versioning.

## Unreleased

### Added

- A WCAG AA contrast test for the web and mobile text palettes, with translucent colors composited
  over their surface.
- Accessibility tests for notice tones, the inline error and the whole-page loading status.
- `X-Content-Type-Options: nosniff` on every document the web server answers, with a test for the
  header and the per-path policy.
- `SECURITY.md`, `CONTRIBUTING.md`, `docs/EVALUATION.md`, `docs/TESTING.md` and
  `docs/ACCESSIBILITY.md`, plus a repository rule that keeps the evaluation links honest.

### Changed

- Dark, light and mobile tertiary text and the solid destructive fill meet WCAG AA contrast.
- The proxy transport test clears both cases of `NO_PROXY`, so a developer shell no longer changes
  its result.

### Fixed

- The proxy transport test no longer fails when the developer environment exports
  `no_proxy=localhost`.

## 0.1.0

The first release. See `README.md` for the feature set.
