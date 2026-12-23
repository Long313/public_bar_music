"""
PUBLIC BAR MUSIC - procedural texture generator (numpy only, no external images).
Every texture is generated from code, so all of them are original and legally usable.

Convention: arrays are (rows, cols) with row 0 = bottom of the image (v = 0), matching Blender's pixel order.
Each texture returns a dict with "col" (RGB 0..1) and optional "nrm" (height map -> tangent normal),
"rough" (0..1) and "alpha" (0..1).
"""
import math
import os
import numpy as np

TEX_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "textures"))


# ---------------------------------------------------------------- noise helpers (tileable)
def vnoise(n, cells, rng):
    g = rng.random((cells, cells))
    x = np.arange(n) * cells / n
    i0 = np.floor(x).astype(int)
    f = x - i0
    f = f * f * (3 - 2 * f)
    i1 = (i0 + 1) % cells
    a = g[np.ix_(i0, i0)]
    b = g[np.ix_(i0, i1)]
    c = g[np.ix_(i1, i0)]
    d = g[np.ix_(i1, i1)]
    fx = f[None, :]
    fy = f[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(n, cells, octaves, rng, gain=0.5):
    out = np.zeros((n, n))
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        c = cells * (2 ** o)
        if c > n:
            break
        out += vnoise(n, c, rng) * amp
        tot += amp
        amp *= gain
    return out / tot


def grid_uv(n):
    v, u = np.mgrid[0:n, 0:n] / n
    return u, v


def blur(a, r=1):
    out = a.copy()
    for _ in range(r):
        out = (out + np.roll(out, 1, 0) + np.roll(out, -1, 0) + np.roll(out, 1, 1) + np.roll(out, -1, 1)) / 5
    return out


def normal_from_height(h, strength):
    du = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dv = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    nz = np.ones_like(h)
    l = np.sqrt(du * du + dv * dv + nz)
    return np.stack([-du / l, -dv / l, nz / l], -1) * 0.5 + 0.5


def hexc(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def lerp3(a, b, t):
    t = t[..., None]
    return a * (1 - t) + b * t


def spots(n, count, rmin, rmax, rng, soft=0.6):
    """Tileable soft blotches (stains, gum, oil)."""
    u, v = grid_uv(n)
    out = np.zeros((n, n))
    for _ in range(count):
        cx, cy = rng.random(), rng.random()
        r = rng.uniform(rmin, rmax)
        dx = np.abs(u - cx)
        dx = np.minimum(dx, 1 - dx)
        dy = np.abs(v - cy)
        dy = np.minimum(dy, 1 - dy)
        d = np.sqrt(dx * dx + dy * dy) / r
        out = np.maximum(out, np.clip(1 - d, 0, 1) ** soft * rng.uniform(0.4, 1.0))
    return out


def cracks(n, count, rng, length=220, width=1):
    """Random-walk crack lines (tileable via modulo)."""
    m = np.zeros((n, n))
    for _ in range(count):
        x, y = rng.integers(0, n, 2)
        a = rng.uniform(0, 2 * math.pi)
        for _ in range(length):
            a += rng.normal(0, 0.35)
            x = (x + math.cos(a) * 1.5) % n
            y = (y + math.sin(a) * 1.5) % n
            for w in range(-width + 1, width):
                m[int(y) % n, int(x + w) % n] = 1
            if rng.random() < 0.02:  # branch
                a += rng.choice([-1, 1]) * 0.9
    return blur(m, 1)


# ---------------------------------------------------------------- textures
def tex_sidewalk(n=1024, seed=1):
    """2 m x 2 m: 4x4 terracotta / grey cement tiles, worn, chipped, stained (Saigon sidewalk)."""
    rng = np.random.default_rng(seed)
    u, v = grid_uv(n)
    tiles = 4
    tu, tv = u * tiles, v * tiles
    iu, iv = np.floor(tu).astype(int), np.floor(tv).astype(int)
    fu, fv = tu - iu, tv - iv
    edge = np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv))
    grout = np.clip(1 - edge / 0.022, 0, 1)
    bevel = np.clip(1 - edge / 0.06, 0, 1)
    tid = (iu + iv * 7) % 16
    per_tile = rng.random(16)
    checker = (iu + iv) % 2 == 0
    terra = hexc("#9a4a32")
    grey = hexc("#76746d")
    base = np.where(checker[..., None], terra, grey)
    base = base * (0.86 + 0.22 * per_tile[tid])[..., None]
    # embossed square pattern inside terracotta tiles (gach the)
    inner = np.minimum(np.abs(fu - 0.5), np.abs(fv - 0.5))
    groove = np.where(checker, np.clip(1 - np.abs(np.maximum(np.abs(fu - 0.5), np.abs(fv - 0.5)) - 0.3) / 0.012, 0, 1), 0)
    groove += np.where(~checker, np.clip(1 - inner / 0.008, 0, 1) * 0.6, 0)
    nz = fbm(n, 8, 6, rng)
    grime = fbm(n, 4, 5, rng)
    stains = spots(n, 26, 0.01, 0.06, rng)
    gum = spots(n, 60, 0.002, 0.006, rng, soft=0.2)
    chips = (fbm(n, 32, 3, rng) > 0.72) & (bevel > 0.2)
    col = base * (0.8 + 0.35 * nz)[..., None]
    col = lerp3(col, hexc("#2b2622"), np.clip((grime - 0.45) * 1.6, 0, 0.55))
    col = lerp3(col, hexc("#1d1915"), stains * 0.55)
    col = lerp3(col, hexc("#3a3632"), gum * 0.8)
    col = lerp3(col, hexc("#b9a88f"), chips * 0.5)
    col = lerp3(col, hexc("#26231f"), grout * 0.92)
    col = lerp3(col, col * 0.75, groove * 0.6)
    h = (1 - grout) * 0.6 + 0.4 - bevel * 0.12 - groove * 0.15 - chips * 0.2 + nz * 0.08
    rough = np.clip(0.78 + 0.18 * nz - stains * 0.35 - grout * 0.1, 0.25, 1)
    return {"col": col, "nrm": normal_from_height(h, 5.0), "rough": rough}


