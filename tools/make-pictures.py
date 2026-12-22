#!/usr/bin/env python3
"""Turns the drawings in pictures/ into what the pages load, assets/pictures/.

  uv run --with numpy --with scipy --with pillow python tools/make-pictures.py

Each comes in two widths, and all but street-phone with an "aux" picture that
scene.js needs: red is what may glow (the water), green is nearness, 0 far to
1 near (used on Home only, where the block turns).

  home          Home: the block
  street        Problem: the long street, joined from street-left and street-right
  street-phone  Problem on a narrow screen: a shorter piece of street
  map           Approach: the map with one pin
  table         Contact: people around a table, one chair empty

The drawings are on flat yellow; it is cut away here, so the site can have any
background. Positions in this file belong to these very drawings: after
replacing home, street-left or street-right, go over them again.
"""
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, "pictures"), os.path.join(ROOT, "assets", "pictures")


def master(name):
    return np.asarray(Image.open(os.path.join(SRC, name + ".webp")).convert("RGB"))


def cut_out(rgb, small=160):
    """The drawing without its yellow. Returns RGBA, and what is not background.

    Yellow counts as background where it reaches the picture's edge, and also
    where it shows through the drawing (between a tree and a wall) as a flat
    patch of the same yellow. Lamplit windows are textured and stay."""
    a = rgb.astype(np.float32)
    ref = np.median(a[4:60, 4:-4].reshape(-1, 3), axis=0)
    far = np.abs(a - ref).sum(axis=2)
    lab, n = ndimage.label(far < 40)
    ids = np.arange(1, n + 1)
    size, mean, dev = ndimage.sum(far < 40, lab, ids), ndimage.mean(far, lab, ids), ndimage.standard_deviation(far, lab, ids)
    edge = np.isin(ids, np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    back = np.isin(lab, ids[(edge & (size > 5000)) | ((size > small) & (mean < 17) & (dev < 9))])
    # Specks of paper texture inside the background are background too.
    lab, n = ndimage.label(~back)
    big = 1 + np.flatnonzero(ndimage.sum(~back, lab, range(1, n + 1)) > 3000)
    solid = np.isin(lab, big)
    # Along the outline a pixel is part ink, part yellow. Its share of ink is
    # how far it is from yellow, compared with the inkiest pixel beside it;
    # take that pixel's colour, so no yellow rim is left on another ground.
    rim = solid & ndimage.binary_dilation(~solid, iterations=3)
    best, colour = far.copy(), a.copy()
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            f = np.roll(far, (dy, dx), (0, 1))
            m = rim & (f > best)
            best[m] = f[m]
            colour[m] = np.roll(a, (dy, dx), (0, 1))[m]
    alpha = np.where(solid, 1.0, 0.0)
    alpha[rim] = np.clip(far[rim] / np.maximum(best[rim], 1) * 1.08, 0, 1)
    out = np.dstack([np.where(rim[..., None], colour, a), alpha * 255])
    return np.round(out).astype(np.uint8), solid


def water(rgb, where):
    """The aqua pipes, and at less strength the damp soil, with a soft halo."""
    r, g, b = (rgb[..., i].astype(np.float32) for i in range(3))
    pipe = np.clip(((g + b) / 2 - r - 28) / 60, 0, 1) * np.clip((b - 110) / 60, 0, 1)
    damp = np.clip((b - r + 8) / 70, 0, 1)
    glow = ndimage.gaussian_filter(np.maximum(pipe, damp * 0.7) * where, 1.2)
    return np.clip(np.maximum(glow, ndimage.gaussian_filter(glow, 14) * 1.5), 0, 1)


def save(name, rgb, widths, aux=None):
    h, w = rgb.shape[:2]
    for wide in widths:
        size = (wide, round(h * wide / w))
        Image.fromarray(rgb).resize(size, Image.LANCZOS).save(os.path.join(OUT, f"{name}-{wide}.webp"), "WEBP", quality=86, method=6)
        if aux is not None:  # masks are soft: half the width is plenty
            Image.fromarray(aux).resize((size[0] // 2, size[1] // 2), Image.LANCZOS).save(
                os.path.join(OUT, f"{name}-aux-{wide}.webp"), "WEBP", lossless=True, method=6)
    print(f"{name}: {w}x{h}", " ".join(f"{f}={os.path.getsize(os.path.join(OUT, f)) // 1024}K" for f in sorted(os.listdir(OUT)) if f.startswith(name + "-")))


def aux_picture(glow, near=None):
    a = np.zeros(glow.shape + (3,), np.uint8)
    a[..., 0] = np.round(glow * 255)
    if near is not None:
        a[..., 1] = np.round(np.clip(near, 0, 1) * 255)
    return a


# ── Home ────────────────────────────────────────────────────────────────────
# Positions below are read off the master by eye, on a 2000-pixel-wide scale.
K = 3072 / 2000
CORNER = (1027, 885)                 # street level at the block's front corner
Y_FAR, Y_NEAR = 330, 885


def home():
    rgb = master("home").copy()
    h, w = rgb.shape[:2]
    yy, xx = (g / K for g in np.mgrid[0:h, 0:w].astype(np.float32))
    ref = np.median(rgb[4:60, 4:-4].reshape(-1, 3), axis=0)
    # The drawing's bottom edge sags a little along the long face: cut it straight.
    x0, y0, x1, y1 = 1027, 1068, 1968.5, 814
    line = y0 + (xx - x0) * (y1 - y0) / (x1 - x0)
    rgb[(xx > x0) & (yy > line)] = ref
    im = Image.fromarray(rgb)
    big = im.resize((w * 2, h * 2), Image.LANCZOS)
    ImageDraw.Draw(big).line([(x0 * K * 2, y0 * K * 2), (x1 * K * 2, y1 * K * 2)], fill=(52, 32, 20), width=6)
    rgb = np.asarray(big.resize((w, h), Image.LANCZOS))
    pic, block = cut_out(rgb)

    ground = lambda y: np.clip((np.asarray(y, np.float32) - Y_FAR) / (Y_NEAR - Y_FAR), 0, 1)
    corner = lambda cx, cy, l, r: np.where(xx <= cx, cy + (xx - cx) * l, cy + (xx - cx) * r)
    near = ground(yy)
    # Whatever stands on the ground takes the nearness of its foot all the way
    # up, so verticals stay vertical as the block turns. Back to front.
    solids = [
        ([(1100, 235), (1210, 200), (1290, 125), (1430, 125), (1580, 90), (1725, 90), (1895, 205), (1895, 440), (1430, 608), (1280, 515), (1100, 400)], corner(1430, 602, 0.64, -0.35)),
        ([(1565, 600), (1690, 548), (1780, 548), (1780, 640), (1605, 688), (1565, 668)], 672),
        ([(710, 372), (815, 285), (955, 285), (990, 310), (1085, 395), (1085, 700), (870, 785), (714, 705)], corner(866, 778, 0.52, -0.33)),
    ]
    trees = [(1070, 308, 34, 368), (1156, 368, 40, 440), (1255, 442, 46, 532), (1928, 388, 42, 478), (1778, 426, 46, 524), (1635, 468, 48, 564), (1102, 490, 36, 565), (1147, 600, 52, 708), (1033, 665, 50, 772)]
    def paint(draw, value):
        nonlocal near
        m = Image.new("L", (w, h), 0)
        draw(ImageDraw.Draw(m))
        near = np.where(np.asarray(m) > 0, ground(value), near)
    for pts, f in solids:
        paint(lambda d: d.polygon([(x * K, y * K) for x, y in pts], fill=255), f)
    for cx, cy, r, f in trees:
        paint(lambda d: (d.ellipse([(cx - r) * K, (cy - r) * K, (cx + r) * K, (cy + r) * K], fill=255), d.rectangle([(cx - 6) * K, cy * K, (cx + 6) * K, f * K], fill=255)), f)
    # The cut faces take the nearness of the street edge directly above them.
    edge = corner(*CORNER, 0.62, -0.329)
    soil = block & (yy > edge)
    near = np.where(soil, ground(edge), near)
    _, (iy, ix) = ndimage.distance_transform_edt(~block, return_indices=True)
    near = ndimage.gaussian_filter(near[iy, ix], 20)
    save("home", pic, (3072, 1536), aux_picture(water(rgb, soil), near))


def mend_dog(rgb, box, step, rump):
    """The generator gave the dogs a second head where the tail end should be:
    cover it with the wall and pavement beside it and close the outline."""
    x0, y0, x1, y1 = box
    out = rgb.copy()
    out[y0:y1, x0:x1] = rgb[y0:y1, x0 + step:x1 + step]
    im = Image.fromarray(out)
    d = ImageDraw.Draw(im)
    d.line(rump, fill=(45, 28, 18), width=2, joint="curve")
    return np.asarray(im)


# ── Problem ─────────────────────────────────────────────────────────────────
def street():
    left = mend_dog(master("street-left"), (2480, 576, 2500, 601), 20, [(2476, 588), (2479, 592), (2480, 597), (2482, 602)]).astype(np.float32)
    right = mend_dog(master("street-right"), (808, 576, 828, 601), 20, [(804, 588), (807, 592), (808, 597), (810, 602)]).astype(np.float32)
    # The left drawing has a leak of its own: cover it with its own dry ground
    # from further along, so that the only one is far away in the right drawing.
    y0, y1, d0, d1, sh = int(485 * K), int(618 * K), int(1345 * K), int(1666 * K), int(640 * K)
    n = d1 - d0
    f = np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / 24, 0, 1)[None, :, None]
    dry = left.copy()
    dry[y0:y1, d0:d1] = left[y0:y1, d0 - sh:d1 - sh] * f + left[y0:y1, d0:d1] * (1 - f)
    # The right drawing begins with a copy of the left one's last 1400 pixels.
    # Join them along the path where the two differ least.
    keep, lo, hi = 1400, 60, 1300
    a, b = dry[:, 3072 - keep:], right[:, :keep]
    cost = ndimage.gaussian_filter(np.abs(a - b).sum(axis=2), 1.5)[:, lo:hi] ** 1.5 + 1
    cost[520:680, 700 - lo:890 - lo] += 1e7  # never through the dog
    total = cost.copy()
    for y in range(1, len(total)):
        total[y] += ndimage.minimum_filter1d(total[y - 1], 5)
    path = np.empty(len(total), int)
    path[-1] = int(total[-1].argmin())
    for y in range(len(total) - 2, -1, -1):
        s = max(path[y + 1] - 2, 0)
        path[y] = s + int(total[y, s:path[y + 1] + 3].argmin())
    xx = np.arange(keep)[None, :]
    mix = np.clip((xx - (path[:, None] + lo)) / 6 + 0.5, 0, 1)[..., None]
    joined = np.concatenate([dry[:, :3072 - keep], a * (1 - mix) + b * mix, right[:, keep:]], axis=1).astype(np.uint8)
    # A faint trace of a pipe joint is left just past the join: cover it with
    # the plain stretch of pipe beside it.
    x0, n, sh = 2556, 90, 100
    f = np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / 14, 0, 1)[None, :, None]
    joined[y0:y1, x0:x0 + n] = joined[y0:y1, x0 + sh:x0 + sh + n] * f + joined[y0:y1, x0:x0 + n] * (1 - f)
    pic, solid = cut_out(joined)
    top = max(np.flatnonzero(solid.mean(axis=1) > 0.002)[0] - 14, 0)
    bottom = np.flatnonzero(solid.mean(axis=1) > 0.995)[-1] - 2  # where the ground ends all the way along
    pic[bottom - 5:bottom] = (52, 32, 20, 255)
    print("  street join at", 3072 - keep + lo + path.min(), "to", 3072 - keep + lo + path.max(), " rows", top, bottom)
    pic = pic[top:bottom]
    below = np.zeros(pic.shape[:2], bool)
    below[int(480 * K) - top:] = True
    save("street", pic, (4096, 2048), aux_picture(water(pic, below)))

    pic, solid = cut_out(mend_dog(master("street-phone"), (1387, 756, 1407, 774), 20, [(1383, 766), (1387, 769), (1388, 775)]))
    rows = np.flatnonzero(solid.mean(axis=1) > 0.002)
    save("street-phone", pic[max(rows[0] - 14, 0):rows[-1] + 3], (1536, 900))


