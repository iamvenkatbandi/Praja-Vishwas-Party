"""Renders the backgrounds of the birthday greetings (public/birthday/*.webp) with Blender.

    pip install bpy pillow
    python3 scripts/birthday/backgrounds.py balloons post [percent] [samples]

Scenes: balloons, frame. Shapes: post, story, wide. Sizes and places must match src/pages/admin/docs/birthdayCard.ts.
In the frame scene the opening is see-through, because the photo is drawn behind it.
A smaller percentage (25) with few samples (8) is enough for a look; it still replaces the file, so finish with 100.
"""
import math
import os
import random
import sys
import tempfile

import bpy
from mathutils import Vector
from PIL import Image

scene, shape = sys.argv[1:3]
percent, samples = [int(a) for a in sys.argv[3:]] + [100, 24][len(sys.argv) - 3:]
W, H = {"post": (10.8, 13.5), "story": (10.8, 19.2), "wide": (16, 9)}[shape]  # one unit is 100 pixels
OUT = os.path.join(os.path.dirname(__file__), f"../../public/birthday/{scene}-{shape}.webp")

random.seed(5)  # the same picture every time
R = random.random

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"
S.cycles.samples = samples
S.cycles.use_denoising = True
S.cycles.max_bounces = 6
S.render.resolution_x, S.render.resolution_y = round(W * 100), round(H * 100)
S.render.resolution_percentage = percent
S.view_settings.view_transform = "Standard"


def linear(colour):
    parts = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(p / 12.92 if p <= 0.04045 else ((p + 0.055) / 1.055) ** 2.4 for p in parts)


def world(colour, strength):
    S.world = bpy.data.worlds.new("world")
    S.world.use_nodes = True
    node = S.world.node_tree.nodes["Background"]
    node.inputs[0].default_value = (*colour, 1)
    node.inputs[1].default_value = strength


def material(name, colour, rough=0.5, metal=0.0, coat=0.0, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    inputs = m.node_tree.nodes["Principled BSDF"].inputs
    inputs["Base Color"].default_value = (*linear(colour), 1)
    inputs["Roughness"].default_value = rough
    inputs["Metallic"].default_value = metal
    inputs["Coat Weight"].default_value = coat
    inputs["Sheen Weight"].default_value = sheen
    return m


def mesh(name, points, faces, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(points, [], faces)
    me.materials.append(mat)
    for face in me.polygons:
        face.use_smooth = smooth
    me.update()
    return me


def put(me, at=(0, 0, 0), turn=(0, 0, 0), size=1.0):
    o = bpy.data.objects.new(me.name, me)
    o.location, o.rotation_euler, o.scale = at, turn, (size, size, size)
    S.collection.objects.link(o)
    return o


def light(at, to, size, power, colour="#ffffff"):
    lamp = bpy.data.lights.new("light", "AREA")
    lamp.size, lamp.energy, lamp.color = size, power, linear(colour)
    o = bpy.data.objects.new("light", lamp)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(o)


def sheet(nx, nz, x0, x1, z0, z1, place, mat):
    """A surface of nx by nz faces; `place` gives the point for each x and z."""
    points = [place(x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz) for j in range(nz + 1) for i in range(nx + 1)]
    n = nx + 1
    faces = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(nz) for i in range(nx)]
    return mesh("sheet", points, faces, mat)


def turned(profile, mat, n):
    """A round body from its outline, a list of (radius, height)."""
    points = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for r, z in profile for i in range(n)]
    faces = [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i)
             for a in range(len(profile) - 1) for i in range(n)]
    return mesh("turned", points, faces, mat)


gold = material("gold", "#e8a92a", 0.22, 1)
colours = [
    material("teal", "#0b7377", 0.16, 0.35, coat=1),
    material("gold balloon", "#e9ab2b", 0.2, 1),
    material("cream", "#fffaf0", 0.2, 0, coat=1),
    material("dark teal", "#07484c", 0.16, 0.35, coat=1),
    material("yellow", "#ffc83d", 0.2, 0.15, coat=1),
]
outline = []
for step in range(61):
    a = math.pi * step / 60
    outline.append((max(0.001, math.sin(a) * (0.99 + 0.10 * math.cos(a))), -math.cos(a) * (1.28 if a < 1.5708 else 1.04)))
