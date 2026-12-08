"""Shared helpers for the Chicago realistic-building pipeline (stdlib only)."""
import json, math, os, re, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
# One pipeline, several cities: KAIJU_CITY=sf python3 queue.py ... (default chicago). Chicago's
# working files live beside the scripts; another city's under cities/<city>/.
CITY = os.environ.get('KAIJU_CITY', 'chicago')
CITIES = {
    # glb: where the models go; prefix: that folder relative to the level's asset base (the
    # `file` in the heroes list); const: the export name in the heroes module; kx / kz: the
    # layout's metres per degree when it states its own (meta.projection), else WGS84 at lat0
    'chicago': {'layout': 'chicago_layout.json', 'glb': 'assets/buildings/chicago', 'prefix': '',
                'heroes': 'src/levels/chicago_heroes.js', 'const': 'CHICAGO', 'data': HERE},
    'sf': {'layout': 'sf_layout.json', 'glb': 'assets/buildings/sf/heroes', 'prefix': 'heroes/',
           'heroes': 'src/levels/sf_heroes.js', 'const': 'SF', 'data': os.path.join(HERE, 'cities', 'sf'),
           'kx': 88078.7, 'kz': 110992.5,
           # Districts done in full whatever their height (queue.py): every block of 120 m2 and up
           'also': {'zones': ['fishermans_wharf'], 'name': r'moscone', 'minAreaM2': 120,
                    'namedMinAreaM2': 300}},   # ...and every named building of this size anywhere in the city,
    # New York (Midtown): footprints and heights are the city's own (no osm refs on the blocks)
    'nyc': {'layout': 'nyc_layout.json', 'glb': 'assets/buildings/nyc/heroes', 'prefix': 'heroes/',
            'heroes': 'src/levels/nyc_heroes.js', 'const': 'NYC', 'data': os.path.join(HERE, 'cities', 'nyc'),
            'kx': 84437.8, 'kz': 111049.3},
    # Seattle: the tall blocks, and every named building of 300 m2 and up
    'seattle': {'layout': 'seattle_layout.json', 'glb': 'assets/buildings/seattle/heroes', 'prefix': 'heroes/',
                'heroes': 'src/levels/seattle_heroes.js', 'const': 'SEATTLE', 'data': os.path.join(HERE, 'cities', 'seattle'),
                'kx': 75188.2, 'kz': 111182.7,
                'also': {'zones': [], 'name': r'^$', 'minAreaM2': 1e9, 'namedMinAreaM2': 300}},
    # Washington DC: under the height limit, so the cut is 20 m (queue.py --min-height 20), and
    # every named building of 300 m2 and up. The layout's own projection is common.py's default.
    'dc': {'layout': 'dc_layout.json', 'glb': 'assets/buildings/dc/heroes', 'prefix': 'heroes/',
           'heroes': 'src/levels/dc_heroes.js', 'const': 'DC', 'data': os.path.join(HERE, 'cities', 'dc'),
           'also': {'zones': [], 'name': r'^$', 'minAreaM2': 1e9, 'namedMinAreaM2': 300}},
}
CFG = CITIES[CITY]
DATA = CFG['data']
LAYOUT = os.path.join(REPO, 'assets/levels', CFG['layout'])
QUEUE = os.path.join(DATA, 'queue.json')
DOSSIERS = os.path.join(DATA, 'dossiers')
SPECS = os.path.join(DATA, 'specs')
BUILT = os.path.join(DATA, 'built.json')
CACHE = os.path.join(DATA, '.cache')          # reference photos, raw API replies (not committed)
GLB_DIR = os.path.join(REPO, CFG['glb'])
HEROES_JS = os.path.join(REPO, CFG['heroes'])
UA = 'KaijuBuildingResearch/1.0 (hobby game level tooling)'


def load_layout():
    with open(LAYOUT) as f:
        return json.load(f)


def load_json(path, default=None):
    if not os.path.exists(path):
        return default
    with open(path) as f:
        return json.load(f)


def save_json(path, data, compact=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        if compact:
            json.dump(data, f, separators=(',', ':'))
        else:
            json.dump(data, f, indent=1, ensure_ascii=False)
        f.write('\n')


class Proj:
    """Layout projection: game units (+X east, +Z south) <-> lat/lon, and
    building-local metres (same axes, origin at a chosen world point)."""

    def __init__(self, layout):
        m = layout['meta']
        self.lat0, self.lon0 = m['originLatLon']
        self.s = m['scale']
        self.kx = CFG.get('kx') or 111320 * math.cos(math.radians(self.lat0))
        self.kz = CFG.get('kz') or 110574

    def to_xz(self, lat, lon):
        return ((lon - self.lon0) * self.kx * self.s, -(lat - self.lat0) * self.kz * self.s)

    def to_latlon(self, x, z):
        return (self.lat0 - z / self.s / self.kz, self.lon0 + x / self.s / self.kx)


def poly_area(p):
    a = 0
    for i in range(len(p)):
        x0, y0 = p[i]
        x1, y1 = p[(i + 1) % len(p)]
        a += x0 * y1 - x1 * y0
    return a / 2


def poly_centroid(p):
    a = poly_area(p)
    if abs(a) < 1e-9:
        return (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))
    cx = cy = 0
    for i in range(len(p)):
        x0, y0 = p[i]
        x1, y1 = p[(i + 1) % len(p)]
        k = x0 * y1 - x1 * y0
        cx += (x0 + x1) * k
        cy += (y0 + y1) * k
    return (cx / (6 * a), cy / (6 * a))


def point_in_poly(pt, p):
    x, y = pt
    inside = False
    for i in range(len(p)):
        x0, y0 = p[i]
        x1, y1 = p[(i + 1) % len(p)]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            inside = not inside
    return inside


def dist_to_poly(pt, p):
    """0 inside, else the distance to the nearest edge."""
    if point_in_poly(pt, p):
        return 0.0
    x, y = pt
    best = 1e18
    for i in range(len(p)):
        x0, y0 = p[i]
        x1, y1 = p[(i + 1) % len(p)]
        dx, dy = x1 - x0, y1 - y0
        L = dx * dx + dy * dy
        t = 0 if L == 0 else max(0, min(1, ((x - x0) * dx + (y - y0) * dy) / L))
        best = min(best, math.hypot(x - x0 - t * dx, y - y0 - t * dy))
    return best


_last = {}


def fetch(url, cache_name=None, binary=False, min_gap=1.1, timeout=40, retries=3):
    """GET with a polite per-host gap and an on-disk cache under .cache/."""
    path = os.path.join(CACHE, cache_name) if cache_name else None
    if path and os.path.exists(path) and os.path.getsize(path) > 0:
        with open(path, 'rb') as f:
            data = f.read()
        return data if binary else data.decode('utf-8', 'replace')
    host = urllib.parse.urlparse(url).netloc
    err = None
    for attempt in range(retries):
        wait = _last.get(host, 0) + min_gap * (attempt * 3 + 1) - time.time()
        if wait > 0:
            time.sleep(wait)
        _last[host] = time.time()
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                data = r.read()
            if path:
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, 'wb') as f:
                    f.write(data)
            return data if binary else data.decode('utf-8', 'replace')
        except Exception as e:  # noqa: BLE001 - reported to the caller as None
            err = e
            if getattr(e, 'code', 0) in (400, 404, 410):
                break
    print(f'  ! fetch failed: {url[:110]} ({err})')
    return None


def slug(name):
    s = re.sub(r"[^a-z0-9]+", '_', name.lower().replace('&', 'and').replace("'", '')).strip('_')
    return re.sub(r'_+', '_', s)[:40].strip('_')
