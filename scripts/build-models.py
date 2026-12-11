# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = ["numpy", "trimesh", "open3d"]
# ///
"""Convert the Micro Duck (MJCF + STL) and Reachy Mini (URDF + STL) meshes into two small GLBs.

    uv run scripts/build-models.py --duck <microduck dir> --reachy <reachy_mini description dir> --out web/assets

Run by hand, never by the game. Output: microduck.glb and reachy-mini.glb, Y up, metres, standing
on y=0, facing +Z, one node per moving body named after its joint (the joint's axis and range are
in the node `extras`), flat colours, decimated.
"""
import argparse
import json
import struct
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
import open3d as o3d
import trimesh

# Source frames (MJCF, URDF) are x forward, y left, z up. glTF here: Z forward, X left, Y up.
# (x, y, z) -> (y, z, x) is a proper rotation; it is put on the root node only, so every node
# below keeps its source-frame transform and its joint axis exactly as written in the source.
P = np.array([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0], [0, 0, 0, 1]], float)


def rt(rot, pos):
    m = np.eye(4)
    m[:3, :3] = rot
    m[:3, 3] = pos
    return m


def quat_to_rot(w, x, y, z):
    n = np.sqrt(w * w + x * x + y * y + z * z)
    w, x, y, z = w / n, x / n, y / n, z / n
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def rpy_to_rot(r, p, y):
    cr, sr, cp, sp, cy, sy = np.cos(r), np.sin(r), np.cos(p), np.sin(p), np.cos(y), np.sin(y)
    return (np.array([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]])
            @ np.array([[cp, 0, sp], [0, 1, 0], [-sp, 0, cp]])
            @ np.array([[1, 0, 0], [0, cr, -sr], [0, sr, cr]]))


def floats(s, n, default):
    return [float(v) for v in s.split()] if s else list(default)


class Node:
    def __init__(self, name, local, joint=None):
        self.name, self.local, self.joint = name, local, joint
        self.parts = []  # (mesh file, 4x4 in node frame, rgba)
        self.children = []


def parse_mjcf(path):
    root = ET.parse(path).getroot()
    mesh_files = {m.get('name') or Path(m.get('file')).stem: m.get('file') for m in root.iter('mesh')}
    colours = {m.get('name'): floats(m.get('rgba'), 4, (.8, .8, .8, 1)) for m in root.iter('material')}

    def walk(body):
        pos = floats(body.get('pos'), 3, (0, 0, 0))
        quat = floats(body.get('quat'), 4, (1, 0, 0, 0))
        local = rt(quat_to_rot(*quat), pos)
        joints = [j for j in body.findall('joint') if j.get('type', 'hinge') in ('hinge', 'slide')]
        top = node = None
        for j in joints or [None]:
            if j is None:
                n = Node(body.get('name'), local)
            else:
                lo, hi = floats(j.get('range'), 2, (-3.14159, 3.14159))
                n = Node(j.get('name'), local if node is None else np.eye(4), dict(
                    axis=floats(j.get('axis'), 3, (0, 0, 1)), min=lo, max=hi, type='hinge'))
            if node:
                node.children.append(n)
            top = top or n
            node = n
        for g in body.findall('geom'):
            if g.get('class') != 'visual' or g.get('mesh') is None:
                continue
            m = rt(quat_to_rot(*floats(g.get('quat'), 4, (1, 0, 0, 0))), floats(g.get('pos'), 3, (0, 0, 0)))
            node.parts.append((mesh_files[g.get('mesh')], m, colours.get(g.get('material'), [.8, .8, .8, 1])))
        for c in body.findall('body'):
            node.children.append(walk(c))
        return top

    world = root.find('worldbody')
    return walk(world.find('body'))


