/** Main sections, shared by the top bar and the phone tab bar. */
export const NAV_ITEMS = [
  { href: "/", label: "Explore", icon: "explore" },
  { href: "/watchlist", label: "Watchlist", icon: "watchlist" },
  { href: "/calculator", label: "Calculator", icon: "calculator" },
] as const;

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/" || pathname.startsWith("/stocks");
  return pathname === href || pathname.startsWith(`${href}/`);
}
