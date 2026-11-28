"""Make the reusable orbital-instruments GLB. Scene placements, surface readouts,
rigs and playback live in the scene-layer JSON. Model coordinates are metres.

    python3 -m venv .venv
    .venv/bin/pip install numpy==2.5.5 scipy==1.18.1 Pillow==13.0.0 trimesh==5.2.2
    .venv/bin/python designs/scene-layer/data/models/sources/orbital-instruments.py --out /tmp/models
    .venv/bin/python designs/scene-layer/data/models/sources/orbital-instruments.py --check

The two public image/map inputs are fetched and verified at build time. Use
--sources DIR to read previously downloaded earth.jpg and land.json offline.
Playback uses only the local GLB. A changed model is registered by its digest.
"""

import argparse
import hashlib
import io
import json
import math
import urllib.request
from collections import defaultdict
from itertools import pairwise
from pathlib import Path

import numpy as np
import trimesh as tr
from PIL import Image, ImageDraw, ImageFont, ImageOps
from scipy.interpolate import make_interp_spline
from scipy.ndimage import gaussian_filter
from trimesh.transformations import translation_matrix
from trimesh.visual import TextureVisuals
from trimesh.visual.material import PBRMaterial

parser = argparse.ArgumentParser(description=__doc__)
output = parser.add_mutually_exclusive_group(required=True)
output.add_argument("--out", type=Path, help="Write <sha256>.glb in this directory.")
output.add_argument(
    "--check", action="store_true", help="Compare the result to the registered local model."
)
parser.add_argument(
    "--sources", type=Path, help="Directory containing the verified picture and map inputs."
)
args = parser.parse_args()


def source(filename, url, expected):
    if args.sources:
        raw = (args.sources / filename).read_bytes()
    else:
        with urllib.request.urlopen(url, timeout=45) as response:
            raw = response.read()
    if hashlib.sha256(raw).hexdigest() != expected:
        raise ValueError(f"Unexpected content for {filename} from {url}")
    return raw


earth_bytes = source(
    "earth.jpg",
    "https://images-assets.nasa.gov/image/s114e6076/s114e6076~medium.jpg",
    "3b3c1f238d66543cb676f68348014e561a72521eeadcff99557ba52cf394ec12",
)
land_bytes = source(
    "land.json",
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/693f11422f4e08d2da4566b854dda53eb7c39fb3/geojson/ne_110m_land.geojson",
    "9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9",
)
pi = math.pi
rng = np.random.default_rng(413)


def rotation(axis, angle):
    return tr.transformations.rotation_matrix(angle, axis)


def pose(at):
    return translation_matrix(at)


def mat(name, col, m=0, r=0.6, **maps):
    return PBRMaterial(
        name=name, baseColorFactor=[*col, 255], metallicFactor=m, roughnessFactor=r, **maps
    )


def texture(mesh, material, uv=None):
    if uv is None:
        p = mesh.vertices
        uv = np.column_stack((p[:, 0] * 4 + p[:, 2] * 1.2, p[:, 1] * 3 + p[:, 2] * 2))
    mesh.visual = TextureVisuals(uv=uv, material=material)
    return mesh


def normalmap(height, strength):
    dy, dx = np.gradient(height.astype(float))
    m = np.dstack((-dx * strength, -dy * strength, np.ones_like(dx)))
    m /= np.linalg.norm(m, axis=2)[:, :, None]
    return Image.fromarray(np.uint8(np.clip(m * 0.5 + 0.5, 0, 1) * 255))


N = 512
yy, xx = np.mgrid[:N, :N]
noise = rng.normal(0, 1, (N, N))
rolls = gaussian_filter(noise, 13, mode="wrap") * 26
# Embossed insulation cloth. The seam dips into the quilting while the middle puckers and catches raking light.
waves = np.sin((xx + yy) * pi / 64) ** 2 * np.sin((xx - yy) * pi / 64) ** 2
fold = np.sin(xx * 0.096 + yy * 0.072 + rolls * 3) + np.sin(xx * 0.04 - yy * 0.063 + rolls * 6) * 0.7
rel = waves * 7 + fold * (0.6 + waves * 1.4) + noise * 0.14


def pic(values):
    return Image.fromarray(np.uint8(np.clip(values, 0, 255)))


def cloth(name, c, m):
    col = pic(np.array(c) + ((rel - 3) * 2.8 + noise * 1.7)[:, :, None])
    rr = pic(np.dstack((noise * 0 + 255, 150 + rel * 3, noise * 0 + 255)))
    return mat(
        name,
        [255] * 3,
        m,
        0.77,
        baseColorTexture=col,
        normalTexture=normalmap(rel, 0.16),
        metallicRoughnessTexture=rr,
    )


quilt = cloth("Stitched thermal insulation", [187, 184, 172], 0.35)
foil = cloth("Aluminized polyimide", [160, 118, 55], 0.67)
steel = mat("Aluminium alloy", [188, 193, 194], 0.52, 0.51)
white = mat("Ceramic white", [211, 208, 194], 0.3, 0.43)
black = mat("Gasket", [41, 46, 49], 0.13, 0.64)
dark = mat("Graphite alloy", [89, 93, 92], 0.65, 0.48)
brass = mat("Anodized amber", [177, 119, 48], 0.52, 0.42)
# Solar cell metallization and interconnects at the scale of a panel.
a = np.random.default_rng(416)
cells = Image.new("RGB", (1024, 512))
d = ImageDraw.Draw(cells)
d.rectangle((0, 0, 1024, 512), fill=(64, 43, 36))
for row in range(4):
    for col in range(12):
        x = col * 85.333 + 1
        y = row * 128 + 2
        w = 82
        h = 124
        k = int(a.uniform(0, 13))
        d.polygon(
            [
                (x + 7, y),
                (x + w - 7, y),
                (x + w, y + 7),
                (x + w, y + h - 7),
                (x + w - 7, y + h),
                (x + 7, y + h),
                (x, y + h - 7),
                (x, y + 7),
            ],
            fill=(29 + k, 42 + k, 63 + k),
        )
        for j in range(3, h - 2, 4):
            d.line((x + 2, y + j, x + w - 2, y + j), fill=(54 + k, 62 + k, 77 + k))
        d.line((x + w * 0.32, y, x + w * 0.32, y + h), fill=(151, 130, 104), width=1)
        d.line((x + w * 0.68, y, x + w * 0.68, y + h), fill=(151, 130, 104), width=1)
solar = mat("Solar cell strings", [255] * 3, 0.43, 0.28, baseColorTexture=cells)