def tex_asphalt(n=1024, seed=2):
    """6 m x 6 m: worn asphalt with aggregate, tar seams, cracks, oil stains and wet patches."""
    rng = np.random.default_rng(seed)
    aggregate = vnoise(n, 512, rng)
    nz = fbm(n, 6, 6, rng)
    big = fbm(n, 2, 4, rng)
    cr = cracks(n, 14, rng, length=260)
    oil = spots(n, 10, 0.02, 0.07, rng, soft=0.9)
    patch = (fbm(n, 3, 3, rng) > 0.6).astype(float)
    patch = blur(patch, 2)
    col = hexc("#2a2d32") * (0.75 + 0.3 * nz + 0.18 * (aggregate - 0.5))[..., None]
    col = lerp3(col, hexc("#1a1c20"), patch * 0.6)
    col = lerp3(col, hexc("#3a3a3a"), np.clip((big - 0.55) * 2, 0, 0.4))
    col = lerp3(col, hexc("#0c0d10"), np.clip(cr * 1.5, 0, 0.9))
    col = lerp3(col, hexc("#121318"), oil * 0.7)
    sparkle = (vnoise(n, 512, rng) > 0.93)
    col = lerp3(col, hexc("#6c6f76"), sparkle * 0.35)
    h = 0.5 + aggregate * 0.25 + nz * 0.2 - cr * 0.6 - patch * 0.05
    # roughness: low (wet / shiny) in seams, cracks, oil and in big low-lying zones -> rain reflections
    wet_zone = np.clip((fbm(n, 3, 4, rng) - 0.42) * 2.2, 0, 1)
    rough = np.clip(0.88 - wet_zone * 0.45 - oil * 0.5 - cr * 0.4 + aggregate * 0.08, 0.08, 1)
    return {"col": col, "nrm": normal_from_height(h, 3.0), "rough": rough}


