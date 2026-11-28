# The AI films design's look-development sets, built in Blender from code and rendered as one still per job.
#
# Two physical sets stand in for the films' worlds, so every strategy of the film language (data/language.json) is shown with real lenses,
# apertures, light and haze rather than described:
#   compute-hall  a data hall: 8 rows of 20 racks (each server front drawn from seeded pixels: vents, drive bays, handles, status LEDs), raised
#                 floor, yellow fibre trays and ladder racks, linear fixtures in every aisle, a lit doorway at the far end, and the hero object: a
#                 GPU server with its lid off (8 GPUs, fins, fans) on a steel cart, with a laptop beside it.
#   seminar-room  a 1956 seminar room: oak floor and table, eight chairs, papers, books, cups, a chalkboard, three tall windows; in summer the
#                 sun cuts through the haze, in winter the room is cold, empty and snow lies outside.
# Every random choice is seeded, so a job renders the same frame every time.
#
# Usage (Blender 4.5 LTS; scripts/stills.mjs writes the job and runs this):
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P designs/ai-evolution-films/scripts/sets.py -- <job.json>
# A job builds one set in one variant once and shoots every camera given:
#   {"set", "variant": {...}, "render": {"samples", "volumeStep"},
#    "shots": [{"camera": {"at": [x,y,z], "look": [x,y,z], "lens": mm, "fstop": n (absent: all sharp), "focus": [x,y,z]}, "width", "height", "out": "<abs>.png"}]}
# compute-hall variant: {"overhead": 0..1 (aisle fixtures), "rows": n (fixture rows lit from the near end, absent: all), "haze": density,
#                        "door": strength, "leds": strength, "laptop": bool, "exposure": stops}
# seminar-room variant: {"season": "summer" | "winter", "haze": density, "exposure": stops}
# Coordinates: metres, z up. The hall's cold aisles run along y at x = -8.4, -2.8, 2.8, 8.4; the hero aisle is x = 2.8, racks from y = -6 to 6,
# the cart at (2.8, -2.6). The room spans x -5..5, y -3.5..3.5; the windows are in the wall at y = 3.5, the chalkboard on the wall at x = 5.

import bpy, bmesh, json, math, random, sys
import numpy as np
from mathutils import Matrix, Vector

JOB = json.load(open(sys.argv[sys.argv.index('--') + 1]))
V = JOB.get('variant', {})


# ---------------------------------------------------------------- helpers

def reset():
    bpy.ops.wm.read_homefile(use_empty=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.lights, bpy.data.cameras):
        for x in list(block):
            block.remove(x)


def nodes_of(m):
    m.use_nodes = True
    t = m.node_tree
    for n in list(t.nodes):
        t.nodes.remove(n)
    out = t.nodes.new('ShaderNodeOutputMaterial')
    return t, out