# Distinct end-cap and side normals keep fasteners machined flat across the face.
def cylinder(rad, height, trans=None, sections=32):
    m = tr.creation.cylinder(radius=rad, height=height, sections=sections)
    m.unmerge_vertices()
    n = m.face_normals.repeat(3, axis=0).copy()
    if sections > 8:
        side = np.abs(n[:, 2]) < 0.5
        n[side, :2] = m.vertices[side, :2] / rad
        n[side, 2] = 0
    m.vertex_normals = n
    if trans is not None:
        m.apply_transform(trans)
    return m


def cy(r, h, at, n=36):
    return cylinder(r, h, pose(at) @ rotation([1, 0, 0], pi / 2), n)


def box(sz, at):
    m = tr.creation.box(extents=sz, transform=pose(at))
    m.unmerge_vertices()
    return m


def beam(a, b, r, n=12):
    a, b = np.array(a), np.array(b)
    return cylinder(
        r, np.linalg.norm(b - a), pose((a + b) / 2) @ tr.geometry.align_vectors([0, 0, 1], b - a), n
    )


nodes = defaultdict(list)
scene = tr.Scene()


def add(mesh, mt, uv=None):
    nodes[mt.name].append(texture(mesh, mt, uv))


def flush(group):
    for k, geoms in nodes.items():
        vv = []
        ff = []
        uv = []
        nn = []
        off = 0
        for g in geoms:
            vv.extend(g.vertices)
            nn.extend(g.vertex_normals)
            uv.extend(g.visual.uv)
            ff.extend(g.faces + off)
            off += len(g.vertices)
        m = tr.Trimesh(vertices=vv, faces=ff, vertex_normals=nn, process=False)
        texture(m, geoms[0].visual.material, np.array(uv))
        n = group + "-" + k.replace(" ", "-")
        m.merge_vertices(merge_tex=False, merge_norm=False)
        scene.add_geometry(m, node_name=n)
    nodes.clear()


green = mat("Circuit laminate", [39, 77, 65], 0.22, 0.65)
blue = mat("Optical coating", [29, 66, 85], 0.6, 0.21)
red = mat("Isolation red", [151, 56, 39], 0.21, 0.47)
amber = mat("Amber lens", [213, 131, 35], 0.1, 0.28)
ink = mat("Marking", [231, 220, 183], 0.09, 0.74)


# Low-frequency variation, lathe marks, scuffed paint and alloy milling use separate colour and roughness signals.
def finish(name, c, metal, rough, brushed=False):
    n = rng.normal(0, 1, (256, 256))
    pat = gaussian_filter(n, (0.48, 11) if brushed else (0.75, 0.75), mode="wrap")
    mott = gaussian_filter(n, 8, mode="wrap") * 26
    wear = np.zeros_like(n)
    for i in range(58 if brushed else 18):
        x = int(rng.integers(0, 225))
        y = int(rng.integers(0, 255))
        length = int(rng.integers(5, 33))
        wear[y, x : x + length] = rng.uniform(3, 14)
    col = pic(np.array(c) + (pat * 6 + mott * 2.5 + wear)[:, :, None])
    roughimg = pic(np.dstack((n * 0 + 255, 200 + pat * 19 + mott * 7 - wear * 2, n * 0 + 255)))
    return mat(
        name,
        [255] * 3,
        metal,
        rough,
        baseColorTexture=col,
        normalTexture=normalmap(pat + wear * 0.09, 0.19),
        metallicRoughnessTexture=roughimg,
    )


steel = finish("Milled aluminium", [167, 173, 173], 0.57, 0.67, True)
shell = finish("Baked ceramic paint", [190, 189, 174], 0.22, 0.74)
dark = finish("Graphite tread", [77, 82, 80], 0.44, 0.75)
brass = finish("Keyed bronze", [160, 116, 58], 0.59, 0.61, True)

name = ""


def block(x, y, z, w, h, d, m=shell):
    add(box([w, h, d], [x, y, z]), m)


def pipe(a, b, r=0.035, m=steel, n=12):
    add(beam(a, b, r, n), m)


def route(points, r=0.03, m=black):
    for a, b in pairwise(points):
        pipe(a, b, r, m)


def axial_y(x, y, z, r, h, m=steel, n=24):
    add(cy(r, h, [x, y, z], n), m)


def axial_z(x, y, z, r, d, m=steel, n=24):
    add(cylinder(r, d, pose([x, y, z]), n), m)


def axial_x(x, y, z, r, w, m=steel, n=24):
    pipe([x - w / 2, y, z], [x + w / 2, y, z], r, m, n)


def panel(x, y, z, w, h, d, m=shell, corner=0.065):
    # Face flange milled with clipped corners; a narrow edge bevel on both faces.
    pts = np.array(
        [
            [-w / 2 + corner, -h / 2],
            [w / 2 - corner, -h / 2],
            [w / 2, -h / 2 + corner],
            [w / 2, h / 2 - corner],
            [w / 2 - corner, h / 2],
            [-w / 2 + corner, h / 2],
            [-w / 2, h / 2 - corner],
            [-w / 2, -h / 2 + corner],
        ]
    )
    v = []
    f = []
    for dz, k in [(-d / 2, 0.97), (-d * 0.4, 1), (d * 0.4, 1), (d / 2, 0.97)]:
        v.extend([[x + px * k, y + py * k, z + dz] for px, py in pts])
    for l in range(3):
        for i in range(8):
            a = l * 8 + i
            b = l * 8 + (i + 1) % 8
            f.extend([[a, b, b + 8], [a, b + 8, a + 8]])
    for i in range(1, 7):
        f.extend([[0, i + 1, i], [24, 24 + i, 25 + i]])
    mesh = tr.Trimesh(vertices=v, faces=f, process=False)
    mesh.unmerge_vertices()
    add(mesh, m)


def fasteners(x, y, z, w, h):
    for i in (-1, 1):
        for j in (-1, 1):
            axial_z(x + i * w / 2, y + j * h / 2, z, 0.032, 0.012, steel, 16)
            axial_z(x + i * w / 2, y + j * h / 2, z + 0.009, 0.020, 0.014, dark, 6)


def mount(w=1.65, d=0.9):
    block(0, 0.055, 0, w, 0.11, d, dark)
    for x in [-w * 0.43, w * 0.43]:
        for z in [-d * 0.36, d * 0.36]:
            axial_y(x, 0.123, z, 0.054, 0.03, steel, 6)


def back(w=1.65, h=1.0):
    panel(0, h / 2, 0, w, h, 0.14, dark)
    fasteners(0, h / 2, 0.079, w - 0.14, h - 0.14)


def tubehandle(x, y, z, h=0.33, mt=brass):
    route(
        [[x, y - h / 2, z], [x, y - h / 2, z + 0.09], [x, y + h / 2, z + 0.09], [x, y + h / 2, z]],
        0.021,
        mt,
    )


def fins(x, y, z, w, h, d, n=10):
    for i in range(n):
        block(x - w / 2 + w * (i + 0.5) / n, y, z, 0.024, h, d, dark)


