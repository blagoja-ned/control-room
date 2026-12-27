import { useLayoutEffect, type ReactNode } from "react";
import { BackButton } from "./BackButton";

const SITE = "Control Room";

/**
 * One page's frame: the way back on a page below a list (`detail`), its heading, which also names the region and the browser's tab. The tab's title is outside
 * React's tree (index.html has one from the start), so an effect sets it, at the same moment as the heading.
 */
export function Page({
  title,
  lead,
  className,
  detail = false,
  children,
}: {
  title: string;
  /** What the page shows and why, for a visitor who sees it for the first time. */
  lead?: ReactNode;
  className?: string;
  detail?: boolean;
  children: ReactNode;
}) {
  useLayoutEffect(() => {
    document.title = `${title} · ${SITE}`;
  }, [title]);
  const classes = ["page", detail && "detail", className].filter(Boolean).join(" ");
  return (
    <section aria-labelledby="page-title" className={classes}>
      {detail && <BackButton />}
      <h1 id="page-title">{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      {children}
    </section>
  );
}
