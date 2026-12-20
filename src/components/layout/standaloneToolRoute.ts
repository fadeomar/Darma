export const MINIPAINT_ROUTE = "/tools/mini-paint";

export function isStandaloneToolRoute(pathname: string | null): boolean {
  return pathname?.replace(/\/$/, "") === MINIPAINT_ROUTE;
}
