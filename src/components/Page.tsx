import { useEffect, type ReactNode } from "react";

const SITE = "Control Room";

/**
 * One page's frame: its heading, which also names the region and the browser's tab. The tab's title is outside
 * React's tree (index.html has one from the start), so an effect keeps it in step.
 */
export function Page({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · ${SITE}`;
  }, [title]);
  return (
    <section aria-labelledby="page-title" className={className === undefined ? "page" : `page ${className}`}>
      <h1 id="page-title">{title}</h1>
      {children}
    </section>
  );
}