def stubs(x, y, z):
    for i in range(3):
        axial_z(x + 0.122 * i, y, z, 0.045, 0.083, steel, 8)
        axial_z(x + 0.122 * i, y, z + 0.049, 0.026, 0.027, black)


def read(x, y, z, w=0.68, h=0.26):
    panel(x, y, z - 0.019, w + 0.065, h + 0.062, 0.038, black, 0.024)


def fixed():
    flush(name + "-frame")


def moving(group):
    flush(name + "-" + group)


def stamp(x, y, z, w, h, text):
    # Markings are printed on the instrument itself and move with its housing.
    mark = Image.new("RGB", (512, 96), (194, 190, 163))
    p = ImageDraw.Draw(mark)
    ft = ImageFont.load_default(size=42)
    p.text((20, 20), text, fill=(41, 48, 46), font=ft)
    p.rectangle((0, 0, 9, 95), fill=(156, 89, 40))
    tex = mat("Tag-" + name, [255] * 3, 0.04, 0.79, baseColorTexture=mark)
    screen(x, y, z, w, h, tex)


def legend(x, y, z, w, h, title, line):
    tag = Image.new("RGB", (512, 192), (52, 58, 57))
    p = ImageDraw.Draw(tag)

    p.rectangle((7, 7, 504, 184), outline=(153, 158, 149), width=3)
    p.text((22, 20), title, font=ImageFont.load_default(size=40), fill=(230, 229, 211))
    p.line((20, 82, 491, 82), fill=(149, 151, 137), width=3)
    p.text((22, 98), line, font=ImageFont.load_default(size=30), fill=(216, 211, 189))
    for i in range(48):
        p.rectangle((23 + i * 9, 157, 25 + i * 9 + (i % 3), 176), fill=(190, 190, 175))
    screen(
        x, y, z, w, h, mat("Data-" + title.replace(" ", "-"), [255] * 3, 0.1, 0.73, baseColorTexture=tag)
    )


def curved(points, r=0.022, mt=black):
    pts = np.array(points)
    path = make_interp_spline(np.arange(len(pts)), pts, k=min(2, len(pts) - 1))(
        np.linspace(0, len(pts) - 1, len(pts) * 3)
    )
    route(path, r, mt)


def screen(x, y, z, w, h, mt):
    mesh = tr.Trimesh(
        vertices=[
            [x - w / 2, y - h / 2, z],
            [x + w / 2, y - h / 2, z],
            [x + w / 2, y + h / 2, z],
            [x - w / 2, y + h / 2, z],
        ],
        faces=[[0, 1, 2], [0, 2, 3]],
        process=False,
    )
    add(mesh, mt, np.array([[0, 0], [1, 0], [1, 1], [0, 1]]))


def scope(x, y, z, r=0.19):
    for dz, rr, dd, mt in [
        (0, r, 0.36, shell),
        (0.15, r * 1.08, 0.08, black),
        (0.20, r, 0.04, steel),
        (0.222, r * 0.86, 0.025, blue),
        (0.238, r * 0.56, 0.008, blue),
    ]:
        axial_z(x, y, z + dz, rr, dd, mt, 32)


# Sealed maintenance screens: depth, external umbilical, tactile selector bank and rotating switch.
def console(key, tag, style):
    global name
    name = key
    back(1.55, 1.12)
    panel(0, 0.58, 0.18, 1.36, 0.96, 0.33, foil if style == "rx" else shell)
    panel(-0.09, 0.66, 0.36, 1.04, 0.65, 0.075, dark)
    fasteners(-0.09, 0.66, 0.404, 0.96, 0.57)
    read(-0.09, 0.64, 0.42, 0.88, 0.43)
    stamp(-0.12, 0.20, 0.35, 0.73, 0.10, tag)
    for y in [0.30, 0.49, 0.68, 0.87]:
        axial_z(0.56, y, 0.38, 0.047, 0.08, black)
        axial_z(0.56, y, 0.423, 0.029, 0.02, amber if y == 0.87 else ink)
    tubehandle(-0.66, 0.6, 0.32, 0.63)
    stubs(-0.54, 0.065, 0.14)
    route(
        [[-0.50, 0.10, 0.20], [-0.50, -0.09, 0.20], [-0.65, -0.19, 0.08], [-0.73, -0.19, -0.045]],
        0.032,
        black,
    )
    fixed()
    axial_z(0.42, 0.19, 0.363, 0.088, 0.10, dark)
    block(0.42, 0.19, 0.425, 0.12, 0.028, 0.042, ink)
    moving("selector")


console("patch-console", "PATCH CONTROL", "tx")
console("model-interface", "MODEL INTERFACE", "rx")
console("work-terminal", "SERVICE CONTROL", "tx")
# Seam crawler: guide rails straddle an inspection coupon. The nose roller bears on the coupon during travel.
name = "seam-crawler"
mount(2.62, 0.86)
for z in [-0.28, 0.28]:
    pipe([-1.21, 0.23, z], [1.21, 0.23, z], 0.045, steel)
    for x in [-1.13, 1.13]:
        block(x, 0.18, z, 0.15, 0.25, 0.17, dark)
block(0, 0.14, 0, 2.4, 0.065, 0.28, steel)
axial_x(0, 0.187, 0, 0.03, 2.34, brass)
fixed()
panel(-0.58, 0.42, 0, 0.65, 0.34, 0.50, shell)
for x in [-0.8, -0.4]:
    for z in [-0.28, 0.28]:
        axial_z(x, 0.306, z, 0.09, 0.10, dark)
        axial_z(x, 0.306, z + (0.052 if z > 0 else -0.052), 0.047, 0.02, steel)
block(-0.22, 0.35, 0, 0.22, 0.12, 0.14, brass)
axial_z(-0.15, 0.265, 0, 0.058, 0.10, black)
# Drive housing, transducer head, connector glands and strain-relieved probe lead travel together.
axial_x(-0.64, 0.63, 0, 0.09, 0.37, dark)
for x in [-0.78, -0.72, -0.66, -0.60, -0.54]:
    axial_x(x, 0.63, 0, 0.10, 0.018, steel)
panel(-0.41, 0.605, -0.095, 0.21, 0.19, 0.20, foil, 0.027)
curved(
    [
        [-0.72, 0.58, 0.11],
        [-0.77, 0.67, 0.14],
        [-0.67, 0.75, 0.14],
        [-0.38, 0.69, 0.16],
        [-0.19, 0.47, 0.12],
        [-0.15, 0.31, 0.04],
    ],
    0.023,
    black,
)
for x in [-0.78, -0.42]:
    axial_z(x, 0.306, 0.348, 0.045, 0.02, steel, 6)
    axial_z(x, 0.306, 0.361, 0.020, 0.016, black, 6)
