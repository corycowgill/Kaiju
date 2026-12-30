"""Daniel Chester French's Lincoln in his chair -> assets/levels/dc_lincoln.bin (src/levels/dcStatues.js reads it after dc_statues.bin, in place of its 'lincoln').

    python tools/build_dc_lincoln.py <the Meshy model .glb>

Made with Meshy (image 01a2c84d-7baa-744d-954f-0e22560a69ef, model 01a2c84d-e6d4-750a-8cab-330082c408d4). The edges of the chair are cut sharp
again, and the bundles of rods (fasces) on the fronts of its arms, which came out flat, are laid on. 1 high, feet at 0, looking along +z.
"""
import sys
from pathlib import Path
import numpy as np
import open3d as o3d
import trimesh
import pymeshlab
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
sys.path.insert(0, str(Path(__file__).resolve().parent))
from statuary import far, pack  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / 'assets/levels/dc_lincoln.bin'


def creased(P, F, deg):
    """Corners split where two faces meet at more than deg; each corner's normal the mean of its own smooth group, by angle and area."""
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; g = np.cross(b - a, c - a); L = np.linalg.norm(g, axis=1); ok = L > 1e-10; F, g = F[ok], g[ok]; n = g / L[ok][:, None]; m = len(F)
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1); t = np.tile(np.arange(m), 3); o = np.lexsort((e[:, 1], e[:, 0])); e, t = e[o], t[o]; s = np.nonzero((e[1:] == e[:-1]).all(1))[0]; t0, t1, ed = t[s], t[s + 1], e[s]
    k = (n[t0] * n[t1]).sum(1) > np.cos(np.radians(deg)); t0, t1, ed = t0[k], t1[k], ed[k]; key = lambda t, v: t * 3 + (F[t] == v[:, None]).argmax(1)  # (a face's corner)
    I = np.concatenate([key(t0, ed[:, 0]), key(t0, ed[:, 1])]); J = np.concatenate([key(t1, ed[:, 0]), key(t1, ed[:, 1])]); q, lab = connected_components(coo_matrix((np.ones(len(I)), (I, J)), (m * 3, m * 3)), directed=False)
    N = np.zeros((q, 3)); np.add.at(N, lab, np.repeat(g, 3, axis=0)); Q = np.zeros((q, 3)); Q[lab] = P[F.reshape(-1)]; return Q, N / np.maximum(1e-12, np.linalg.norm(N, axis=1, keepdims=True)), lab.reshape(-1, 3)


def join(*parts):
    P, N, F, n = [], [], [], 0
    for p, q, f in parts: P.append(p); N.append(q); F.append(f + n); n += len(p)
    return np.concatenate(P), np.concatenate(N), np.concatenate(F)


def half_rod(x, y0, y1, z, r, seg=5):
    """A rod standing half out of a wall that looks along +z."""
    a = np.linspace(np.pi, 0, seg + 1); P = np.array([[x + np.cos(t) * r, y, z + np.sin(t) * r] for y in (y0, y1) for t in a]); N = np.array([[np.cos(t), 0, np.sin(t)] for _ in (0, 1) for t in a]); s = seg + 1
    F = [f for i in range(seg) for f in ((i, i + 1, s + i + 1), (i, s + i + 1, s + i))]; return P, N, np.array(F)


def bar(x0, x1, y0, y1, z0, z1, lean=0.0):
    """A strap across the rods; lean: how much higher its right end is."""
    c = np.array([[x, y + (lean if x == x1 else 0), z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]); Q, N, F = [], [], []
    for q in ((1, 5, 7, 3), (3, 7, 6, 2), (0, 4, 5, 1), (0, 1, 3, 2), (5, 4, 6, 7)): p = c[list(q)]; n = np.cross(p[1] - p[0], p[2] - p[0]); k = len(Q); Q += list(p); N += [n / np.linalg.norm(n)] * 4; F += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    return np.array(Q), np.array(N), np.array(F)


def main():
    s = trimesh.load(sys.argv[1], process=False); m = s.to_geometry(); m = trimesh.Trimesh(m.vertices, m.faces, process=False); m.merge_vertices(merge_tex=True, merge_norm=True)
    P = np.array(m.vertices, float); F = np.array(m.faces, int); H = np.ptp(P[:, 1]); P[:, 1] -= P[:, 1].min(); P[:, [0, 2]] -= (P[:, [0, 2]].min(0) + P[:, [0, 2]].max(0)) / 2; P /= H
    ray = o3d.t.geometry.RaycastingScene(); ray.add_triangles(o3d.core.Tensor(P.astype('f4')), o3d.core.Tensor(F.astype('u4')))
    def front(xs, y): d = ray.cast_rays(o3d.core.Tensor(np.array([[x, y, 3, 0, 0, -1] for x in xs], 'f4')))['t_hit'].numpy(); return 3 - d
    if '-m' in sys.argv:
        xs = np.arange(-.38, .381, .01)
        for y in np.arange(.12, .72, .04): print(f'{y:.2f}', ' '.join('  .  ' if not np.isfinite(z) else f'{z:+.2f}' for z in front(xs, y)))
        return
    rods = []
    for x0, x1 in ARMS:
        n = 6; r = (x1 - x0) / n / 2; z = float(np.median(front(np.linspace(x0 + r, x1 - r, 9), .40)))
        for i in range(n): rods.append(half_rod(x0 + r * (2 * i + 1), LOW, HIGH, z - .001, r * .96))
        for y in (LOW, (LOW + HIGH) / 2 - .012, HIGH - .03): rods.append(bar(x0 - .002, x1 + .002, y, y + .026, z - .001, z + r + .004))
        for y, d in ((LOW + .06, .12), ((LOW + HIGH) / 2 + .05, .12)): rods.append(bar(x0, x1, y, y + .016, z - .001, z + r + .002, d if x0 < 0 else -d) if x0 < 0 else bar(x0, x1, y + d, y + d + .016, z - .001, z + r + .002, -d))
    # half the triangles are in flat stone and broad cloth: thinned there, the head and the hands (y > .6) left as they are
    ms = pymeshlab.MeshSet(); ms.add_mesh(pymeshlab.Mesh(P, F)); ms.compute_selection_by_condition_per_face(condselect='y0 < 0.6 && y1 < 0.6 && y2 < 0.6'); up = int((P[F][:, :, 1] >= .6).any(1).sum())
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=5200, selected=True, preserveboundary=True, preservenormal=True, planarquadric=True, planarweight=.002, qualitythr=.3); q = ms.current_mesh(); P, F = q.vertex_matrix(), q.face_matrix(); print('head and hands', up, 'all', len(F))
    full = join(creased(P, F, 48), *rods); Q, N, G = creased(P, F, 48); lite = far(*creased(P, F, 180), 2600)
    out = {'lincoln': [full, lite]}; [print(len(p), len(f), p.min(0).round(3), p.max(0).round(3)) for p, _, f in out['lincoln']]; pack(OUT, out); print(OUT, OUT.stat().st_size)


ARMS = ((-.303, -.222), (.258, .339)); LOW, HIGH = .17, .575
if __name__ == '__main__': main()