def parse_urdf(path):
    root = ET.parse(path).getroot()
    colours = {m.get('name'): floats(m.find('color').get('rgba'), 4, (.8, .8, .8, 1))
               for m in root.iter('material') if m.find('color') is not None}
    links = {l.get('name'): l for l in root.findall('link')}
    by_parent = {}
    for j in root.findall('joint'):
        by_parent.setdefault(j.find('parent').get('link'), []).append(j)
    child_names = {j.find('child').get('link') for j in root.findall('joint')}

    def build(link_name, name, local, joint):
        n = Node(name, local, joint)
        for v in links[link_name].findall('visual'):
            mesh = v.find('geometry/mesh')
            if mesh is None:
                continue
            o = v.find('origin')
            m = rt(rpy_to_rot(*floats(o.get('rpy') if o is not None else None, 3, (0, 0, 0))),
                   floats(o.get('xyz') if o is not None else None, 3, (0, 0, 0)))
            mat = v.find('material')
            rgba = colours.get(mat.get('name')) if mat is not None else None
            n.parts.append((mesh.get('filename').split('/')[-1], m, rgba or [.8, .8, .8, 1]))
        for j in by_parent.get(link_name, []):
            o = j.find('origin')
            lm = rt(rpy_to_rot(*floats(o.get('rpy') if o is not None else None, 3, (0, 0, 0))),
                    floats(o.get('xyz') if o is not None else None, 3, (0, 0, 0)))
            jt = j.get('type')
            info = None
            if jt in ('revolute', 'continuous'):
                lim = j.find('limit')
                info = dict(axis=floats(j.find('axis').get('xyz'), 3, (0, 0, 1)), type='hinge',
                            min=float(lim.get('lower')) if lim is not None and lim.get('lower') else -3.14159,
                            max=float(lim.get('upper')) if lim is not None and lim.get('upper') else 3.14159)
            kid = build(j.find('child').get('link'), j.get('name'), lm, info)
            if info or kid.parts or kid.children:  # drop empty fixed frames (cameras, closing frames)
                n.children.append(kid)
        return n

    top = [n for n in links if n not in child_names][0]
    return build(top, top, np.eye(4), None)


def walk(node, parent=np.eye(4)):
    world = parent @ node.local
    yield node, world
    for c in node.children:
        yield from walk(c, world)


def load_meshes(root, mesh_dir, faces_budget, min_size):
    """Decimate each unique STL once; its share of the budget follows its total surface area over all its uses."""
    raw, area, count = {}, {}, {}
    for node, _ in walk(root):
        for f, m, _c in node.parts:
            if f not in raw:
                t = trimesh.load(Path(mesh_dir) / f, force='mesh')
                t.merge_vertices()
                raw[f] = t
            area[f] = area.get(f, 0) + raw[f].area
            count[f] = count.get(f, 0) + 1
    drop = {f for f, t in raw.items() if np.linalg.norm(t.extents) < min_size}
    total = sum(a for f, a in area.items() if f not in drop)
    out = {}
    for f, t in raw.items():
        if f in drop:
            continue
        target = int(max(16, faces_budget * area[f] / total / count[f]))
        v, fa = np.asarray(t.vertices, float), np.asarray(t.faces)
        if len(fa) > target:
            m = o3d.geometry.TriangleMesh(o3d.utility.Vector3dVector(v), o3d.utility.Vector3iVector(fa))
            m = m.simplify_quadric_decimation(target)
            v, fa = np.asarray(m.vertices), np.asarray(m.triangles)
        out[f] = (np.asarray(v, float), np.asarray(fa))
    return out, drop


