"""Re-encode the heavy WebP textures inside a GLB (after the Blender export).

Usage: python3 scripts/optimize_glb_textures.py public/models/environment.glb
- colour/ORM maps over 40 KB: WebP q80
- normal maps over 60 KB: halved to 512 px (they tile every few metres and the camera is far) + q85
Needs cwebp/dwebp (brew install webp). Rewrites the file in place; the original Blender export stays in blender/exports.
"""
import json, os, struct, subprocess, sys, tempfile

path = sys.argv[1]
b = open(path, 'rb').read()
jlen = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20 + jlen])
boff = 20 + jlen
blen = struct.unpack('<I', b[boff:boff + 4])[0]
bin_ = b[boff + 8:boff + 8 + blen]
views = j['bufferViews']
data = [bin_[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in views]

def dims(webp):
    with tempfile.TemporaryDirectory() as d:
        open(f'{d}/a.webp', 'wb').write(webp)
        out = subprocess.run(['webpinfo', f'{d}/a.webp'], capture_output=True, text=True).stdout
        w = int(out.split('Width: ')[1].split()[0])
        return w

before = after = 0
for img in j.get('images', []):
    i = img['bufferView']
    src = data[i]
    name = img.get('name', '')
    nrm = name.endswith('_nrm')
    if len(src) < (60_000 if nrm else 40_000):
        continue
    with tempfile.TemporaryDirectory() as d:
        open(f'{d}/in.webp', 'wb').write(src)
        subprocess.run(['dwebp', '-quiet', f'{d}/in.webp', '-o', f'{d}/in.png'], check=True)
        args = ['cwebp', '-quiet', '-m', '6', '-q', '85' if nrm else '80']
        w = dims(src)
        if nrm and w > 512:
            args += ['-resize', str(w // 2), '0']
        subprocess.run(args + [f'{d}/in.png', '-o', f'{d}/out.webp'], check=True)
        out = open(f'{d}/out.webp', 'rb').read()
    if len(out) < len(src):
        before += len(src); after += len(out)
        print(f'{name:22s} {len(src)//1024:4d} KB -> {len(out)//1024:4d} KB')
        data[i] = out

# repack the BIN chunk (4-byte aligned views)
blob = bytearray()
for v, d in zip(views, data):
    while len(blob) % 4:
        blob.append(0)
    v['byteOffset'] = len(blob)
    v['byteLength'] = len(d)
    blob += d
while len(blob) % 4:
    blob.append(0)
j['buffers'][0]['byteLength'] = len(blob)
js = json.dumps(j, separators=(',', ':')).encode()
js += b' ' * ((4 - len(js) % 4) % 4)
total = 12 + 8 + len(js) + 8 + len(blob)
out = struct.pack('<4sII', b'glTF', 2, total) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob)
open(path, 'wb').write(out)
print(f'textures {before//1024} KB -> {after//1024} KB; file {len(b)//1024} KB -> {len(out)//1024} KB')
