/**
 * Money is stored as integers in poisha (1 taka = 100 poisha) everywhere in
 * this project — see AGENTS.md, "Money is stored as integers (poisha), never
 * floats." This formats a poisha amount for display as whole taka, e.g.
 * formatTaka(129000) === "৳1,290".
 */
export function formatTaka(poisha: number): string {
  if (!Number.isInteger(poisha)) {
    throw new TypeError(`formatTaka expects an integer poisha amount, got ${poisha}`);
  }
  const taka = Math.round(poisha / 100);
  return `৳${taka.toLocaleString("en-US")}`;
}