def write_glb(root, meshes, path, rot_to_gl):
    """Hand-written glTF 2.0: node tree, one mesh per node (one primitive per colour), extras."""
    nodes, gl_meshes, materials, accessors, views, blob = [], [], [], [], [], bytearray()
    mat_index = {}

    def add_view(data, target):
        while len(blob) % 4:
            blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(data), target=target))
        blob.extend(data)
        return len(views) - 1

    def emit(node):
        idx = len(nodes)
        entry = dict(name=node.name)
        nodes.append(entry)
        m = node.local
        if not np.allclose(m, np.eye(4)):
            entry['matrix'] = m.T.flatten().tolist()
        if node.joint:
            entry['extras'] = dict(joint=node.name, **node.joint)
        by_colour = {}
        for f, pm, rgba in node.parts:
            if f in meshes:
                v, fa = meshes[f]
                by_colour.setdefault(tuple(round(c, 4) for c in rgba), []).append((v @ pm[:3, :3].T + pm[:3, 3], fa))
        prims = []
        for rgba, group in by_colour.items():
            vs, fs, off = [], [], 0
            for v, fa in group:
                vs.append(v)
                fs.append(fa + off)
                off += len(v)
            v, fa = np.vstack(vs).astype(np.float32), np.vstack(fs)
            fa = fa.astype(np.uint32 if len(v) > 65535 else np.uint16)
            pv = add_view(v.tobytes(), 34962)
            accessors.append(dict(bufferView=pv, componentType=5126, count=len(v), type='VEC3',
                                  min=v.min(0).tolist(), max=v.max(0).tolist()))
            pa = len(accessors) - 1
            iv = add_view(fa.tobytes(), 34963)
            accessors.append(dict(bufferView=iv, componentType=5125 if fa.dtype == np.uint32 else 5123,
                                  count=fa.size, type='SCALAR'))
            if rgba not in mat_index:
                mat_index[rgba] = len(materials)
                materials.append(dict(pbrMetallicRoughness=dict(baseColorFactor=list(rgba), metallicFactor=0.0,
                                                                roughnessFactor=0.75), doubleSided=True))
            prims.append(dict(attributes=dict(POSITION=pa), indices=len(accessors) - 1, material=mat_index[rgba]))
        if prims:
            gl_meshes.append(dict(name=node.name, primitives=prims))
            entry['mesh'] = len(gl_meshes) - 1
        kids = [emit(c) for c in node.children]
        if kids:
            entry['children'] = kids
        return idx

    robot = emit(root)
    nodes[robot]['matrix'] = (rot_to_gl @ root.local).T.flatten().tolist()
    top = len(nodes)
    nodes.append(dict(name='root', children=[robot]))
    while len(blob) % 4:
        blob.append(0)
    doc = dict(asset=dict(version='2.0', generator='build-models.py'), scene=0, scenes=[dict(nodes=[top])],
               nodes=nodes, meshes=gl_meshes, materials=materials, accessors=accessors, bufferViews=views,
               buffers=[dict(byteLength=len(blob))])
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    total = 12 + 8 + len(js) + 8 + len(blob)
    Path(path).write_bytes(struct.pack('<III', 0x46546C67, 2, total) + struct.pack('<II', len(js), 0x4E4F534A) + js
                           + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))


def build(name, root, mesh_dir, out, faces, min_size):
    meshes, dropped = load_meshes(root, mesh_dir, faces, min_size)
    # rest pose: lowest point on the ground, centred in x/y, in the source frame
    pts = []
    for node, world in walk(root):
        for f, pm, _c in node.parts:
            if f in meshes:
                v = meshes[f][0]
                pts.append((v @ (world @ pm)[:3, :3].T) + (world @ pm)[:3, 3])
    pts = np.vstack(pts)
    lo, hi = pts.min(0), pts.max(0)
    shift = np.array([-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]])
    top = np.eye(4)
    top[:3, 3] = shift
    root.local = top @ root.local
    write_glb(root, meshes, out, P)
    size = Path(out).stat().st_size
    joints = [n.name for n, _ in walk(root) if n.joint]
    print(f'{name}: {out} {size / 1e6:.2f} MB, {sum(len(m[1]) for m in meshes.values())} unique faces, '
          f'{len(dropped)} tiny parts dropped, height {hi[2] - lo[2]:.3f} m, {len(joints)} joints')
    print('  joints:', ', '.join(joints))
    return size


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--duck', required=True, help='Micro Duck directory (robot_walk.xml and assets/)')
    ap.add_argument('--reachy', required=True, help='Reachy Mini description directory (urdf/robot.urdf)')
    ap.add_argument('--out', required=True, help='output directory (web/assets)')
    ap.add_argument('--faces', type=int, default=36000, help='face budget per model')
    ap.add_argument('--min-size', type=float, default=0.004, help='drop parts smaller than this (metres)')
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    duck, reachy = Path(a.duck), Path(a.reachy)
    sizes = [
        build('duck', parse_mjcf(duck / 'robot_walk.xml'), duck / 'assets', out / 'microduck.glb', a.faces, a.min_size),
        build('reachy', parse_urdf(reachy / 'urdf' / 'robot.urdf'), reachy / 'urdf' / 'assets',
              out / 'reachy-mini.glb', a.faces, a.min_size)]
    if max(sizes) > 1.5e6:
        sys.exit('a GLB is over 1.5 MB: lower --faces')


if __name__ == '__main__':
    main()