legend(-0.57, 0.45, 0.253, 0.47, 0.16, "UT SURVEY", "CONTACT PROBE")
moving("carriage")
# Cross-connected failover selector with copper contact fingers and visible switch blade.
name = "bus-transfer"
back(1.45, 0.95)
panel(0, 0.48, 0.12, 1.30, 0.82, 0.12, shell)
for x in [-0.43, 0.43]:
    for z in [0.21, 0.28]:
        block(x, 0.71, z, 0.14, 0.21, 0.032, brass)
    axial_z(x, 0.69, 0.19, 0.103, 0.14, white)
    route([[x, 0.70, 0.15], [x, 0.91, 0.11], [x * 1.45, 0.91, 0.08]], 0.025, black)
axial_z(0, 0.30, 0.20, 0.117, 0.13, black)
stamp(0, 0.12, 0.184, 0.65, 0.09, "BUS TRANSFER")
fixed()
pipe([0, 0.30, 0.26], [-0.41, 0.72, 0.26], 0.048, brass)
axial_z(0, 0.30, 0.27, 0.074, 0.10, steel)
block(-0.41, 0.72, 0.26, 0.086, 0.085, 0.10, red)
moving("blade")
# Durable meaning has two independent mechanisms. A read head traverses reference sectors and a separate verifier seals the result.
name = "reference-memory"
mount(1.74, 0.94)
panel(0, 0.49, 0, 1.60, 0.80, 0.61, shell)
for x in np.linspace(-0.57, 0.57, 8):
    panel(x, 0.53, 0.333, 0.097, 0.39, 0.045, green, 0.012)
    block(x, 0.48, 0.361, 0.068, 0.105, 0.015, black)
axial_x(0, 0.38, 0.39, 0.035, 1.40)
axial_x(0, 0.73, 0.39, 0.035, 1.40)
stamp(0.16, 0.20, 0.31, 0.73, 0.085, "REFERENCE / ROM")
fixed()
panel(-0.56, 0.55, 0.41, 0.20, 0.39, 0.11, steel, 0.018)
axial_z(-0.56, 0.55, 0.472, 0.052, 0.018, blue)
moving("head")
name = "integrity-lock"
back(1.10, 0.91)
panel(0, 0.44, 0.13, 0.95, 0.71, 0.20, steel)
read(0, 0.62, 0.239, 0.66, 0.20)
for x in [-0.31, 0.29]:
    panel(x, 0.29, 0.268, 0.14, 0.22, 0.14, dark, 0.018)
fixed()
axial_x(-0.13, 0.29, 0.29, 0.049, 0.48, brass)
block(-0.18, 0.28, 0.36, 0.12, 0.15, 0.07, red)
moving("seal")
# Spring contact blocks engage from behind, leaving the carrier way free.
name = "exchange-rail"
for z in [-0.25, 0.25]:
    block(-1.55, 0.056, z, 7.85, 0.105, 0.10, steel)
    for x in np.arange(-5.25, 2.4, 0.7):
        block(x, 0.038, z, 0.12, 0.075, 0.28, dark)
for x in [-5.2, 0, 1.66]:
    panel(x, 0.24, -0.50, 0.81, 0.37, 0.13, dark)
    for dx in [-0.19, 0, 0.19]:
        axial_z(x + dx, 0.34, -0.405, 0.044, 0.12, brass)
block(-1.55, 0.105, 0.39, 7.82, 0.055, 0.08, dark)
for x in np.arange(-5.36, 2.37, 0.082):
    block(x, 0.15, 0.39, 0.036, 0.05, 0.075, steel)
fixed()
axial_z(0.30, 0.28, -0.41, 0.048, 0.03, amber)
block(0.30, 0.31, -0.38, 0.02, 0.07, 0.018, ink)
moving("dog")
name = "compute-sled"
for z in [-0.25, 0.25]:
    block(0, 0.128, z, 1.19, 0.10, 0.13, dark)
panel(0, 0.46, 0, 1.15, 0.60, 0.70, steel)
panel(0, 0.46, 0.37, 1.14, 0.60, 0.063, shell)
fins(-0.26, 0.79, -0.05, 0.62, 0.094, 0.54, 13)
read(-0.12, 0.48, 0.405, 0.70, 0.24)
for x in [-0.48, 0.46]:
    tubehandle(x, 0.46, 0.41, 0.35)
for x in [-0.19, 0, 0.19]:
    axial_z(x, 0.34, -0.35, 0.057, 0.055, brass)
fasteners(0, 0.46, 0.411, 1.01, 0.47)
legend(-0.18, 0.673, 0.406, 0.48, 0.11, "CREW EXCHANGE", "CAPTIVE CARRIER")
for x in [-0.40, -0.19, 0.02, 0.23, 0.44]:
    block(x, 0.265, 0.408, 0.095, 0.021, 0.012, dark)
fixed()
axial_z(0.31, 0.46, 0.43, 0.08, 0.11, dark)
block(0.31, 0.54, 0.495, 0.054, 0.22, 0.06, brass)
moving("handle")
axial_z(0.28, 0.69, 0.40, 0.043, 0.027, black)
block(0.28, 0.715, 0.424, 0.018, 0.05, 0.02, brass)
moving("activity")
axial_z(0.25, 0.241, 0.393, 0.082, 0.085, steel, 20)
for i in range(8):
    a = i * pi / 4
    axial_z(0.25 + 0.078 * np.cos(a), 0.241 + 0.078 * np.sin(a), 0.394, 0.024, 0.083, dark, 6)
axial_z(0.25, 0.241, 0.442, 0.034, 0.018, brass, 6)
moving("pinion")
name = "cartridge-socket"
for z in [-0.25, 0.25]:
    block(0, 0.052, z, 1.31, 0.105, 0.102, steel)
panel(0, 0.24, -0.50, 0.81, 0.37, 0.13, dark)
for x in [-0.19, 0, 0.19]:
    axial_z(x, 0.34, -0.405, 0.044, 0.12, brass)
fixed()
axial_z(0.30, 0.28, -0.41, 0.048, 0.03, amber)
block(0.30, 0.31, -0.38, 0.02, 0.07, 0.018, ink)
moving("dog")
# The safe state is open circuit. A bridge closes both bus poles only for an admitted action.
name = "effect-contactor"
back(1.75, 1.10)
panel(0, 0.55, 0.15, 1.58, 0.95, 0.18, shell)
read(0.39, 0.86, 0.247, 0.58, 0.19)
for x in [-0.51, -0.20]:
    axial_z(x, 0.34, 0.29, 0.112, 0.15, white)
    axial_z(x, 0.34, 0.392, 0.061, 0.07, brass)
    block(x, 0.25, 0.33, 0.083, 0.32, 0.054, brass)