def tex_plaster(n=1024, seed=3):
    """Painted plaster, u = 4 m, v = 10 m of height (height-aware: ground splash, rain streaks, moss)."""
    rng = np.random.default_rng(seed)
    u, v = grid_uv(n)
    hgt = v * 10.0
    nz = fbm(n, 8, 6, rng)
    blot = fbm(n, 3, 5, rng)
    # vertical rain streaks: noise stretched along v
    sx = vnoise(n, 96, rng)[:, :]
    streak_seed = np.repeat(vnoise(n, 64, rng)[0:1, :], n, axis=0)
    fade = fbm(n, 4, 3, rng)
    streak = np.clip((streak_seed - 0.55) * 4, 0, 1) * np.clip(fade * 1.4 - 0.2, 0, 1)
    ground = np.clip(1 - hgt / 0.9, 0, 1) ** 1.5
    moss = ground * np.clip((fbm(n, 10, 4, rng) - 0.45) * 3, 0, 1)
    flake = (fbm(n, 24, 3, rng) > 0.74).astype(float) * np.clip((blot - 0.5) * 4, 0, 1)
    base = np.full((n, n, 3), 0.93)
    col = base * (0.86 + 0.18 * nz)[..., None]
    col = lerp3(col, np.array([0.62, 0.6, 0.55]), np.clip((blot - 0.5) * 1.6, 0, 0.45))
    col = lerp3(col, np.array([0.5, 0.48, 0.45]), streak * 0.22)
    col = lerp3(col, np.array([0.38, 0.35, 0.31]), ground * 0.55)
    col = lerp3(col, np.array([0.3, 0.42, 0.22]), moss * 0.8)
    col = lerp3(col, np.array([0.72, 0.68, 0.6]), flake * 0.7)
    h = nz * 0.5 - flake * 0.3 + sx * 0.05
    return {"col": col, "nrm": normal_from_height(h, 2.2)}


def tex_concrete(n=512, seed=4):
    rng = np.random.default_rng(seed)
    nz = fbm(n, 8, 6, rng)
    pores = (vnoise(n, 256, rng) > 0.86).astype(float)
    st = spots(n, 8, 0.04, 0.12, rng)
    col = np.full((n, n, 3), 0.9) * (0.8 + 0.25 * nz)[..., None]
    col = lerp3(col, np.array([0.45, 0.44, 0.42]), pores * 0.6)
    col = lerp3(col, np.array([0.5, 0.48, 0.44]), st * 0.4)
    h = nz * 0.6 - pores * 0.4
    return {"col": col, "nrm": normal_from_height(h, 2.5)}


def tex_wood(n=512, seed=5):
    """1 m: planks with grain (tinted by material colour), scuffs and darker plank seams."""
    rng = np.random.default_rng(seed)
    u, v = grid_uv(n)
    planks = 5
    pv = v * planks
    iv = np.floor(pv).astype(int)
    fv = pv - iv
    seam = np.clip(1 - np.minimum(fv, 1 - fv) / 0.02, 0, 1)
    warp = fbm(n, 6, 4, rng)
    fine = vnoise(n, 256, rng)
    grain = np.sin((pv * 26 + warp * 1.2 + u * 0.8 + iv * 1.7) * math.pi) * 0.5 + 0.5
    grain = grain ** 4 * 0.7 + fine * 0.3
    knots = spots(n, 6, 0.01, 0.025, rng)
    tone = rng.random(planks)[iv % planks]
    scuff = np.clip((fbm(n, 16, 3, rng) - 0.6) * 3, 0, 1)
    col = np.full((n, n, 3), 1.0) * (0.78 + 0.25 * tone - 0.22 * grain)[..., None]
    col = lerp3(col, np.array([0.35, 0.3, 0.28]), knots * 0.7)
    col = lerp3(col, np.array([0.25, 0.22, 0.2]), seam * 0.8)
    col = lerp3(col, np.array([1.2, 1.15, 1.05]), scuff * 0.25)
    col = np.clip(col, 0, 1)
    h = 0.6 - seam * 0.5 - grain * 0.08 - knots * 0.1
    rough = np.clip(0.62 + grain * 0.15 + scuff * 0.2, 0, 1)
    return {"col": col, "nrm": normal_from_height(h, 3.0), "rough": rough}


