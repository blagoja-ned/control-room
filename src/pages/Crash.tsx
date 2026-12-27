import { Page } from "../components/Page";

/**
 * Shown by the router when a page fails while it is drawn, or when its code cannot be loaded (a tab left open while
 * a new version was published asks for files that are gone). Loading the page again mends the second case. The
 * error's own text goes to the console, not to the page.
 */
export function Crash() {
  return (
    <Page title="This page could not be shown">
      <div role="alert" className="state state-error">
        <p>Something went wrong while drawing it. If the site was just updated, loading the page again mends this.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Load the page again
        </button>
      </div>
      <p>
        {/* a plain link: it starts the app afresh, which a link inside a failed app would not */}
        <a href="/">Go to the overview</a>
      </p>
    </Page>
  );
}
