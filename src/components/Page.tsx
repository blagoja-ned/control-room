import { useEffect, type ReactNode } from "react";
import { BackButton } from "./BackButton";

const SITE = "Control Room";

/**
 * One page's frame: the way back on a page below a list (`detail`), its heading, which also names the region and the browser's tab. The tab's title is outside
 * React's tree (index.html has one from the start), so an effect keeps it in step.
 */
export function Page({
  title,
  className,
  detail = false,
  children,
}: {
  title: string;
  className?: string;
  detail?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} · ${SITE}`;
  }, [title]);
  const classes = ["page", detail && "detail", className].filter(Boolean).join(" ");
  return (
    <section aria-labelledby="page-title" className={classes}>
      {detail && <BackButton />}
      <h1 id="page-title">{title}</h1>
      {children}
    </section>
  );
}