def tex_metal(n=512, seed=6):
    """Painted metal (grilles, frames, poles): chipped paint, rust bleeding downwards, scratches."""
    rng = np.random.default_rng(seed)
    u, v = grid_uv(n)
    nz = fbm(n, 6, 5, rng)
    chip = np.clip((fbm(n, 12, 4, rng) - 0.62) * 5, 0, 1)
    rust_src = spots(n, 10, 0.01, 0.04, rng)
    # rust drips: smear downwards (towards lower v)
    drip = rust_src.copy()
    for k in range(1, 40):
        drip = np.maximum(drip, np.roll(rust_src, -k * 2, 0) * (1 - k / 40))
    scratches = np.zeros((n, n))
    for _ in range(40):
        y = rng.integers(0, n)
        x0 = rng.integers(0, n)
        ln = rng.integers(20, 120)
        scratches[y, np.arange(x0, x0 + ln) % n] = 1
    scratches = blur(scratches, 1)
    col = np.full((n, n, 3), 1.0) * (0.85 + 0.2 * nz)[..., None]
    rust = hexc("#6b3a1e")
    col = lerp3(col, rust * 1.4, np.clip(drip * 0.8 + chip * 0.6, 0, 1))
    col = lerp3(col, np.array([1.25, 1.25, 1.25]), scratches * 0.4)
    col = np.clip(col, 0, 1.0)
    rough = np.clip(0.5 + chip * 0.4 + drip * 0.3 - scratches * 0.2, 0, 1)
    h = nz * 0.3 - chip * 0.3 + drip * 0.1
    return {"col": col, "nrm": normal_from_height(h, 2.0), "rough": rough}


def tex_shutter(n=512, seed=7):
    """Rolling shutter: u = 2 m, v = 1 m, 10 slats with corrugation, dents, rust and grime at the base."""
    rng = np.random.default_rng(seed)
    u, v = grid_uv(n)
    slats = 10
    sv = v * slats
    fv = sv - np.floor(sv)
    prof = np.sin(fv * math.pi * 2) * 0.5 + 0.5
    groove = np.clip(1 - np.minimum(fv, 1 - fv) / 0.06, 0, 1)
    nz = fbm(n, 6, 5, rng)
    dents = spots(n, 12, 0.02, 0.06, rng)
    rust = np.clip((fbm(n, 8, 4, rng) - 0.55) * 3, 0, 1) * groove
    col = np.full((n, n, 3), 1.0) * (0.75 + 0.2 * nz + 0.12 * prof)[..., None]
    col = lerp3(col, np.array([0.25, 0.25, 0.27]), groove * 0.7)
    col = lerp3(col, hexc("#6b3a1e") * 1.3, rust * 0.7)
    h = prof * 0.6 - groove * 0.4 - dents * 0.15
    rough = np.clip(0.45 + groove * 0.3 + rust * 0.3, 0, 1)
    return {"col": col, "nrm": normal_from_height(h, 4.0), "rough": rough}


def tex_tilewall(n=512, seed=8):
    """1 m: small 10 cm ceramic wall tiles (shop-house pillars), glossy with dirty grout."""
    rng = np.random.default_rng(seed)
    u, v = grid_uv(n)
    k = 10
    fu, fv = u * k % 1, v * k % 1
    iu, iv = np.floor(u * k).astype(int), np.floor(v * k).astype(int)
    edge = np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv))
    grout = np.clip(1 - edge / 0.05, 0, 1)
    tone = rng.random((k, k))[iv % k, iu % k]
    nz = fbm(n, 4, 4, rng)
    cracked = rng.random((k, k))[iv % k, iu % k] > 0.93
    col = np.full((n, n, 3), 1.0) * (0.9 + 0.1 * tone)[..., None]
    col = lerp3(col, np.array([0.55, 0.52, 0.46]), np.clip((nz - 0.5) * 2, 0, 0.5))
    col = lerp3(col, np.array([0.3, 0.29, 0.27]), grout * 0.9)
    col = lerp3(col, col * 0.8, cracked * 0.6)
    h = 1 - grout * 0.6 - cracked * 0.05
    rough = np.clip(0.18 + grout * 0.7 + nz * 0.2, 0, 1)
    return {"col": col, "nrm": normal_from_height(h, 3.0), "rough": rough}


