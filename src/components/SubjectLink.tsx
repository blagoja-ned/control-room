import type { ReactNode } from "react";
import { Link, useViewTransitionState } from "react-router";

/**
 * A link from a list to the page of one of its items. While the browser changes the page, the link and the new
 * page's heading are the same thing to it (the name `subject`, also on `.page.detail h1` in the styles), so the one
 * grows into the other. Browsers without view transitions simply change the page.
 */
export function SubjectLink({ to, children }: { to: string; children: ReactNode }) {
  const going = useViewTransitionState(to);
  return (
    <Link to={to} viewTransition style={going ? { viewTransitionName: "subject" } : undefined}>
      {children}
    </Link>
  );
}
