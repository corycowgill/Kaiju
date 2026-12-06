"""Shared helpers for the Chicago realistic-building pipeline (stdlib only)."""
import json, math, os, re, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
LAYOUT = os.path.join(REPO, 'assets/levels/chicago_layout.json')
QUEUE = os.path.join(HERE, 'queue.json')
DOSSIERS = os.path.join(HERE, 'dossiers')
SPECS = os.path.join(HERE, 'specs')
CACHE = os.path.join(HERE, '.cache')          # reference photos, raw API replies (not committed)
GLB_DIR = os.path.join(REPO, 'assets/buildings/chicago')
HEROES_JS = os.path.join(REPO, 'src/levels/chicago_heroes.js')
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
        self.kx = 111320 * math.cos(math.radians(self.lat0))
        self.kz = 110574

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