def tex_gachbong(n=1024, seed=9):
    """1.6 m: 4x4 Vietnamese encaustic cement tiles (gach bong), faded and worn."""
    rng = np.random.default_rng(seed)
    u, v = grid_uv(n)
    k = 4
    fu, fv = (u * k) % 1, (v * k) % 1
    # mirror into a quarter so the motif is symmetric
    qu, qv = np.abs(fu - 0.5) * 2, np.abs(fv - 0.5) * 2
    r = np.sqrt(qu ** 2 + qv ** 2)
    cream = hexc("#d8cdb4")
    red = hexc("#9c3b2b")
    teal = hexc("#2f5d57")
    ink = hexc("#2a2622")
    col = np.broadcast_to(cream, (n, n, 3)).copy()
    # centre flower: 4 petals
    ang = np.arctan2(qv, qu)
    petal = (r < 0.42 + 0.12 * np.cos(ang * 4)) & (r > 0.12)
    col = np.where(petal[..., None], red, col)
    col = np.where((r < 0.12)[..., None], ink, col)
    # corner quarter-circles (form circles across tiles)
    cr = np.sqrt((1 - qu) ** 2 + (1 - qv) ** 2)
    col = np.where(((cr < 0.45) & (cr > 0.32))[..., None], teal, col)
    col = np.where((cr < 0.18)[..., None], red, col)
    # border diamonds
    dia = np.abs(qu - 0.75) + np.abs(qv) < 0.12
    dia |= np.abs(qv - 0.75) + np.abs(qu) < 0.12
    col = np.where(dia[..., None], teal, col)
    edge = np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv))
    seam = np.clip(1 - edge / 0.012, 0, 1)
    wear = fbm(n, 6, 5, rng)
    traffic = fbm(n, 2, 3, rng)
    col = lerp3(col, cream * 0.85, np.clip((wear - 0.55) * 2.5, 0, 0.6))
    col = lerp3(col, np.array([0.18, 0.15, 0.12]), np.clip((traffic - 0.5) * 1.4, 0, 0.35))
    col = lerp3(col, np.array([0.2, 0.18, 0.16]), seam * 0.8)
    col *= (0.9 + 0.1 * wear)[..., None]
    h = 1 - seam * 0.5 + wear * 0.05
    rough = np.clip(0.42 + wear * 0.3 + seam * 0.3 - (traffic - 0.5) * 0.2, 0.15, 1)
    return {"col": col, "nrm": normal_from_height(h, 2.0), "rough": rough}


def tex_inox(n=512, seed=10):
    """0.8 m: brushed stainless steel table top with coffee rings, scratches and fingerprints."""
    rng = np.random.default_rng(seed)
    u, v = grid_uv(n)
    brush = np.repeat(vnoise(n, 256, rng)[0:1, :], n, 0) * 0.5 + vnoise(n, 512, rng) * 0.1
    rings = np.zeros((n, n))
    for _ in range(9):
        cx, cy, rr = rng.random(), rng.random(), rng.uniform(0.04, 0.06)
        dx = np.minimum(np.abs(u - cx), 1 - np.abs(u - cx))
        dy = np.minimum(np.abs(v - cy), 1 - np.abs(v - cy))
        d = np.sqrt(dx * dx + dy * dy)
        ring = np.clip(1 - np.abs(d - rr) / 0.004, 0, 1) * rng.uniform(0.4, 1)
        ring *= np.clip(np.sin(np.arctan2(dy, dx) * 3 + rng.random() * 6) + 0.6, 0, 1)
        rings = np.maximum(rings, ring)
    scr = np.zeros((n, n))
    for _ in range(80):
        x, y = rng.random() * n, rng.random() * n
        a = rng.uniform(0, math.pi)
        for t in range(rng.integers(10, 70)):
            scr[int(y + math.sin(a) * t) % n, int(x + math.cos(a) * t) % n] = 1
    smudge = spots(n, 14, 0.03, 0.08, rng)
    col = np.full((n, n, 3), 1.0) * (0.9 + 0.07 * brush)[..., None]
    col = lerp3(col, hexc("#5a3a20"), rings * 0.85)
    col = lerp3(col, np.array([1.0, 1.0, 1.0]), scr * 0.3)
    rough = np.clip(0.28 + 0.15 * brush + smudge * 0.25 + rings * 0.3 + scr * 0.2, 0, 1)
    return {"col": col, "nrm": normal_from_height(brush * 0.3 - scr * 0.2, 1.0), "rough": rough}


def tex_plastic(n=256, seed=11):
    rng = np.random.default_rng(seed)
    nz = fbm(n, 6, 4, rng)
    scuff = np.clip((fbm(n, 12, 4, rng) - 0.6) * 3, 0, 1)
    dirt = np.clip((fbm(n, 3, 3, rng) - 0.5) * 2, 0, 1)
    col = np.full((n, n, 3), 1.0) * (0.92 + 0.08 * nz)[..., None]
    col = lerp3(col, np.array([1.3, 1.3, 1.3]), scuff * 0.25)
    col = lerp3(col, np.array([0.45, 0.42, 0.38]), dirt * 0.35)
    col = np.clip(col, 0, 1)
    rough = np.clip(0.4 + scuff * 0.35 + dirt * 0.2, 0, 1)
    return {"col": col, "rough": rough}


