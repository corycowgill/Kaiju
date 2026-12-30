// Real places tied to mass death, war dead or an assassination. They stand in the cities and can be
// brought down like any building (points, health and the landmark tally are the same), but the game
// never calls them out: no DOWN GOES / THROUGH THE banner, no bounty, no Kaiju Cam caption.
// Keys are landmark ids (assets/levels/*_layout.json, src/levels/*_heroes.js).
export const QUIET_PLACES = new Set([
  // Washington
  'holocaust_museum', 'vietnam_wall', 'korean_war_memorial', 'wwii_memorial', 'dc_war_memorial', 'navy_memorial',
  'mlk_memorial', 'nmaahc', 'nmai', 'fords_theatre', 'petersen_house',
  'national_law_enforcement_museum_west', 'national_law_enforcement_musuem_east', // (the id is spelled so in dc_heroes.js)
  'disabled_american_veterans', 'vfw_building',
  'ww1_memorial', 'law_enforcement_officers_memorial', 'disabled_veterans_memorial', 'japanese_american_memorial', 'native_american_veterans_memorial',
  'vietnam_womens_memorial', 'three_servicemen', 'desert_storm_memorial', 'first_division_monument', 'first_division_tablets', 'first_division_bed', 'second_division_memorial', 'second_division_wing',
  'flaming_sword', 'holodomor_memorial', 'victims_of_communism_memorial', 'grand_army_monument', 'navy_merchant_marine_memorial', 'butt_millet_fountain',
  // San Francisco
  'war_memorial_veterans_building', 'war_memorial_opera_house', 'marines_memorial_club_and_hotel',
  // Ordinary towers whose name reads as New York's on a banner: Tokyo (Hamamatsucho), Seattle
  'world_trade_center_hamamatsucho', 'world_trade_center_west',
  // Houses of worship whose name does not say so (placeNames.js leaves out the ones that do)
  'st_peters_in_the_loop', 'zojoji', 'tsukiji_honganji',
]);
/** True for a building the game brings down without naming it. */
export const isQuietPlace = (b) => !!b && QUIET_PLACES.has(b.landmarkId);
