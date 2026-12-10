import { Trans } from "@lingui/react/macro";

export const MAIN_CONTENT_ID = "main-content";

/**
 * The first tab stop: lets keyboard and screen-reader users jump past the rail and sidebar
 * straight into the page. Hidden until it takes focus, so it never changes the layout.
 */
export function SkipToMainLink() {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      onClick={(event) => {
        const main = document.getElementById(MAIN_CONTENT_ID);
        if (!main) return;
        event.preventDefault();
        main.focus();
      }}
      className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-body focus:text-foreground focus:outline-2 focus:outline-ring"
    >
      <Trans>Skip to main content</Trans>
    </a>
  );
}
