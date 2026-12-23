"""The army: what it drives (ground.py) and flies (aircraft.py). kit.py is what they are put together from."""
import aircraft
import ground

ALL = {**ground.ALL, **aircraft.ALL}