def material(name, color=(0.5, 0.5, 0.5), rough=0.5, metal=0.0, emit=None, strength=0.0, coat=0.0, bump=0.0, bump_scale=60.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    t, out = nodes_of(m)
    p = t.nodes.new('ShaderNodeBsdfPrincipled')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    p.inputs['Alpha'].default_value = alpha
    if emit:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = strength
    if bump:
        tc = t.nodes.new('ShaderNodeTexCoord')
        nz = t.nodes.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = bump_scale
        nz.inputs['Detail'].default_value = 8
        t.links.new(tc.outputs['Object'], nz.inputs['Vector'])
        b = t.nodes.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = bump
        t.links.new(nz.outputs['Fac'], b.inputs['Height'])
        t.links.new(b.outputs['Normal'], p.inputs['Normal'])
        # roughness varies with the same noise: nothing real is evenly rough
        mr = t.nodes.new('ShaderNodeMapRange')
        mr.inputs['To Min'].default_value = max(0.0, rough - 0.12)
        mr.inputs['To Max'].default_value = min(1.0, rough + 0.12)
        t.links.new(nz.outputs['Fac'], mr.inputs['Value'])
        t.links.new(mr.outputs['Result'], p.inputs['Roughness'])
    t.links.new(p.outputs['BSDF'], out.inputs['Surface'])
    return m


def image_material(name, base, emission=None, strength=1.0, rough=0.4, metal=0.3, height=None, interp='Linear'):
    m = bpy.data.materials.new(name)
    t, out = nodes_of(m)
    p = t.nodes.new('ShaderNodeBsdfPrincipled')
    tc = t.nodes.new('ShaderNodeTexCoord')
    ib = t.nodes.new('ShaderNodeTexImage'); ib.image = base; ib.interpolation = interp
    t.links.new(tc.outputs['UV'], ib.inputs['Vector'])
    t.links.new(ib.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emission is not None:
        ie = t.nodes.new('ShaderNodeTexImage'); ie.image = emission; ie.interpolation = interp
        t.links.new(tc.outputs['UV'], ie.inputs['Vector'])
        t.links.new(ie.outputs['Color'], p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value = strength
    if height is not None:
        ih = t.nodes.new('ShaderNodeTexImage'); ih.image = height; ih.interpolation = interp
        ih.image.colorspace_settings.name = 'Non-Color'
        t.links.new(tc.outputs['UV'], ih.inputs['Vector'])
        b = t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 0.6; b.inputs['Distance'].default_value = 0.002
        t.links.new(ih.outputs['Color'], b.inputs['Height'])
        t.links.new(b.outputs['Normal'], p.inputs['Normal'])
    t.links.new(p.outputs['BSDF'], out.inputs['Surface'])
    return m


def link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj


def box(name, size, loc, mat, bevel=0.004, rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    bm.to_mesh(me); bm.free()
    me.materials.append(mat)
    o = link(bpy.data.objects.new(name, me))
    o.location = loc; o.rotation_euler = rot
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    return o


def cyl(name, r, h, loc, mat, rot=(0, 0, 0), verts=24):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r, depth=h)
    bm.to_mesh(me); bm.free()
    me.materials.append(mat)
    for f in me.polygons:
        f.use_smooth = True
    o = link(bpy.data.objects.new(name, me))
    o.location = loc; o.rotation_euler = rot
    return o


def plane(name, w, h, loc, mat, rot=(0, 0, 0)):
    """A rectangle w by h in its local XY, UV-mapped 0..1."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = c
    me.materials.append(mat)
    o = link(bpy.data.objects.new(name, me))
    o.location = loc; o.rotation_euler = rot
    return o


def dup(src, loc, rot=None, name=None):
    o = src.copy()
    o.name = name or src.name
    o.location = loc
    if rot is not None:
        o.rotation_euler = rot
    bpy.context.scene.collection.objects.link(o)
    return o


def join(objs, name):
    """One object of many (shared later by linked duplicates), modifiers applied."""
    ctx = bpy.context
    for o in objs:
        ctx.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    ctx.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = ctx.view_layer.objects.active
    o.name = name
    # the parts keep the places they were built at about the world origin, so a duplicate placed at (x, y, 0) stands on the floor
    o.data.transform(o.matrix_basis.copy()); o.matrix_basis = Matrix.Identity(4)
    return o


def to_image(name, rgba):
    h, w = rgba.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=True, float_buffer=False)
    img.pixels.foreach_set(np.ascontiguousarray(rgba[::-1], dtype=np.float32).ravel())
    img.pack()
    return img


def world(color, strength, haze=0.0, haze_color=(1, 1, 1), anisotropy=0.6):
    w = bpy.data.worlds.new('world'); bpy.context.scene.world = w
    w.use_nodes = True
    t = w.node_tree
    for n in list(t.nodes):
        t.nodes.remove(n)
    out = t.nodes.new('ShaderNodeOutputWorld')
    bg = t.nodes.new('ShaderNodeBackground')
    bg.inputs['Color'].default_value = (*color, 1); bg.inputs['Strength'].default_value = strength
    t.links.new(bg.outputs['Background'], out.inputs['Surface'])
    return w


def haze_box(size, loc, density, color=(1, 1, 1), anisotropy=0.55):
    """Atmosphere inside the set: a volume that scatters light, so beams and depth show."""
    if density <= 0:
        return
    m = bpy.data.materials.new('haze')
    t, out = nodes_of(m)
    v = t.nodes.new('ShaderNodeVolumePrincipled')
    v.inputs['Density'].default_value = density
    v.inputs['Color'].default_value = (*color, 1)
    v.inputs['Anisotropy'].default_value = anisotropy
    t.links.new(v.outputs['Volume'], out.inputs['Volume'])
    o = box('haze', size, loc, m, bevel=0)
    o.visible_shadow = False


def area(name, size, loc, energy, color=(1, 1, 1), rot=(0, 0, 0), shape='RECTANGLE', size_y=None, spread=None):
    l = bpy.data.lights.new(name, 'AREA')
    l.energy = energy; l.color = color; l.shape = shape; l.size = size
    if size_y is not None:
        l.size_y = size_y
    if spread is not None:
        l.spread = spread
    o = link(bpy.data.objects.new(name, l))
    o.location = loc; o.rotation_euler = rot
    return o


# ---------------------------------------------------------------- the compute hall

RACK_W, RACK_D, RACK_H = 0.6, 1.1, 2.2
AISLES = [-8.4, -2.8, 2.8, 8.4]
RACKS_Y = [-5.7 + 0.6 * j for j in range(20)]


def server_front(seed, amber=False, W=384, H=1408):
    """A rack's front, 0.6 by 2.2 m, as pixels: units of servers, storage and switches, each with its vents, bays, handles and status LEDs."""
    rng = np.random.default_rng(seed)
    base = np.zeros((H, W, 4), np.float32); base[..., 3] = 1
    emit = np.zeros((H, W, 4), np.float32); emit[..., 3] = 1
    hgt = np.zeros((H, W, 4), np.float32); hgt[..., 3] = 1
    px = H / RACK_H  # pixels per metre
    U = 0.04445 * px
    yy, xx = np.mgrid[0:H, 0:W]
    frame = 0.035 * px
    base[...] = (0.012, 0.012, 0.013, 1)
    u0 = int(round(0.05 * px))
    u = 0
    total = int((H - 2 * u0) // U)
    while u < total:
        kind = rng.choice(['switch', 'compute', 'storage', 'blank', 'compute', 'storage', 'gpu'], p=[.08, .3, .2, .1, .12, .1, .1]) if u > 0 else 'switch'
        n = {'switch': 1, 'compute': 1, 'storage': 2, 'blank': int(rng.integers(1, 3)), 'gpu': 4}[kind]
        if u + n > total:
            n = total - u; kind = 'blank'
        top = int(H - u0 - (u + n) * U); bot = int(H - u0 - u * U)
        x0, x1 = int(frame), int(W - frame)
        r = (slice(top + 1, bot - 1), slice(x0, x1))
        shade = {'switch': .03, 'compute': .05, 'storage': .045, 'blank': .02, 'gpu': .06}[kind] * (0.85 + 0.3 * rng.random())
        base[r] = (shade, shade, shade * 1.05, 1)
        hgt[r] = (0.6, 0.6, 0.6, 1)
        live = not amber and rng.random() < 0.92
        if kind in ('compute', 'gpu', 'storage'):
            # honeycomb vents across the middle
            vx0, vx1 = x0 + int(0.07 * px), x1 - int(0.12 * px)
            pitch = 0.006 * px
            gx = (xx[top:bot, vx0:vx1] % pitch) - pitch / 2
            gy = ((yy[top:bot, vx0:vx1] + (np.floor(xx[top:bot, vx0:vx1] / pitch) % 2) * pitch / 2) % pitch) - pitch / 2
            hole = (gx ** 2 + gy ** 2) < (pitch * 0.36) ** 2
            sub = base[top:bot, vx0:vx1]; sub[hole] = (0.004, 0.004, 0.004, 1)
            hgt[top:bot, vx0:vx1][hole] = (0, 0, 0, 1)
        if kind == 'storage':
            bays = 12
            bw = (x1 - x0 - 0.04 * px) / bays
            for b in range(bays):
                bx = int(x0 + 0.02 * px + b * bw)
                base[top + 3:bot - 3, bx:bx + 1] = (0.002, 0.002, 0.002, 1)
                if live and rng.random() < 0.8:
                    ly = top + 6; lx = bx + int(bw * 0.5)
                    col = (0.1, 1.0, 0.35) if rng.random() < 0.85 else (0.2, 0.55, 1.0)
                    emit[ly - 1:ly + 2, lx - 2:lx + 2] = (*col, 1)
        if kind == 'switch':
            ports = 24
            pw = (x1 - x0 - 0.12 * px) / ports
            for p_ in range(ports):
                for row in (0, 1):
                    pxl = int(x0 + 0.1 * px + p_ * pw); pyl = int(top + 3 + row * (bot - top - 6) / 2)
                    base[pyl:pyl + 5, pxl:pxl + int(pw * 0.7)] = (0.001, 0.001, 0.001, 1)
                    if live and rng.random() < 0.7:
                        emit[pyl:pyl + 2, pxl:pxl + 2] = (0.15, 1.0, 0.3, 1)
        # handles: brushed metal ears with a highlight
        for hx in (x0 + 2, x1 - int(0.025 * px)):
            base[top + 3:bot - 3, hx:hx + int(0.018 * px)] = (0.35, 0.36, 0.38, 1)
            hgt[top + 3:bot - 3, hx:hx + int(0.018 * px)] = (1, 1, 1, 1)
        # power and status LEDs on the right ear
        if kind != 'blank':
            lx = x1 - int(0.05 * px); ly = top + int((bot - top) * 0.5)
            if amber:
                col = (1.0, 0.28, 0.02) if rng.random() < 0.7 else (1.0, 0.04, 0.02)
            elif live:
                col = (0.1, 1.0, 0.35) if rng.random() < 0.78 else ((0.2, 0.55, 1.0) if rng.random() < 0.7 else (1.0, 0.55, 0.05))
            else:
                col = (0.0, 0.0, 0.0)
            emit[ly - 2:ly + 3, lx - 2:lx + 3] = (*col, 1)
            emit[ly - 2 + 8:ly + 3 + 8, lx - 2:lx + 3] = (*[c * 0.7 for c in col], 1)
            # a white asset label
            base[top + 4:top + 9, x0 + int(0.06 * px):x0 + int(0.14 * px)] = (0.6, 0.6, 0.58, 1)
        base[bot - 1:bot, x0:x1] = (0.001, 0.001, 0.001, 1)
        u += n
    # the frame's mounting rails
    base[:, :int(frame)] = (0.02, 0.02, 0.022, 1); base[:, -int(frame):] = (0.02, 0.02, 0.022, 1)
    return base, emit, hgt


def compute_hall():
    sc = bpy.context.scene
    overhead = V.get('overhead', 0.6); rows_lit = V.get('rows', 99); leds = V.get('leds', 6.0)
    paint = material('powder-coat', (0.018, 0.018, 0.02), 0.45, 0.2, bump=0.15, bump_scale=300)
    steel = material('galvanised', (0.55, 0.56, 0.58), 0.35, 1.0, bump=0.1, bump_scale=80)
    yellow = material('fibre-tray', (0.85, 0.55, 0.02), 0.45, 0.0, coat=0.3)
    concrete = material('concrete', (0.32, 0.32, 0.31), 0.85, 0, bump=0.3, bump_scale=12)
    ceiling = material('ceiling', (0.06, 0.065, 0.07), 0.8)
    lamp = material('fixture', (1, 1, 1), 0.3, 0, emit=(0.86, 0.92, 1.0), strength=overhead * 14)
    lamp_off = material('fixture-off', (0.7, 0.72, 0.75), 0.4, 0.2)

    # the raised floor: 600 mm tiles, satin, with perforated tiles in the cold aisles
    fw, fh = 2048, 2048
    tile = np.zeros((fh, fw, 4), np.float32); tile[..., 3] = 1
    yy, xx = np.mgrid[0:fh, 0:fw]
    tile[...] = (0.16, 0.165, 0.17, 1)
    grain = np.random.default_rng(7).normal(0, 0.012, (fh, fw)).astype(np.float32)
    tile[..., 0] += grain; tile[..., 1] += grain; tile[..., 2] += grain
    seam = ((xx % 256) < 3) | ((yy % 256) < 3)
    tile[seam] = (0.05, 0.05, 0.05, 1)
    floor_img = to_image('floor', tile)
    floor = image_material('raised-floor', floor_img, rough=0.28, metal=0.0)
    f = plane('floor', 25, 20, (0, 0, 0), floor)
    me = f.data
    for i, c in enumerate([(0, 0), (25 / 4.8, 0), (25 / 4.8, 20 / 4.8), (0, 20 / 4.8)]):
        me.uv_layers[0].data[i].uv = c
    perf_img = np.zeros((512, 512, 4), np.float32); perf_img[..., 3] = 1; perf_img[...] = (0.3, 0.3, 0.31, 1)
    py_, px_ = np.mgrid[0:512, 0:512]
    holes = (((px_ % 16) - 8) ** 2 + ((py_ % 16) - 8) ** 2) < 20
    perf_img[holes] = (0.02, 0.02, 0.02, 1)
    perf_img[(px_ < 4) | (py_ < 4)] = (0.05, 0.05, 0.05, 1)
    perf = image_material('perforated', to_image('perf', perf_img), rough=0.35, metal=0.3)
    perf_tile = plane('perf', 0.6, 0.6, (0, 0, 0.001), perf)
    for ax in AISLES:
        for j in range(-9, 10, 2):
            dup(perf_tile, (ax + (0.3 if j % 4 == 1 else -0.3), j * 0.6 + 0.3, 0.001))
    bpy.data.objects.remove(perf_tile)

    # the walls, ceiling and the lit doorway at the far end
    box('wall-n', (25, 0.3, 4.4), (0, 10.15, 2.2), concrete, 0)
    box('wall-s', (25, 0.3, 4.4), (0, -10.15, 2.2), concrete, 0)
    box('wall-e', (0.3, 20, 4.4), (12.65, 0, 2.2), concrete, 0)
    box('wall-w', (0.3, 20, 4.4), (-12.65, 0, 2.2), concrete, 0)
    box('ceiling', (25, 20, 0.2), (0, 0, 4.5), ceiling, 0)
    door = material('doorway', (1, 1, 1), 0.5, emit=(1.0, 0.93, 0.82), strength=V.get('door', 2.5))
    plane('door', 1.6, 2.4, (2.8, 9.99, 1.2), door, rot=(math.pi / 2, 0, math.pi))
    for bx in range(-12, 13, 4):
        box('beam', (0.25, 20, 0.35), (bx, 0, 4.25), ceiling, 0.01)

    # one rack: body, front (its pixels per variant), top label; joined, then linked duplicates down every row
    body = box('rack-body', (RACK_W - 0.004, RACK_D, RACK_H), (0, 0, RACK_H / 2), paint, 0.006)
    door_frame = box('rack-door', (RACK_W, 0.02, RACK_H), (0, RACK_D / 2 + 0.01, RACK_H / 2), paint, 0.004)
    proto = join([body, door_frame], 'rack-proto')
    fronts = []
    for k in range(6):
        b, e, h = server_front(100 + k)
        fronts.append(image_material(f'front-{k}', to_image(f'fb{k}', b), to_image(f'fe{k}', e), leds, rough=0.32, metal=0.55, height=to_image(f'fh{k}', h)))
    b, e, h = server_front(999, amber=True)
    amber_front = image_material('front-amber', to_image('fba', b), to_image('fea', e), leds * 1.4, rough=0.32, metal=0.55, height=to_image('fha', h))
    face = plane('rack-face', RACK_W - 0.012, RACK_H - 0.02, (0, RACK_D / 2 + 0.021, RACK_H / 2), fronts[0], rot=(math.pi / 2, 0, 0))
    rng = random.Random(11)
    for p, ax in enumerate(AISLES):
        for side in (-1, 1):
            cx = ax + side * (0.9 + RACK_D / 2)
            rz = -math.pi / 2 if side < 0 else math.pi / 2  # fronts face the cold aisle
            for j, y in enumerate(RACKS_Y):
                r = dup(proto, (cx, y, 0), (0, 0, rz), f'rack-{p}-{side}-{j}')
                fc = face.copy(); fc.data = face.data.copy(); link(fc)
                fc.parent = r
                is_amber = (ax == 2.8 and side > 0 and j == 15)
                fc.data.materials[0] = amber_front if is_amber else fronts[rng.randrange(len(fronts))]
    bpy.data.objects.remove(proto); bpy.data.objects.remove(face)
    # end-of-row panels with their row labels, so the end of a row reads as a made thing, not a void
    end_paint = material('end-panel', (0.1, 0.1, 0.105), 0.38, 0.3, bump=0.1, bump_scale=300)
    row_label = material('row-label', (0.75, 0.75, 0.72), 0.5)
    y_end = RACKS_Y[-1] + RACK_W / 2
    for ax in AISLES:
        for side in (-1, 1):
            cx = ax + side * (0.9 + RACK_D / 2)
            for sy in (-1, 1):
                box('row-end', (RACK_D + 0.02, 0.02, RACK_H + 0.01), (cx, sy * (y_end + 0.012), (RACK_H + 0.01) / 2), end_paint, 0.004)
                box('row-label', (0.36, 0.006, 0.12), (cx, sy * (y_end + 0.025), 1.85), row_label, 0.002)

    # overhead: fibre trays over each row, ladder racks, linear fixtures over each aisle (lit from the near end)
    tray = box('tray', (0.3, 12.6, 0.1), (0, 0, 0), yellow, 0.01)
    ladder = box('ladder', (0.45, 12.6, 0.04), (0, 0, 0), steel, 0.005)
    fixture = box('fixture', (0.12, 1.5, 0.05), (0, 0, 0), lamp, 0.004)
    fixture_off = box('fixture-off', (0.12, 1.5, 0.05), (0, 0, 0), lamp_off, 0.004)
    for p, ax in enumerate(AISLES):
        for side in (-1, 1):
            dup(tray, (ax + side * 1.45, 0, 2.75)); dup(ladder, (ax + side * 1.45 + 0.2 * side, 0, 3.05))
        for i, y in enumerate([-5.4, -3.2, -1.0, 1.2, 3.4, 5.6]):
            on = overhead > 0 and i < rows_lit
            dup(fixture if on else fixture_off, (ax, y, 3.6))
            if on:
                area('aisle-light', 1.4, (ax, y, 3.55), 120 * overhead, (0.88, 0.93, 1.0), size_y=0.15, spread=math.radians(110))
    # the cross aisles at both ends of the rows: the south one lights with the first row, the north one with the last
    for sy in (-1, 1):
        on = overhead > 0 and (rows_lit > 0 if sy < 0 else rows_lit >= 6)
        for ax in AISLES:
            for side in (-1, 1):
                cx = ax + side * (0.9 + RACK_D / 2)
                box('cross-fixture', (1.5, 0.12, 0.05), (cx, sy * 7.8, 3.6), lamp if on else lamp_off, 0.004)
                if on:
                    area('cross-light', 1.4, (cx, sy * 7.8, 3.55), 120 * overhead, (0.88, 0.93, 1.0), size_y=0.15, spread=math.radians(110))
    for o in (tray, ladder, fixture, fixture_off):
        bpy.data.objects.remove(o)

    # the hero: a GPU server with its lid off, on a steel cart in the hero aisle, and a laptop beside it
    cart_steel = material('cart-steel', (0.6, 0.61, 0.62), 0.25, 1.0, bump=0.05, bump_scale=400)
    alu = material('brushed-aluminium', (0.8, 0.8, 0.82), 0.22, 1.0, bump=0.08, bump_scale=900)
    pcb = material('pcb', (0.01, 0.06, 0.03), 0.4, 0.1)
    copper = material('copper', (0.95, 0.5, 0.3), 0.25, 1.0)
    black = material('fan-black', (0.01, 0.01, 0.012), 0.6)
    rubber = material('rubber', (0.02, 0.02, 0.02), 0.85)
    cx, cy = 2.8, -2.6
    box('cart-top', (0.62, 1.0, 0.03), (cx, cy, 0.86), cart_steel, 0.006)
    box('cart-shelf', (0.62, 1.0, 0.03), (cx, cy, 0.22), cart_steel, 0.006)
    for sx in (-0.29, 0.29):
        for sy in (-0.47, 0.47):
            cyl('cart-leg', 0.014, 0.8, (cx + sx, cy + sy, 0.5), cart_steel)
            cyl('caster', 0.04, 0.03, (cx + sx, cy + sy, 0.05), rubber, rot=(0, math.pi / 2, 0))
    z0 = 0.875
    box('chassis-floor', (0.44, 0.78, 0.006), (cx, cy, z0 + 0.003), alu, 0.002)
    for sx in (-0.22, 0.22):
        box('chassis-side', (0.004, 0.78, 0.088), (cx + sx, cy, z0 + 0.044), alu, 0.001)
    box('chassis-front', (0.44, 0.004, 0.088), (cx, cy - 0.39, z0 + 0.044), alu, 0.001)
    box('board', (0.42, 0.74, 0.004), (cx, cy, z0 + 0.008), pcb, 0.001)
    fin = box('fin', (0.0012, 0.2, 0.05), (0, 0, 0), alu, 0)
    for g in range(8):  # eight GPUs, in two rows of four
        gx = cx - 0.165 + (g % 4) * 0.11; gy = cy - 0.12 + (g // 4) * 0.27
        box('gpu-base', (0.1, 0.24, 0.012), (gx, gy, z0 + 0.016), black, 0.001)
        for k in range(28):
            dup(fin, (gx - 0.045 + k * 0.0033, gy, z0 + 0.048))
        for k in range(3):
            cyl('heatpipe', 0.003, 0.2, (gx - 0.03 + k * 0.03, gy, z0 + 0.075), copper, rot=(math.pi / 2, 0, 0), verts=12)
    bpy.data.objects.remove(fin)
    for k in range(6):  # the fan wall
        fx = cx - 0.18 + k * 0.072
        box('fan-frame', (0.068, 0.04, 0.068), (fx, cy + 0.3, z0 + 0.04), black, 0.004)
        cyl('fan-hub', 0.012, 0.042, (fx, cy + 0.3, z0 + 0.04), alu, rot=(math.pi / 2, 0, 0))
    if V.get('laptop', True):
        scr_px = np.zeros((360, 600, 4), np.float32); scr_px[..., 3] = 1; scr_px[...] = (0.01, 0.015, 0.025, 1)
        rr = np.random.default_rng(3)
        for line in range(26):
            n = int(rr.integers(8, 52)); indent = int(rr.integers(0, 4)) * 22
            y0 = 16 + line * 13
            col = [(0.55, 0.75, 1.0), (0.6, 0.95, 0.6), (0.95, 0.8, 0.45), (0.85, 0.85, 0.88)][int(rr.integers(0, 4))]
            for c in range(n):
                if rr.random() < 0.85:
                    x0 = 20 + indent + c * 9
                    if x0 + 7 < 590:
                        scr_px[y0:y0 + 7, x0:x0 + 6] = (*col, 1)
        scr = to_image('screen', scr_px)
        screen = image_material('screen', scr, scr, strength=V.get('screen', 3.0), rough=0.15, metal=0.0)
        lx, ly = cx - 0.14, cy - 0.62
        box('laptop-base', (0.32, 0.22, 0.016), (lx, ly - 0.05, 0.883), alu, 0.004)
        lid = box('laptop-lid', (0.32, 0.008, 0.21), (lx, ly + 0.06, 0.985), alu, 0.003, rot=(math.radians(-12), 0, 0))
        plane('laptop-screen', 0.3, 0.19, (lx, ly + 0.0545, 0.985), screen, rot=(math.radians(-12) + math.pi / 2, 0, math.pi))
    # a work light over the cart, warm, so the hero reads against the cold hall
    area('work-light', 0.5, (cx - 0.3, cy - 0.4, 2.1), 60 * V.get('work', 1.0), (1.0, 0.86, 0.7), rot=(math.radians(10), 0, 0))

    world((0.01, 0.012, 0.016), 1.0)
    haze_box((24.5, 19.5, 4.2), (0, 0, 2.15), V.get('haze', 0.012), (0.9, 0.95, 1.0), 0.6)


# ---------------------------------------------------------------- the seminar room

def seminar_room():
    winter = V.get('season', 'summer') == 'winter'
    rng = random.Random(56)
    plaster = material('plaster', (0.72, 0.69, 0.62), 0.9, bump=0.08, bump_scale=40)
    paint = material('trim', (0.86, 0.85, 0.8), 0.5, coat=0.2)
    slate = material('slate', (0.035, 0.05, 0.045), 0.85, bump=0.1, bump_scale=80)
    chalk = material('chalk', (0.9, 0.9, 0.86), 0.95, emit=(0.9, 0.9, 0.86), strength=0.25, bump=0.4, bump_scale=900)
    cloth = [material(f'cloth-{i}', c, 0.8, bump=0.1, bump_scale=600) for i, c in enumerate([(0.25, 0.05, 0.04), (0.05, 0.1, 0.2), (0.15, 0.15, 0.1), (0.3, 0.22, 0.1)])]
    paper = material('paper', (0.82, 0.8, 0.74), 0.7, bump=0.02, bump_scale=300)
    china = material('china', (0.9, 0.89, 0.86), 0.15, coat=0.5)
    iron = material('cast-iron', (0.12, 0.12, 0.12), 0.6, 0.6, bump=0.3, bump_scale=200)
    brass = material('brass', (0.8, 0.6, 0.3), 0.3, 1.0)
    snow = material('snow', (0.95, 0.96, 1.0), 0.6, bump=0.2, bump_scale=30)

    def wood(name, tone, plank=0.12):
        m = bpy.data.materials.new(name)
        t, out = nodes_of(m)
        p = t.nodes.new('ShaderNodeBsdfPrincipled')
        tc = t.nodes.new('ShaderNodeTexCoord')
        mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 14, 1)
        t.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        wave = t.nodes.new('ShaderNodeTexWave'); wave.inputs['Scale'].default_value = 3; wave.inputs['Distortion'].default_value = 6; wave.inputs['Detail'].default_value = 4
        t.links.new(mp.outputs['Vector'], wave.inputs['Vector'])
        br = t.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1; br.inputs['Mortar Size'].default_value = 0.003
        br.inputs['Brick Width'].default_value = 2.4; br.inputs['Row Height'].default_value = plank
        br.inputs['Color1'].default_value = (*tone, 1); br.inputs['Color2'].default_value = (*[c * 0.72 for c in tone], 1)
        br.inputs['Mortar'].default_value = (0.02, 0.012, 0.006, 1)
        t.links.new(tc.outputs['Object'], br.inputs['Vector'])
        mix = t.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 0.45
        t.links.new(br.outputs['Color'], mix.inputs['A']); t.links.new(wave.outputs['Color'], mix.inputs['B'])
        t.links.new(mix.outputs['Result'], p.inputs['Base Color'])
        p.inputs['Roughness'].default_value = 0.42; p.inputs['Coat Weight'].default_value = 0.25
        bump = t.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.15
        t.links.new(br.outputs['Fac'], bump.inputs['Height']); t.links.new(bump.outputs['Normal'], p.inputs['Normal'])
        t.links.new(p.outputs['BSDF'], out.inputs['Surface'])
        return m

    oak = wood('oak-floor', (0.42, 0.25, 0.13))
    table_oak = wood('oak-table', (0.5, 0.31, 0.16), plank=0.2)
    chair_wood = wood('chair', (0.34, 0.19, 0.09), plank=1.0)

    box('floor', (10, 7, 0.05), (0, 0, -0.025), oak, 0)
    box('ceiling', (10, 7, 0.1), (0, 0, 4.05), plaster, 0)
    box('wall-s', (10, 0.2, 4), (0, -3.6, 2), plaster, 0)
    box('wall-w', (0.2, 7, 4), (-5.1, 0, 2), plaster, 0)
    box('wall-e', (0.2, 7, 4), (5.1, 0, 2), plaster, 0)
    # the window wall, built around three tall openings
    wins = [-3.0, 0.0, 3.0]; ww, wz0, wz1 = 1.4, 0.9, 3.5
    box('win-sill-wall', (10, 0.3, wz0), (0, 3.6, wz0 / 2), plaster, 0)
    box('win-head-wall', (10, 0.3, 4 - wz1), (0, 3.6, (4 + wz1) / 2), plaster, 0)
    edges = [-5.0] + [x for c in wins for x in (c - ww / 2, c + ww / 2)] + [5.0]
    for a, b in zip(edges[0::2], edges[1::2]):
        box('pier', (b - a, 0.3, wz1 - wz0), ((a + b) / 2, 3.6, (wz0 + wz1) / 2), plaster, 0)
    for c in wins:
        for dx in (-ww / 2, 0, ww / 2):
            box('mullion', (0.05, 0.08, wz1 - wz0), (c + dx, 3.55, (wz0 + wz1) / 2), paint, 0.004)
        for z in (wz0, wz0 + (wz1 - wz0) / 3, wz0 + 2 * (wz1 - wz0) / 3, wz1):
            box('transom', (ww, 0.08, 0.05), (c, 3.55, z), paint, 0.004)
        box('sill', (ww + 0.2, 0.3, 0.04), (c, 3.42, wz0 - 0.02), paint, 0.004)
        box('radiator', (1.0, 0.12, 0.6), (c, 3.3, 0.4), iron, 0.01)
        if winter:
            box('snow-ledge', (ww, 0.25, 0.06), (c, 3.85, wz0 + 0.03), snow, 0.02)
    # wainscot
    for (sx, sy, l, rz) in [(0, -3.48, 10, 0), (-4.98, 0, 7, math.pi / 2), (4.98, 0, 7, math.pi / 2)]:
        box('wainscot', (l, 0.04, 1.0), (sx, sy, 0.5), chair_wood, 0.004, rot=(0, 0, rz))
    # outside: lawn or snow, and the far trees as a dark line
    box('outside', (60, 30, 0.1), (0, 19, -0.6), snow if winter else material('lawn', (0.12, 0.2, 0.05), 0.9), 0)

    # the chalkboard and its words
    box('board', (0.04, 4.2, 1.3), (4.98, 0, 1.75), slate, 0.003)
    box('board-frame-top', (0.06, 4.3, 0.06), (4.96, 0, 2.43), chair_wood, 0.005)
    box('board-frame-bot', (0.14, 4.3, 0.05), (4.93, 0, 1.08), chair_wood, 0.005)
    if not winter:
        font_path = '/System/Library/Fonts/Supplemental/Chalkduster.ttf'
        try:
            font = bpy.data.fonts.load(font_path)
        except Exception:
            font = None
        lines = [('THE DARTMOUTH SUMMER RESEARCH PROJECT', 0.13, 2.2), ('ON ARTIFICIAL INTELLIGENCE   1956', 0.13, 2.0),
                 ('1. automatic computers   2. language', 0.095, 1.72), ('3. neuron nets   4. self-improvement', 0.095, 1.55), ('5. abstractions   6. creativity', 0.095, 1.38)]
        for text, size, z in lines:
            cu = bpy.data.curves.new('chalk', 'FONT'); cu.body = text; cu.size = size; cu.align_x = 'CENTER'
            if font:
                cu.font = font
            o = link(bpy.data.objects.new('chalk', cu)); o.data.materials.append(chalk)
            o.location = (4.955, rng.uniform(-0.05, 0.05), z); o.rotation_euler = (math.pi / 2, rng.uniform(-0.01, 0.01), -math.pi / 2)
        box('chalk-dust', (0.06, 3.6, 0.004), (4.93, 0, 1.105), chalk, 0)

    # the table, chairs, and what the people left on it
    box('table-top', (4.2, 1.3, 0.05), (0, 0, 0.75), table_oak, 0.01)
    box('apron', (4.0, 1.1, 0.1), (0, 0, 0.67), table_oak, 0.005)
    for sx in (-1.95, 1.95):
        for sy in (-0.5, 0.5):
            box('table-leg', (0.08, 0.08, 0.72), (sx, sy, 0.36), table_oak, 0.006)
    seat = box('seat', (0.44, 0.42, 0.04), (0, 0, 0.45), chair_wood, 0.008)
    parts = [seat]
    for sx in (-0.19, 0.19):
        for sy in (-0.17, 0.17):
            parts.append(cyl('leg', 0.018, 0.45, (sx, sy, 0.225), chair_wood, verts=12))
        parts.append(cyl('post', 0.016, 0.5, (sx, 0.18, 0.7), chair_wood, verts=12))
    parts.append(box('top-rail', (0.42, 0.04, 0.07), (0, 0.18, 0.95), chair_wood, 0.008))
    for k in range(3):
        parts.append(cyl('spindle', 0.008, 0.45, (-0.09 + k * 0.09, 0.18, 0.69), chair_wood, verts=8))
    chair = join(parts, 'chair')
    places = [(-1.5, -1.0, 0), (-0.5, -1.0, 0), (0.5, -1.0, 0), (1.5, -1.0, 0), (-1.5, 1.0, math.pi), (-0.5, 1.0, math.pi), (0.5, 1.0, math.pi), (1.5, 1.0, math.pi)]
    for (x, y, rz) in places:
        if winter:  # pushed in, square
            dup(chair, (x, y * 0.72, 0), (0, 0, rz + math.pi))
        else:  # pushed back, turned, as people leave them
            dup(chair, (x + rng.uniform(-0.15, 0.15), y * rng.uniform(1.05, 1.35), 0), (0, 0, rz + math.pi + rng.uniform(-0.5, 0.5)))
    bpy.data.objects.remove(chair)
    if not winter:
        for k in range(16):
            x = rng.uniform(-1.9, 1.9); y = rng.uniform(-0.5, 0.5)
            plane('sheet', 0.216, 0.279, (x, y, 0.776 + k * 0.0004), paper, rot=(0, 0, rng.uniform(-0.6, 0.6)))
        for k in range(5):
            box('book', (0.17, 0.25, rng.uniform(0.025, 0.05)), (rng.uniform(-1.8, 1.8), rng.uniform(-0.45, 0.45), 0.79), cloth[k % 4], 0.004, rot=(0, 0, rng.uniform(-0.4, 0.4)))
        for k in range(5):
            x = rng.uniform(-1.8, 1.8); y = rng.choice([-0.45, 0.45])
            cyl('cup', 0.04, 0.085, (x, y, 0.82), china)
            cyl('saucer', 0.075, 0.008, (x, y, 0.779), china)
        for k in range(6):
            cyl('pencil', 0.0035, 0.18, (rng.uniform(-1.8, 1.8), rng.uniform(-0.5, 0.5), 0.78), material('pencil', (0.85, 0.6, 0.05), 0.4), rot=(math.pi / 2, 0, rng.uniform(0, 3)), verts=6)
        cyl('ashtray', 0.06, 0.02, (0.3, 0.1, 0.785), brass)
    else:
        box('folder', (0.24, 0.32, 0.012), (0.4, 0.1, 0.782), cloth[2], 0.004, rot=(0, 0, 0.12))
    # two pendant globes
    globe_on = not winter and V.get('lamps', False)
    for gx in (-1.5, 1.5):
        cyl('lamp-rod', 0.008, 0.9, (gx, 0, 3.55), brass, verts=8)
        cyl('globe', 0.16, 0.26, (gx, 0, 2.97), material('opal', (0.9, 0.88, 0.82), 0.3, emit=(1, 0.85, 0.6), strength=8 if globe_on else 0))

    # light: the sun through the haze in summer; a cold, flat winter sky
    if winter:
        world((0.55, 0.62, 0.75), 1.6)
        area('window-sky', 9, (0, 6, 2.2), 900, (0.75, 0.83, 1.0), rot=(math.radians(90), 0, 0), size_y=3)
        haze_box((9.8, 6.8, 3.9), (0, 0, 1.95), V.get('haze', 0.012), (0.85, 0.9, 1.0), 0.2)
    else:
        world((0.5, 0.62, 0.85), 1.2)
        s = bpy.data.lights.new('sun', 'SUN'); s.energy = 12.0; s.angle = math.radians(0.6); s.color = (1.0, 0.86, 0.66)
        so = link(bpy.data.objects.new('sun', s)); so.rotation_euler = (math.radians(58), 0, math.radians(200))
        area('sky-fill', 9, (0, 6, 2.2), 300, (0.7, 0.8, 1.0), rot=(math.radians(90), 0, 0), size_y=3)
        haze_box((9.8, 6.8, 3.9), (0, 0, 1.95), V.get('haze', 0.07), (1.0, 0.97, 0.92), 0.75)


# ---------------------------------------------------------------- camera and render

def render_settings():
    sc = bpy.context.scene
    r = JOB['render']
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = r.get('samples', 96)
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.03
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 3
    sc.cycles.transmission_bounces = 2; sc.cycles.volume_bounces = 0; sc.cycles.transparent_max_bounces = 4
    sc.cycles.volume_step_rate = r.get('volumeStep', 4.0)
    sc.cycles.sample_clamp_indirect = 6
    sc.cycles.seed = 1
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = V.get('exposure', 0.0)
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_depth = '8'
    cam = bpy.data.cameras.new('camera')
    cam.sensor_width = 36; cam.clip_start = 0.02; cam.clip_end = 200
    sc.camera = link(bpy.data.objects.new('camera', cam))


def shoot(shot):
    """One frame of the built set: the camera placed, aimed, focused, and rendered to its file."""
    sc = bpy.context.scene
    c, o = shot['camera'], sc.camera
    cam = o.data
    cam.lens = c.get('lens', 35)
    o.location = Vector(c['at'])
    o.rotation_euler = (Vector(c['look']) - Vector(c['at'])).to_track_quat('-Z', 'Y').to_euler()
    cam.dof.use_dof = bool(c.get('fstop'))
    if c.get('fstop'):
        cam.dof.aperture_fstop = c['fstop']
        cam.dof.aperture_blades = 7
        cam.dof.focus_distance = (Vector(c.get('focus', c['look'])) - Vector(c['at'])).length
    sc.render.resolution_x = shot['width']; sc.render.resolution_y = shot['height']
    sc.render.filepath = shot['out']
    bpy.ops.render.render(write_still=True)
    print('SHOT DONE', shot['out'], flush=True)


reset()
{'compute-hall': compute_hall, 'seminar-room': seminar_room}[JOB['set']]()
render_settings()
for shot in JOB['shots']:
    shoot(shot)