for x in [-0.66, -0.05]:
    axial_y(x, 0.63, 0.35, 0.026, 0.57, steel)
stamp(0.42, 0.22, 0.244, 0.59, 0.075, "EFFECT BUS")
for x in [-0.51, -0.20]:
    for y in [0.105, 0.15, 0.195]:
        axial_z(x, y, 0.345, 0.052, 0.037, steel, 6)
    curved(
        [[x, 0.12, 0.34], [x, -0.04, 0.30], [x - 0.09, -0.10, 0.20], [x - 0.09, -0.12, 0.04]],
        0.022,
        black,
    )
for x in [-0.63, -0.08]:
    fasteners(x, 0.52, 0.252, 0.063, 0.68)
legend(-0.35, 0.89, 0.245, 0.55, 0.18, "K5  CONTACTOR", "ISOLATION / DC")
fixed()
block(-0.355, 0.65, 0.38, 0.55, 0.075, 0.12, brass)
for x in [-0.51, -0.2]:
    axial_y(x, 0.58, 0.386, 0.044, 0.095, brass)
moving("bridge")
axial_z(0.42, 0.48, 0.30, 0.12, 0.12, dark)
block(0.42, 0.57, 0.38, 0.12, 0.22, 0.055, red)
moving("trip")
name = "event-recorder"
back(1.42, 1.04)
panel(0, 0.54, 0.19, 1.26, 0.87, 0.32, dark)
panel(0, 0.54, 0.36, 1.22, 0.82, 0.06, shell)
axial_z(-0.28, 0.55, 0.42, 0.29, 0.12, black)
read(0.31, 0.60, 0.402, 0.46, 0.26)
legend(0.30, 0.28, 0.397, 0.43, 0.14, "EVENT REC", "WRITE ONCE")
for y in [0.20, 0.25, 0.29, 0.34]:
    block(-0.39, y, 0.401, 0.27, 0.012, 0.014, black)
tubehandle(-0.53, 0.76, 0.399, 0.19)
fasteners(0, 0.54, 0.403, 1.13, 0.72)
fixed()
axial_z(-0.28, 0.55, 0.499, 0.25, 0.055, steel)
for a in np.arange(0, 2 * pi, pi / 4):
    x = -0.28 + 0.174 * np.cos(a)
    y = 0.55 + 0.174 * np.sin(a)
    axial_z(x, y, 0.535, 0.058, 0.014, dark, 24)
    axial_z(x, y, 0.544, 0.040, 0.008, black, 20)
    block(x, y, 0.549, 0.023, 0.007, 0.006, brass)
axial_z(-0.28, 0.55, 0.54, 0.066, 0.035, brass, 8)
moving("index")


def dish(x, y, z, r):
    # Spun parabolic shell with ribbed back, a rim rolled from tube and a tripod supporting the receiver.
    nr = 7
    nt = 40
    v = [[x, y, z]]
    f = []
    for i in range(1, nr + 1):
        rad = r * i / nr
        for j in range(nt):
            a = j * 2 * pi / nt
            v.append([x + rad * np.cos(a), y + rad * np.sin(a), z + 0.34 * rad**2 / r])
    for j in range(nt):
        f.append([0, 1 + j, 1 + (j + 1) % nt])
    for i in range(nr - 1):
        for j in range(nt):
            a = 1 + i * nt + j
            b = 1 + i * nt + (j + 1) % nt
            f.extend([[a, a + nt, b], [b, a + nt, b + nt]])
    m = tr.Trimesh(vertices=v, faces=f, process=False)
    add(m, white)
    backskin = m.copy()
    backskin.invert()
    backskin.apply_translation([0, 0, -0.018])
    add(backskin, quilt)
    for j in range(32):
        a = j * pi / 16
        b = (j + 1) * pi / 16
        pipe(
            [x + r * np.cos(a), y + r * np.sin(a), z + 0.34 * r],
            [x + r * np.cos(b), y + r * np.sin(b), z + 0.34 * r],
            0.014,
            steel,
            8,
        )
    for j in range(8):
        a = j * pi / 4
        pipe(
            [x, y, z - 0.06],
            [x + r * 0.95 * np.cos(a), y + r * 0.95 * np.sin(a), z + 0.28 * r],
            0.018,
            steel,
        )
    for a in [pi / 2, pi * 7 / 6, pi * 11 / 6]:
        pipe(
            [x + r * 0.9 * np.cos(a), y + r * 0.9 * np.sin(a), z + 0.29 * r],
            [x, y, z + 0.77 * r],
            0.012,
            dark,
            8,
        )
    axial_z(x, y, z + 0.77 * r, 0.071, 0.13, brass)
    axial_z(x, y, z - 0.094, 0.14, 0.19, dark)


name = "high-gain-dish"
mount(1.34, 0.93)
axial_y(0, 0.27, 0, 0.34, 0.35, steel)
axial_y(0, 0.49, 0, 0.25, 0.14, dark)
for x in [-0.24, 0.24]:
    pipe([x, 0.49, 0], [x, 1.03, 0], 0.072, white)
axial_x(0, 1.04, 0, 0.113, 0.64, dark)
fixed()
dish(0, 1.04, 0.10, 0.77)
moving("elevation")
name = "relay-orbiter"
panel(0, 0.03, 0, 0.88, 0.84, 0.72, foil)
axial_x(0, 0, 0, 0.07, 3.8, steel)
for x in [-1.22, 1.22]:
    block(x, 0.055, 0, 1.53, 0.046, 0.82, dark)
    m = tr.Trimesh(
        vertices=[
            [x - 0.746, 0.082, -0.40],
            [x + 0.746, 0.082, -0.40],
            [x + 0.746, 0.082, 0.40],
            [x - 0.746, 0.082, 0.40],
        ],
        faces=[[0, 2, 1], [0, 3, 2]],
        process=False,
    )
    add(m, solar, np.array([[0, 0], [1, 0], [1, 1], [0, 1]]))
    for dx in [-0.76, 0.76]:
        block(x + dx, 0.08, 0, 0.023, 0.033, 0.83, brass)
axial_z(0, 0.04, 0.39, 0.15, 0.15, steel)
fixed()
dish(0, 0.04, 0.49, 0.38)
moving("point")
# Optical attitude determination with a baffled viewing tube and an independent rotary filter.
name = "star-tracker"
mount(1.05, 0.76)
axial_y(0, 0.26, 0, 0.24, 0.28, dark)
panel(0, 0.53, 0, 0.68, 0.44, 0.48, foil)
scope(0, 0.58, 0.37, 0.21)
for z in [0.17, 0.25, 0.34]:
    axial_z(0, 0.58, z, 0.239, 0.025, dark)
