/** The site's main pages, in the order of the navigation. */
export const SECTIONS = [
  { to: "/", label: "Overview" },
  { to: "/runs", label: "Runs" },
  { to: "/plan", label: "Plan" },
  { to: "/map", label: "Map" },
  { to: "/projects", label: "Projects" },
];

/** The main page an address belongs to: a detail page counts as its list, a part's page as the map. */
export function sectionOf(pathname: string): string | null {
  const first = pathname.split("/")[1] ?? "";
  const path = first === "parts" ? "/map" : `/${first}`;
  return SECTIONS.some((s) => s.to === path) ? path : null;
}
