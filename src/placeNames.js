// What a building is called on a banner. The names come from map data (OpenStreetMap, city records): some hold a second
// name after a semicolon, an address in brackets, the hotel's chain, a company's legal form, or are no name at all but
// a word for what the building is. A place with no name worth shouting comes down like any other building, and so do
// schools, hospitals, shelters, charities, jails and houses of worship: the game never cheers over those (quietPlaces.js
// lists single places). KNOWN_FOR keeps the few churches a city is known by, which have models of their own.
const NOT_A_NAME = /\b(garage|(self|car|public)? ?parking|self park|carpark|substation|pump station|weather facility|storage|restrooms?|toilets?|utility|boiler|loading dock|data cent(er|re)|annex|inc|llc|maintenance|security office|food court entrance|tunnel operations|vent building|regional office|central office|administrative office|real estate|photograph\w*|sheet metal|information modeling)\b|\bcorp\.?$|\b(building|shed|gate|unit|block|bldg|lot|hall|wing|warehouse) ([a-z]{1,2}|\d{1,3})$/i;
const CODE = /^[\W\d_]*$|^\d{1,3}[a-z]$|\b[a-z]\d{2}[a-z]{2,}\b|\b\d{3}[NSEW]\d+\b|^\S{1,2}$/i; // 1320, 99M, UPS M43NY 1009, 505W19
const NO_CHEER = /\b(schools?|kindergarten|child ?care|day ?care|hospitals?|medical cent(er|re)|cancer|breast cent(er|re)|sloan kettering|hospice|clinic|health (center|care)|ambulatory|permanent mission|consulate|embassy of|government in exile|senior (cent(er|re)|housing|living)|shelter|for the blind|synagogue|mosque|islamic|holocaust|temple|jewish|hebrew|church|chapel|cathedral|parish|basilica|shrine|catholic|lutheran|methodist|baptist|presbyterian|episcopal|diocese|correctional|detention|jail|charit(y|ies)|(union|rescue|gospel) mission|disabilit(y|ies)|ronald mcdonald|red cross|hillel|fdny|national committee|funeral|mortuary|fire (station|department)|women's|boys (&|and) girls|monastery|masjid|work release|health services|recovery caf[eé])(?!\w)/i;
const KNOWN_FOR = /^(St\. Patrick's|Grace) Cathedral$/;
const NUMBER_ONLY = /^\d+ (apartments|condominiums?)$/i; // 301 Apartments
// The map data's own slips, as they stood on a banner
const SPELLING = [[/\bMusuem\b/, 'Museum'], [/\bVirgnia\b/i, 'Virginia'], [/\bAssocication\b/, 'Association'], [/\bAssocation\b/, 'Association'], [/\bBuliding\b/, 'Building']];
const FOREIGN = /[぀-ヿ㐀-鿿가-힯]/;
const CHAIN = /\s*(,| - | – )\s*(an?|the|by)?\s*[^,]*\b(hotel|collection|portfolio)\b.*$/i;
const FITS = 40; // letters that go on a banner in one line without getting small

/** The name to show for a map name, '' for none. foreign: names in Japanese, Chinese or Korean script may be shown (the player reads the game in it). */
export function placeTitle(raw, { foreign = false } = {}) {
  const first = String(raw || '').split(';')[0], known = /^(?!30 Rock)\d[^(]*\(([A-Z][^()\d,]* (?:Tower|Building|Plaza|HQ))\)\s*$/.exec(first); // "53W53 (MoMA Tower)", "111 West 57th Street (Steinway Tower)": what people call it is in the brackets
  let s = (known ? known[1] : first).replace(/\s*\([^()]*\)/g, '').replace(/\s*[[(（［].*$/, '').replace(/[´’]/g, "'").replace(/\s+/g, ' ').trim();
  for (const [wrong, right] of SPELLING) s = s.replace(wrong, right);
  if (!s || (FOREIGN.test(s) && !foreign)) return '';
  if (FOREIGN.test(s)) return s;
  const slash = s.split(/\s*\/\s*/)[0];
  if (slash.length >= 10) s = slash;
  if (s.length > 24) s = s.replace(CHAIN, '');
  if (KNOWN_FOR.test(s)) return s;
  if (NOT_A_NAME.test(s) || CODE.test(s) || NUMBER_ONLY.test(s) || NO_CHEER.test(raw)) return '';
  if (s.length > FITS) {
    // "Library of Congress, James Madison Building": the building; "City College of San Francisco - North Beach": the first part
    const [a, b = ''] = s.split(/\s*(?:,|:| - | – )\s*/);
    if (/^\S+ \S+.* Building$/.test(b)) s = b;
    else if (a.length >= 12 && a.includes(' ')) s = a;
  }
  if (s.length > FITS) s = s.replace(/\s+(and the|&(?= United)|Headquarters|Apartments|Condominiums?|Downtown)\b.*$/i, '');
  if (NOT_A_NAME.test(s)) return '';
  return s.replace(/\bBldg\.?$/i, 'Building').replace(/\b(St|Ave|Dr|Blvd)\.$/i, '$1').trim();
}