# The guide field is a simulated acquisition frame on the navigation instrument.
field = Image.new("RGB", (384, 220), (15, 29, 32))
q = ImageDraw.Draw(field)
r = np.random.default_rng(717)
for i in range(150):
    u = r.integers(5, 378)
    v = r.integers(5, 213)
    c = int(r.integers(70, 238))
    q.point((u, v), fill=(c, c, c))
for u, v in [(88, 76), (172, 109), (260, 68)]:
    q.rectangle((u - 10, v - 10, u + 10, v + 10), outline=(112, 180, 142), width=2)
    q.ellipse((u - 2, v - 2, u + 2, v + 2), fill=(236, 239, 222))
panel(-0.36, 0.44, 0.21, 0.30, 0.24, 0.08, dark, 0.015)
screen(
    -0.36,
    0.45,
    0.253,
    0.27,
    0.16,
    mat("Acquisition field", [255] * 3, 0.06, 0.71, baseColorTexture=field),
)
fixed()
axial_z(0, 0.58, 0.609, 0.183, 0.022, blue)
axial_z(0.078, 0.63, 0.627, 0.067, 0.015, black)
axial_z(-0.067, 0.52, 0.627, 0.045, 0.015, steel)
moving("filter")
# Lab equipment and two endpoints stand on the same service bay. The umbilical opens at the socket.
name = "access-coupler"
mount(1.98, 0.78)
for x in [-0.56, 0.64]:
    panel(x, 0.35, 0, 0.45, 0.48, 0.48, foil)
axial_x(0.36, 0.42, 0, 0.17, 0.25, steel)
axial_x(0.205, 0.42, 0, 0.135, 0.08, black)
for z in [-0.18, 0.18]:
    axial_x(-0.12, 0.28, z, 0.022, 0.97, steel)
route([[-0.64, 0.40, 0], [-0.83, 0.49, -0.11], [-0.93, 0.30, -0.23], [-1.03, 0.17, -0.23]], 0.066, black)
route([[0.72, 0.43, 0], [0.90, 0.49, 0.04], [1.01, 0.34, 0.19], [1.06, 0.16, 0.21]], 0.066, black)
# Insulated leads follow the vessel shoulder to the two side-mounted electronics boxes.
for side in [-1, 1]:
    route(
        [
            [side * 1.04, 0.16, 0.20],
            [side * 1.19, 0.09, 0.34],
            [side * 1.32, 0.07, 0.84],
            [side * 1.32, -0.15, 1.12],
            [side * 1.32, -0.46, 1.46],
            [side * 1.32, -0.86, 1.68],
            [side * 1.32, -1.17, 1.80],
        ],
        0.043,
        black,
    )
    for y, z in [[0.07, 0.73], [-0.46, 1.46], [-0.85, 1.67]]:
        block(side * 1.32, y, z, 0.13, 0.066, 0.10, steel)
fixed()
axial_x(0.04, 0.42, 0, 0.141, 0.32, brass)
axial_x(-0.16, 0.42, 0, 0.099, 0.22, black)
for x in [-0.08, -0.03, 0.02, 0.07]:
    axial_x(x, 0.42, 0, 0.153, 0.018, steel)
for yy, zz in [(0.04, 0), (-0.03, 0.045), (-0.03, -0.045)]:
    axial_x(0.201, 0.42 + yy, zz, 0.018, 0.14, brass)
moving("plug")
name = "build-endpoint"
back(1.38, 0.95)
panel(0, 0.48, 0.15, 1.25, 0.81, 0.25, steel)
panel(-0.13, 0.54, 0.30, 0.86, 0.54, 0.08, dark)
read(-0.13, 0.54, 0.35, 0.74, 0.41)
fins(0.43, 0.49, 0.30, 0.24, 0.58, 0.16, 6)
stamp(-0.12, 0.18, 0.28, 0.64, 0.075, "BUILD / CLIENT")
fixed()
axial_z(-0.49, 0.83, 0.28, 0.039, 0.026, black)
block(-0.49, 0.85, 0.31, 0.023, 0.059, 0.022, brass)
moving("key")
name = "sample-carousel"
mount(1.6, 1.13)
axial_y(0, 0.20, 0, 0.53, 0.18, dark)
axial_y(0, 0.30, 0, 0.18, 0.19, steel)
panel(0.59, 0.65, -0.24, 0.20, 0.91, 0.28, shell)
block(0.50, 1.08, 0.02, 0.38, 0.11, 0.66, steel)
axial_y(0.40, 0.97, 0.06, 0.075, 0.15, black)
axial_y(0.40, 0.897, 0.06, 0.043, 0.044, blue)
# Index scale, optic focus barrel and shielded photodiode lead.
panel(0.59, 0.79, -0.075, 0.19, 0.28, 0.045, dark, 0.018)
legend(0.59, 0.79, -0.044, 0.164, 0.074, "OPTIC", "READ")
for j in range(6):
    axial_y(0.40, 0.914 + j * 0.022, 0.06, 0.088, 0.011, steel)
for x in [0.39, 0.60]:
    axial_z(x, 1.071, 0.362, 0.028, 0.019, dark, 6)
curved(
    [
        [0.40, 1.11, 0.07],
        [0.46, 1.17, -0.02],
        [0.59, 1.15, -0.18],
        [0.68, 0.93, -0.24],
        [0.69, 0.35, -0.24],
        [0.75, 0.14, -0.35],
    ],
    0.026,
    black,
)
for i in range(24):
    a = i * pi / 12
    axial_y(0.53 * np.cos(a), 0.284, 0.53 * np.sin(a), 0.013, 0.026, brass if i % 4 == 0 else dark, 8)
fixed()
axial_y(0, 0.38, 0, 0.53, 0.11, steel, 48)
axial_y(0, 0.46, 0, 0.16, 0.05, brass)
for i in range(6):
    a = i * pi / 3
    x = 0.40 * np.cos(a)
    z = 0.40 * np.sin(a)
    axial_y(x, 0.47, z, 0.121, 0.14, black)
    axial_y(x, 0.61, z, 0.083, 0.23, blue)
    axial_y(x, 0.74, z, 0.091, 0.066, steel)
    axial_y(x, 0.79, z, 0.056, 0.048, brass, 8)
    for y in [0.49, 0.516, 0.698, 0.718]:
        axial_y(x, y, z, 0.089, 0.013, steel)
    block(x, 0.599, z + 0.082, 0.099, 0.09, 0.01, ink)
    block(x, 0.599, z + 0.089, 0.06, 0.012, 0.006, black)
    axial_y(x, 0.819, z, 0.033, 0.012, dark, 6)
moving("magazine")
name = "inference-card"
back(1.36, 0.90)
panel(0, 0.44, 0.15, 1.23, 0.73, 0.19, dark)
panel(0, 0.45, 0.25, 1.12, 0.61, 0.035, green)
for i in range(5):
    block(-0.39 + i * 0.13, 0.56, 0.291, 0.096, 0.15, 0.06, black)