bodies = [turned(outline, m, 72) for m in colours]
knots = [turned([(0.001, 0.1), (0.05, 0.05), (0.13, -0.1), (0.001, -0.08)], m, 20) for m in colours]


def balloon(colour, x, y, z, size):
    turn = (R() * 0.3 - 0.15, R() * 0.5 - 0.25, R() * 3)
    o = put(bodies[colour], (x, y, z), turn, size)
    put(knots[colour], Vector((x, y, z)) + o.rotation_euler.to_matrix() @ Vector((0, 0, -1.36 * size)), turn, size)


def confetti(count, mats, near, far, size):
    pieces = [sheet(4, 1, -1, 1, -0.5, 0.5, lambda x, z: (x, 0.35 * x * x, z), m) for m in mats]
    for _ in range(count):
        x, z = (R() * 2 - 1) * W / 2, R() * H
        put(random.choice(pieces), (x, near + R() * (far - near), z), (R() * 6, R() * 6, R() * 6), size * (0.6 + R()))


def balloons():
    world((1, 0.98, 0.95), 0.7)
    put(sheet(2, 2, -24, 24, -4, 28, lambda x, z: (x, 5, z), material("wall", "#fbf1dc", 0.9)))
    if shape == "wide":  # x, z, size
        places = [(-7.5, 8.2, 1.2), (-6.2, 8.9, 0.9), (-7.9, 6.2, 0.95), (-7.0, 6.6, 0.6), (-7.7, 1.0, 1.1), (-7.95, 3.0, 0.7),
                  (-1.2, 8.3, 1.1), (-2.5, 9.1, 0.7), (-0.95, 6.3, 0.85), (-0.9, 1.2, 1.0), (-6.6, 0.1, 0.6)]
    else:
        up, low = (5.7, 3.2) if shape == "story" else (0, 0)
        places = [(side * x, z, size) for side in (-1, 1) for x, z, size in [
            (4.9, 12.6 + up, 1.25), (3.3, 13.3 + up, 1.0), (5.3, 10.4 + up, 1.05), (4.2, 11.0 + up, 0.8), (5.4, 8.4 + up, 0.85),
            (4.8, 1.0 + low, 1.3), (5.5, 3.1 + low, 1.05), (3.4, 0.3 + low, 1.0), (4.6, 2.7 + low, 0.7), (5.5, 4.9 + low, 0.7),
            (2.1, -0.3 + low, 0.8)]]
    for i, (x, z, size) in enumerate(places):
        x += R() * 0.4 - 0.2
        z += R() * 0.4 - 0.2
        balloon((i * 3 + (i // 11) * 2 + i // 5) % 5, x, 1.5 - R() * 3.2, z, size)
    confetti(170, [gold, colours[0], colours[4]], -4, 3, 0.085)
    light((-10, -16, 18), (0, 0, 7), 8, 3300, "#fff4e0")
    light((12, -14, 9), (0, 0, 6), 7, 1000)


def frame():
    world((0.05, 0.08, 0.08), 0.8)

    def fold(x, z):
        return (x, 3 + 0.45 * math.sin(x * 2.6 + 0.8 * math.sin(x * 0.7) + z / 28) + 0.13 * math.sin(x * 7.1 + z * 0.12), z)

    put(sheet(700, 60, -16, 16, -2, 24, fold, material("curtain", "#05515a", 0.7, sheen=0.3)))

    # Half the width and height of the opening, and its middle.
    ow, oh, cz, cx = {"post": (2.9, 2.75, 9.6, 0), "story": (3.1, 3.6, 13.0, 0), "wide": (2.2, 2.75, 4.5, -4.1)}[shape]
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    moulding = [(0, 0), (0, -0.25), (0.1, -0.38), (0.2, -0.36), (0.27, -0.26), (0.45, -0.3), (0.62, -0.52), (0.78, -0.62),
                (0.92, -0.56), (1.0, -0.4), (1.04, -0.1), (1.04, 0.3)]
    points = [(cx + sx * (ow + d), y, cz + sz * (oh + d)) for d, y in moulding for sx, sz in corners]
    faces = [(a * 4 + i, a * 4 + (i + 1) % 4, (a + 1) * 4 + (i + 1) % 4, (a + 1) * 4 + i)
             for a in range(len(moulding) - 1) for i in range(4)]
    put(mesh("frame", points, faces, gold, False))

    bead = turned([(max(0.001, 0.085 * math.sin(math.pi * i / 12)), -0.085 * math.cos(math.pi * i / 12)) for i in range(13)], gold, 16)
    for d, y, step, size in ((0.36, -0.33, 0.2, 1), (0.95, -0.5, 0.34, 1.25)):
        a, b = ow + d, oh + d
        n = round(2 * a / step)
        for i in range(n + 1):
            for side in (-1, 1):
                put(bead, (cx - a + 2 * a * i / n, y, cz + side * b), size=size)
        n = round(2 * b / step)
        for i in range(1, n):
            for side in (-1, 1):
                put(bead, (cx + side * a, y, cz - b + 2 * b * i / n), size=size)

    S.render.film_transparent = True
    S.render.image_settings.color_mode = "RGBA"
    opening = [(cx + sx * ow, 0.05, cz + sz * oh) for sx, sz in corners]
    put(mesh("opening", opening, [(0, 1, 2, 3)], gold, False)).is_holdout = True

    # Placed around the post's frame, then moved with the frame of this shape: x, z, size, colour.
    for x, z, size, colour in [(4.6, 12.3, 1.15, 1), (3.2, 13.2, 0.95, 2), (5.3, 10.6, 0.95, 4), (4.35, 10.7, 0.62, 0), (5.0, 13.6, 0.9, 0),
                               (-4.7, 7.3, 1.1, 1), (-5.4, 9.1, 0.9, 0), (-4.1, 6.2, 0.68, 2), (-5.45, 5.9, 0.85, 4), (-4.3, 8.7, 0.6, 4)]:
        side = 1 if x > 0 else -1
        x = cx + x + side * (ow - 2.9)
        z = cz + (z - 9.6) + (oh - 2.75 if x > cx else 2.75 - oh)
        if shape == "wide":  # smaller, and clear of the text
            x, z, size = x - 0.75 * side, cz + (z - cz) * 0.94, size * 0.7
        balloon(colour, x, -1.6 - R() * 1.2, z, size)
    confetti(90, [gold, colours[4], material("light teal", "#1fa3a6", 0.3, 0.3)], 0.5, 2.2, 0.08)
    light((-8, -14, 17), (0, 0, 8), 4, 3300, "#fff0d2")
    light((9, -12, 12), (0, 0, 7), 5, 900, "#ffe3b0")
    light((0, -16, 1), (0, 0, 3), 8, 300)


lens = bpy.data.cameras.new("camera")
S.camera = bpy.data.objects.new("camera", lens)
S.collection.objects.link(S.camera)
FAR = 34
lens.sensor_fit = "VERTICAL"
lens.angle = 2 * math.atan(H / 2 / FAR)
lens.clip_end = 200
S.camera.location = (0, -FAR, H / 2)
S.camera.rotation_euler = (math.pi / 2, 0, 0)

{"balloons": balloons, "frame": frame}[scene]()

with tempfile.TemporaryDirectory() as folder:
    S.render.filepath = os.path.join(folder, "render.png")
    bpy.ops.render.render(write_still=True)
    picture = Image.open(S.render.filepath).convert("RGBA" if scene == "frame" else "RGB")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    picture.resize((round(W * 100), round(H * 100))).save(OUT, quality=86, method=6)
