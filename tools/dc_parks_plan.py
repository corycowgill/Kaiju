"""What build_dc_parks.py lays by hand: places where the map data is silent or older than the District's aerial photographs of 2025."""
NO_CARS = set()      # streets that are squares now
NO_PATH = set()
NO_WALL = set()
OPEN = set()         # landmarks one walks into: the ground goes on under them
IN_WATER = set()     # and those that stand in a pool
DRY = set()          # the layout's ponds that hold no water
POOLS = []
GROUND, FIRST, GAPS, REST, LAWN = [], [], [], [], []
GREEN, PAVED, YARDS, NO_TREES, GROVES = [], [], [], [], []
HEDGES, BARRIERS = [], {}
BENCHES, LAMPS, BOLLARDS, BINS = [], [], [], []
def trees(): return []
