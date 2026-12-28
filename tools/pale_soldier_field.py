"""Soldier Field's stone, repainted: the model's came out orange brick, the building's is pale Indiana limestone.
Swaps the sf_lime_base picture inside the GLBs. Then: node tools/make_ktx2_assets.mjs soldier_field ; node tools/make_asset_manifest.mjs"""
import io, json, struct
import numpy as np
from PIL import Image
for f in ('assets/buildings/chicago/soldier_field.glb', 'assets/buildings/chicago/soldier_field_wing.glb', 'assets/m/buildings/chicago/soldier_field.glb'):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:28 + n + struct.unpack('<I', b[20 + n:24 + n])[0]]
    img = next(i for i in j['images'] if i.get('name') == 'sf_lime_base'); v = j['bufferViews'][img['bufferView']]; o = v.get('byteOffset', 0)
    a = np.asarray(Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')).astype(float)
    y = a @ [.3, .59, .11]; y = 212 + (y - y.mean()) * 0.8 # the joints stay, softer
    out = io.BytesIO(); Image.fromarray(np.clip(np.stack([y, y, y * .95], -1), 0, 255).astype('uint8')).save(out, 'WEBP', quality=88, method=6); new = out.getvalue()
    print(f, a.shape, 'was', a.mean((0, 1)).round(), len(new), 'bytes')
    pad = b'\0' * (-len(B) % 4); v['byteOffset'] = len(B) + len(pad); v['byteLength'] = len(new); B2 = B + pad + new; B2 += b'\0' * (-len(B2) % 4)
    j['buffers'][0]['byteLength'] = len(B2)
    J = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); J += b' ' * (-len(J) % 4)
    open(f, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(J) + len(B2)) + struct.pack('<I4s', len(J), b'JSON') + J + struct.pack('<I4s', len(B2), b'BIN\0') + B2)
