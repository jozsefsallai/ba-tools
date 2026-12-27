// Pages that fill the window and scroll inside themselves, without a footer;
// "wide" ones only from `lg` up, where their columns sit side by side.
export type FullHeightLayout = "always" | "wide";

export function getFullHeightLayout(pathname: string): FullHeightLayout | null {
  if (
    pathname.startsWith("/plana-ai") ||
    pathname === "/cafe-planner" ||
    pathname.startsWith("/cafe-planner/")
  ) {
    return "always";
  }

  if (
    pathname === "/recollection-lobbies" ||
    pathname.startsWith("/recollection-lobbies/")
  ) {
    return "wide";
  }

  return null;
}
