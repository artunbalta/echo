/**
 * Places with a village on them, for whoever needs more than one: ten on a coast with a dock, ten inland, from tundra
 * to rainforest, and from a dozen people to four dozen. Every one was opened on a hundred days of one year
 * (`tests/cells.test.ts` opens them all on one) and had people on each.
 */
export const DRURNSCREE = "84dcee5ffffffff";
export const CELLS: readonly string[] = [
  DRURNSCREE, // the village a visitor comes to: beach, grassland, forest; a dock
  "843f6a1ffffffff", // Senstrand: beach, grassland; a dock, many fields
  "84916b3ffffffff", // Staalemnet: wooded coast; a dock
  "84d0597ffffffff", // Jeindkeimreef: wooded coast; a dock
  "848e849ffffffff", // Burncragscree: open coast; a dock
  "849642dffffffff", // Bobarrow: coast; a dock
  "841e9cbffffffff", // Truaguaseam: coast, farmed; a dock
  "8498e2dffffffff", // Gestead: coast; a dock, many people
  "849ecddffffffff", // Mumnohaven: forest down to the sea; a dock
  "84daf35ffffffff", // Miashaiscale: coast, farmed; a dock
  "84bb62dffffffff", // Traughscree: grassland; a mine
  "84261c1ffffffff", // Tokstetide: grassland, tundra; a mine
  "8494a21ffffffff", // Graukfell: forest, savanna
  "8441701ffffffff", // Somsholpost: grassland, forest, savanna
  "8460b61ffffffff", // Niafungate: forest, savanna
  "847735bffffffff", // Niazliarscale: forest, rainforest; a mine
  "8484161ffffffff", // Hezgate: savanna; a mine
  "84b78b1ffffffff", // Relkandsalt: grassland, desert
  "84586e9ffffffff", // Daelfeildwick: forest; a mine
  "84bf147ffffffff", // Daurkcaridge: grassland, taiga; a mine
];
