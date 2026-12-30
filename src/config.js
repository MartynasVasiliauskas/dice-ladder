// ---- Table layout (world units) ----
// Camera sits behind the player's seat. Dealer sits across the table, to one side (top-left on screen).
export const TABLE_Y = 1.2;      // felt surface height
export const FELT_R = 3.3;       // felt radius
export const DEALER_X = -4.6;    // dealer's seat: across from the player
export const DEALER_Z = 2.2;     // ...and off to one side
export const PLAYER_X = 5.0;     // your seat
export const STANDEE_H = 3.1;    // height of a character standee
export const CAM = { x: 9.6, y: 9.2, z: 0 };   // camera sits behind the player's seat

// ---- The ladder on the felt (table-local coordinates; x toward the player, z across the screen) ----
// Tier 1 is on the left of the screen (nearest the dealer), tier 4 on the right.
export const PAD_X = 1.35;       // bet pads
export const ROLL_X = -0.9;      // where the dealer's dice land
export const padZ = (tier) => 1.65 - (tier - 1) * 1.1;

// ---- The party (art from the character sheets) ----
// Files live in assets/chars/<key>_front_upper.png (player) and <key>_portrait.png (thumbnails).
export const CHARACTERS = [
  { key: 'kazimieras', name: 'Kazimieras', desc: 'blond elf' },
  { key: 'martinius',  name: 'Martinius',  desc: 'horned, mallet' },
  { key: 'baronas',    name: 'Baronas',    desc: 'horned, tail' },
  { key: 'mikela',     name: 'Mikela',     desc: 'elf' },
  { key: 'zergas',     name: 'Zergas',     desc: 'orc' },
];