fins(-0.12, 0.36, 0.307, 0.56, 0.21, 0.09, 10)
axial_z(0.36, 0.47, 0.31, 0.13, 0.095, steel)
axial_z(0.36, 0.47, 0.363, 0.089, 0.04, blue)
for x in [-0.52, 0.53]:
    route([[x, 0.15, 0.29], [x, 0.32, 0.31], [x, 0.62, 0.31], [x * 0.82, 0.73, 0.27]], 0.032, brass)
stamp(-0.18, 0.19, 0.28, 0.54, 0.065, "INFERENCE")
fixed()
block(0.15, 0.47, 0.396, 0.15, 0.235, 0.028, steel)
moving("shutter")
name = "captive-shuttle"
mount(2.84, 0.78)
for z in [-0.22, 0.22]:
    axial_x(0, 0.25, z, 0.036, 2.65, steel)
for x in [-1.30, 1.30]:
    panel(x, 0.27, 0, 0.15, 0.36, 0.64, dark, 0.028)
    axial_y(x, 0.48, 0, 0.052, 0.052, amber)
axial_x(0, 0.17, 0, 0.042, 2.54, brass)
# At full travel the capsule face is at x=1.10. The spring contact and inspection collar meet it there.
block(1.31, 0.40, 0, 0.15, 0.25, 0.29, dark)
axial_x(1.255, 0.52, 0, 0.163, 0.15, steel)
axial_x(1.153, 0.52, 0, 0.119, 0.065, dark)
axial_x(1.11, 0.52, 0, 0.066, 0.020, brass)
curved([[1.35, 0.52, 0], [1.42, 0.49, -0.10], [1.39, 0.29, -0.22], [1.32, 0.14, -0.31]], 0.019, dark)
fixed()
block(-0.88, 0.31, 0, 0.56, 0.105, 0.54, steel)
axial_x(-0.88, 0.52, 0, 0.138, 0.44, foil)
for x in [-1.07, -0.70]:
    axial_x(x, 0.52, 0, 0.153, 0.055, steel)
    block(x, 0.41, 0, 0.065, 0.18, 0.26, black)
moving("shoe")
# Alarm is a shuttered amber lamp. Its guard stays fixed while the reflective vane rotates inside it.
name = "fault-lamp"
mount(0.74, 0.65)
axial_y(0, 0.23, 0, 0.25, 0.27, shell)
axial_y(0, 0.37, 0, 0.245, 0.07, dark)
for a in np.arange(0, 2 * pi, pi / 3):
    x = 0.21 * np.cos(a)
    z = 0.21 * np.sin(a)
    pipe([x, 0.38, z], [x, 0.82, z], 0.015, steel)
axial_y(0, 0.84, 0, 0.215, 0.043, steel)
axial_y(0, 0.59, 0, 0.10, 0.33, amber)
fixed()
panel(0, 0.61, -0.11, 0.25, 0.34, 0.034, steel, 0.04)
axial_y(0, 0.405, 0, 0.16, 0.05, brass)
moving("reflector")
name = "flight-controller"
back(1.72, 1.28)
panel(0, 0.66, 0.26, 1.62, 1.18, 0.45, dark)
for i in range(3):
    y = 0.33 + i * 0.33
    panel(0, y, 0.51, 1.47, 0.30, 0.12, shell, 0.025)
    tubehandle(-0.63, y, 0.58, 0.16)
    for j in range(9):
        block(-0.48 + j * 0.065, y, 0.579, 0.025, 0.15, 0.02, black)
    stubs(0.10, y, 0.58)
read(0.03, 1.15, 0.493, 0.66, 0.14)
fixed()
axial_z(0.58, 0.66, 0.61, 0.065, 0.07, dark)
block(0.58, 0.74, 0.657, 0.07, 0.19, 0.05, red)
moving("cutout")
name = "unregistered-tap"
back(0.92, 0.72)
axial_z(0, 0.37, 0.14, 0.24, 0.22, steel)
axial_z(0, 0.37, 0.28, 0.162, 0.12, black)
for a in np.arange(0, 2 * pi, pi / 3):
    axial_z(0.20 * np.cos(a), 0.37 + 0.20 * np.sin(a), 0.267, 0.028, 0.028, dark, 6)
block(0.24, 0.22, 0.27, 0.34, 0.075, 0.37, dark)
fixed()
panel(0.05, 0.37, 0.51, 0.36, 0.29, 0.23, foil)
axial_z(0.05, 0.37, 0.364, 0.091, 0.12, brass)
route([[0.05, 0.46, 0.57], [0.05, 0.60, 0.61], [0.21, 0.66, 0.54], [0.33, 0.62, 0.41]], 0.024, black)
moving("shoe")
# Individually addressable destination devices.
name = "coolant-valve"
mount(1.38, 0.68)
axial_x(0, 0.36, 0, 0.113, 1.4, steel)
for x in [-0.52, 0.52]:
    axial_x(x, 0.36, 0, 0.177, 0.085, brass, 8)
axial_y(0, 0.47, 0, 0.194, 0.26, dark)
axial_y(0, 0.67, 0, 0.088, 0.16, steel)
fixed()
axial_y(0, 0.78, 0, 0.06, 0.16, brass)
block(0.09, 0.88, 0, 0.33, 0.052, 0.08, red)
moving("stem")
name = "radiator-bank"
back(1.36, 0.95)
panel(0, 0.51, 0.15, 1.15, 0.73, 0.19, dark)
fins(0, 0.51, 0.27, 1.08, 0.64, 0.12, 19)
fixed()
for i in range(4):
    y = 0.26 + i * 0.167
    block(0, y, 0.36, 1.07, 0.145, 0.027, steel)
    axial_x(0, y + 0.06, 0.35, 0.019, 1.15, brass)
    moving("vane-" + str(i + 1))
name = "survey-optics"
mount(0.95, 0.71)
axial_y(0, 0.35, 0, 0.19, 0.42, steel)
axial_y(0, 0.55, 0, 0.22, 0.09, dark)
fixed()
panel(0, 0.72, 0, 0.47, 0.34, 0.54, foil)
scope(0, 0.73, 0.31, 0.155)
moving("azimuth")
name = "array-regulator"
back(1.14, 0.84)
panel(0, 0.44, 0.15, 1.01, 0.69, 0.19, shell)
fins(-0.17, 0.47, 0.28, 0.54, 0.46, 0.12, 8)
for x in [-0.35, -0.12, 0.12]:
    axial_z(x, 0.16, 0.25, 0.052, 0.105, brass, 8)
