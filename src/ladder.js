// Dice Ladder rules. Pure logic: no rendering and no randomness of its own.
//
// The dealer rolls one die per tier, starting at tier 1, up to the highest tier that has a bet.
// A losing roll burns that tier and every tier above it. Players on a burned tier lose.
// Players on tiers below the first loss have already won and keep their winnings.

export const TIERS = [
  { tier: 1, die: 'd10', sides: 10, lose: [1, 10], payout: 1, color: '#5b1d3a' },
  { tier: 2, die: 'd8', sides: 8, lose: [1, 8], payout: 2, color: '#24594b' },
  { tier: 3, die: 'd6', sides: 6, lose: [1, 6], payout: 4, color: '#6b4a1e' },
  { tier: 4, die: 'd4', sides: 4, lose: [1, 4], payout: 8, color: '#3d2f7a' },
];
// Payouts confirmed by the user: tier 1 1:1, tier 2 2:1, tier 3 4:1, tier 4 8:1.

// How many dice the dealer has to roll: up to the highest tier that has a bet.
export function rollsNeeded(bets) {
  return Math.max(0, ...bets.map((b) => b.tier));
}

// Decide the faces up front, the way a GM roll would. values[i] is the face for tier i + 1.
export function rollValues(count, rand) {
  return Array.from({ length: count }, (_, i) => 1 + Math.floor(rand() * TIERS[i].sides));
}

// bets: [{ tier, amount, ... }]. Returns where the ladder burned (0 = never) and each bet's outcome.
// returned = stake back + winnings, so a loss returns 0.
export function resolveRound(bets, values) {
  const maxTier = rollsNeeded(bets);
  let burnedFrom = 0;
  for (let t = 1; t <= maxTier; t++) {
    if (TIERS[t - 1].lose.includes(values[t - 1])) { burnedFrom = t; break; }
  }
  const outcomes = bets.map((b) => {
    const won = burnedFrom === 0 || b.tier < burnedFrom;
    const returned = won ? b.amount * (1 + TIERS[b.tier - 1].payout) : 0;
    return { ...b, won, returned };
  });
  return { burnedFrom, outcomes };
}