# ── Approach and Contact ────────────────────────────────────────────────────
def piece(src, name, widths, longest):
    """A drawing cropped to itself. What glows is its blue lines and pipes:
    connected pieces at least `longest` pixels across, not windows or jeans."""
    pic, solid = cut_out(master(src))
    ys, xs = np.flatnonzero(solid.any(axis=1)), np.flatnonzero(solid.any(axis=0))
    box = np.s_[max(ys[0] - 10, 0):ys[-1] + 10, max(xs[0] - 10, 0):xs[-1] + 10]
    pic, solid = pic[box], solid[box]
    r, g, b = (pic[..., i].astype(np.float32) for i in range(3))
    blue = np.clip((b - r - 45) / 60, 0, 1) * np.clip((g - r - 25) / 40, 0, 1) * solid
    lab, n = ndimage.label(blue > 0.25, structure=np.ones((3, 3)))
    ext = np.array([max(s[0].stop - s[0].start, s[1].stop - s[1].start) for s in ndimage.find_objects(lab)])
    blue *= ndimage.binary_dilation(np.isin(lab, 1 + np.flatnonzero(ext > longest)), iterations=2)
    glow = ndimage.gaussian_filter(blue, 1.2)
    save(name, pic, widths, aux_picture(np.clip(np.maximum(glow, ndimage.gaussian_filter(glow, 9) * 1.4), 0, 1)))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    home()
    street()
    piece("map", "map", (1980, 990), 60)
    piece("table", "table", (1760, 880), 40)