def tex_fabric(n=512, seed=12):
    """Awning canvas: weave + water stains + dirt gathering at the lower edge (v=0)."""
    rng = np.random.default_rng(seed)
    u, v = grid_uv(n)
    weave = (np.sin(u * n * 0.5) * np.sin(v * n * 0.5)) * 0.5 + 0.5
    nz = fbm(n, 4, 5, rng)
    st = spots(n, 10, 0.05, 0.15, rng, soft=1.4)
    col = np.full((n, n, 3), 1.0) * (0.85 + 0.08 * weave + 0.12 * nz)[..., None]
    col = lerp3(col, np.array([0.55, 0.5, 0.42]), st * 0.35)
    h = weave * 0.3 + nz * 0.2
    return {"col": col, "nrm": normal_from_height(h, 1.5)}


def tex_breeze(n=512, seed=13):
    """Vietnamese breeze blocks (gach bong gio), 2x2 blocks, alpha cut-out openings."""
    rng = np.random.default_rng(seed)
    u, v = grid_uv(n)
    k = 2
    fu, fv = (u * k) % 1, (v * k) % 1
    qu, qv = np.abs(fu - 0.5) * 2, np.abs(fv - 0.5) * 2
    frame = np.maximum(qu, qv) > 0.86
    r = np.sqrt(qu ** 2 + qv ** 2)
    ring = np.abs(r - 0.62) < 0.07
    ang = np.arctan2(qv, qu)
    spoke = (np.abs(ang - math.pi / 4) < 0.09) & (r < 0.62)
    hub = r < 0.16
    corner = np.sqrt((1 - qu) ** 2 + (1 - qv) ** 2) < 0.24
    solid = frame | ring | spoke | hub | corner
    nz = fbm(n, 8, 4, rng)
    col = np.full((n, n, 3), 0.92) * (0.82 + 0.22 * nz)[..., None]
    col = lerp3(col, np.array([0.45, 0.43, 0.4]), np.clip((fbm(n, 3, 3, rng) - 0.45) * 2, 0, 0.6))
    h = blur(solid.astype(float), 3)
    return {"col": col, "nrm": normal_from_height(h, 6.0), "alpha": solid.astype(float)}


def tex_blob(n=128):
    u, v = grid_uv(n)
    d = np.sqrt((u - 0.5) ** 2 + (v - 0.5) ** 2) * 2
    a = np.clip(1 - d, 0, 1) ** 1.8
    return {"col": np.zeros((n, n, 3)), "alpha": a}


def tex_grime(n=512, seed=14):
    """Generic grime overlay for small props / devices: dust in corners, fingerprints, wear."""
    rng = np.random.default_rng(seed)
    nz = fbm(n, 6, 5, rng)
    dust = np.clip((fbm(n, 3, 4, rng) - 0.45) * 2, 0, 1)
    wear = np.clip((fbm(n, 16, 3, rng) - 0.62) * 4, 0, 1)
    col = np.full((n, n, 3), 1.0) * (0.88 + 0.12 * nz)[..., None]
    col = lerp3(col, np.array([0.55, 0.52, 0.48]), dust * 0.35)
    col = lerp3(col, np.array([1.25, 1.22, 1.15]), wear * 0.25)
    col = np.clip(col, 0, 1)
    rough = np.clip(0.5 + dust * 0.3 - wear * 0.1, 0, 1)
    return {"col": col, "rough": rough}


ALL = {
    "sidewalk": tex_sidewalk, "asphalt": tex_asphalt, "plaster": tex_plaster, "concrete": tex_concrete,
    "wood": tex_wood, "metal": tex_metal, "shutter": tex_shutter, "tilewall": tex_tilewall, "gachbong": tex_gachbong,
    "inox": tex_inox, "plastic": tex_plastic, "fabric": tex_fabric, "breeze": tex_breeze, "blob": tex_blob,
    "grime": tex_grime,
}