axial_z(0.31, 0.46, 0.29, 0.137, 0.12, dark)
fixed()
axial_z(0.31, 0.46, 0.36, 0.108, 0.038, steel)
block(0.31, 0.52, 0.386, 0.033, 0.14, 0.018, red)
moving("flag")
name = "momentum-wheel"
mount(1.17, 0.79)
for z in [-0.12, 0.12]:
    panel(0, 0.38, z, 0.69, 0.63, 0.09, shell)
axial_z(0, 0.53, 0, 0.13, 0.57, steel)
fixed()
axial_z(0, 0.53, 0.22, 0.40, 0.12, dark)
axial_z(0, 0.53, 0.30, 0.32, 0.07, steel)
for i in range(6):
    a = i * pi / 3
    axial_z(0.23 * np.cos(a), 0.53 + 0.23 * np.sin(a), 0.34, 0.063, 0.016, black, 16)
axial_z(0, 0.53, 0.35, 0.079, 0.03, brass, 8)
moving("wheel")
name = "laser-terminal"
mount(0.96, 0.83)
axial_y(0, 0.31, 0, 0.26, 0.35, steel)
axial_y(0, 0.52, 0, 0.21, 0.12, dark)
fixed()
panel(0, 0.76, 0, 0.55, 0.44, 0.41, quilt)
for x in [-0.14, 0.14]:
    scope(x, 0.76, 0.23, 0.115)
moving("point")
# Archive monitors. Baked pixels belong only to the picture tube; a separate live face carries time-line state.
earth = ImageOps.fit(Image.open(io.BytesIO(earth_bytes)).convert("RGB"), (768, 432))
world = Image.new("RGB", (768, 432), (24, 42, 48))
draw = ImageDraw.Draw(world)


def xy(lon, lat):
    return ((lon + 180) * 767 / 360, (90 - lat) * 431 / 180)


for f in json.loads(land_bytes)["features"]:
    g = f["geometry"]
    polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    for rings in polys:
        for i, r in enumerate(rings):
            draw.polygon([xy(*p[:2]) for p in r], fill=(108, 137, 127) if i == 0 else (24, 42, 48))
for lon in range(-180, 181, 30):
    draw.line((xy(lon, -90), xy(lon, 90)), fill=(63, 85, 81))
for lat in range(-60, 61, 30):
    draw.line((xy(-180, lat), xy(180, lat)), fill=(63, 85, 81))
for lon, lat in [(-116.9, 35.4), (-4.25, 40.43), (148.98, -35.40)]:
    x, y = xy(lon, lat)
    draw.ellipse((x - 8, y - 8, x + 8, y + 8), outline=(249, 192, 99), width=2)
    draw.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(255, 218, 143))
for key, label, meaning, tag, img in [
    (
        "earth-receiver",
        "Earth downlink monitor",
        "A relay receiver decodes a stored Earth-orbit frame. The archived image is displayed on the communications bulkhead when the packet is received.",
        "EARTH / ARCHIVE",
        earth,
    ),
    (
        "ground-contact",
        "Ground-contact console",
        "A tracked map locates the terrestrial downlink stations. The console hands the relay contact to its named destination.",
        "GROUND CONTACT",
        world,
    ),
]:
    name = key
    back(1.81, 1.32)
    panel(0, 0.68, 0.19, 1.63, 1.17, 0.34, steel)
    panel(0, 0.78, 0.38, 1.46, 0.79, 0.065, black)
    screen(0, 0.78, 0.418, 1.34, 0.70, mat("LCD-" + key, [255] * 3, 0.02, 0.72, baseColorTexture=img))
    read(-0.09, 0.23, 0.369, 1.0, 0.125)
    fasteners(0, 0.78, 0.419, 1.4, 0.74)
    tubehandle(-0.79, 0.63, 0.29, 0.64)
    tubehandle(0.79, 0.63, 0.29, 0.64)
    fixed()
    axial_z(0.61, 0.24, 0.39, 0.082, 0.065, black)
    block(0.61, 0.276, 0.438, 0.025, 0.075, 0.024, ink)
    moving("dial")
for bay in ["cold-loop", "cable-trunk", "avionics-tray"]:
    if bay == "cold-loop":
        for z in [-0.80, -0.61]:
            axial_x(0, 0.14, z, 0.064, 5.96, steel)
            for x in [-2.30, -0.82, 0.65, 2.13]:
                axial_x(x, 0.14, z, 0.087, 0.13, brass, 8)
                block(x, 0.056, z, 0.18, 0.09, 0.25, dark)
        for x in [-1.70, 1.13]:
            panel(x, 0.23, -0.71, 0.39, 0.29, 0.43, foil)
            axial_y(x, 0.41, -0.71, 0.07, 0.12, steel)
            block(x + 0.04, 0.48, -0.71, 0.22, 0.033, 0.045, red)
    elif bay == "cable-trunk":
        for j in range(4):
            axial_x(0, 0.115, -0.97 + j * 0.075, 0.035, 5.98, black if j % 2 else steel)
        for x in np.arange(-2.73, 2.9, 0.61):
            block(x, 0.15, -0.86, 0.052, 0.077, 0.38, steel)
            axial_y(x, 0.198, -1.04, 0.025, 0.018, black, 6)
        for x in [-1.86, 0.87]:
            panel(x, 0.23, -0.86, 0.57, 0.28, 0.45, steel)
            fins(x, 0.40, -0.86, 0.45, 0.085, 0.34, 8)
    else:
        for x in [-1.82, 1.18]:
            panel(x, 0.27, -0.70, 1.05, 0.46, 0.69, foil)
            fins(x, 0.51, -0.7, 0.65, 0.13, 0.49, 13)
            for dx in [-0.40, -0.23, 0.32]:
                axial_z(x + dx, 0.26, -0.332, 0.055, 0.074, steel, 8)
            curved(
                [
                    [x + 0.32, 0.26, -0.32],
                    [x + 0.45, 0.27, -0.24],
                    [x + 0.56, 0.19, -0.23],
                    [x + 0.64, 0.09, -0.45],
                    [x + 0.60, 0.07, -0.71],
                ],
                0.028,
                black,
            )
        axial_x(0, 0.068, -0.75, 0.035, 5.95, steel)
    flush(bay)

model = scene.export(file_type="glb", include_normals=True)
digest = hashlib.sha256(model).hexdigest()
if args.check:
    data = Path(__file__).resolve().parents[2]
    expected = json.loads((data / "layer.json").read_text())["solid"]["imports"]["assets"][
        "orbital-instruments"
    ]["sha256"]
    if expected != digest or (data / "models" / f"{expected}.glb").read_bytes() != model:
        raise SystemExit(f"Model differs from registered asset {expected}; generated {digest}")
else:
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / f"{digest}.glb").write_bytes(model)
print(f"orbital-instruments {digest} ({len(model):,} bytes)")
