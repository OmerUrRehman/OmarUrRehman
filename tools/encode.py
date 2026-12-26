# Turns the masters from tools/record.mjs into public/stills, public/clips and src/rolls.js.
#   python tools/encode.py <folder with masters> <ffmpeg>      (needs Pillow and numpy)
import glob, json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
src, ff = sys.argv[1:3]
what = sys.argv[3] if len(sys.argv) > 3 else 'all'
os.makedirs('public/stills', exist_ok=True); os.makedirs('public/clips', exist_ok=True)
rgb = lambda p: Image.open(p).convert('RGB')
def still(p):
    n = os.path.basename(p)[:-4]
    if n.startswith('roll-'): return
    m = rgb(p)
    if '-lean' in n: m.resize((1600, 800), Image.LANCZOS).save(f'public/stills/{n}.webp', quality=70, method=6)
    else: m.save(f'public/stills/{n}.webp', quality=80, method=6)
def clip(p):
    n = os.path.basename(p)[:-4]
    crf = '31' if n in ('down-fraud', 'up-fraud', 'fraud-show', 'intro') else '29'
    subprocess.run([ff, '-y', '-loglevel', 'error', '-i', p, '-vf', 'scale=1600:800:flags=lanczos:in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p',
        '-c:v', 'libx264', '-preset', 'slower', '-crf', crf, '-g', '600', '-bf', '2', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        '-movflags', '+faststart', '-an', '-threads', '4', f'public/clips/{n}.mp4'], check=True)
with ThreadPoolExecutor(4) as x:
    if what in ('all', 'stills'): list(x.map(still, glob.glob(src + '/*.png')))
    if what in ('all', 'clips'): list(x.map(clip, glob.glob(src + '/*.mkv')))
if what in ('all', 'stills', 'rolls'):
    subprocess.run([ff, '-y', '-loglevel', 'error', '-i', src + '/intro.mkv', '-frames:v', '1', src + '/_intro.bmp'], check=True)
    rgb(src + '/_intro.bmp').save('public/stills/intro.webp', quality=80)
    # find where each carpet changes while it unrolls, then cut every step out into one picture per carpet
    W, H, N = 1600, 800, 48
    f = [rgb(f'{src}/roll-{i:02}.png').resize((W, H), Image.LANCZOS) for i in range(N)]
    d = np.max([np.abs(np.asarray(a, float) - np.asarray(f[0], float)).max(2) for a in f[1:]], 0) > 10
    rows = np.where(d.sum(1) > 6)[0]; y = max(0, int(rows[0]) - 6); h = min(H, int(rows[-1]) + 7) - y
    lanes = json.load(open(src + '/lanes.json'))
    x = [int(min(lanes[i][0], lanes[i][2])) - 1 for i in range(8)]; w = max(int(max(lanes[i + 1][0], lanes[i + 1][2])) + 2 - x[i] for i in range(8))
    print('each carpet', w, 'x', h, 'from', y, lanes[0])
    for i in range(8):
        s = Image.new('RGB', (w * 8, h * 6))
        for k in range(N): s.paste(f[k].crop((x[i], y, x[i] + w, y + h)), (k % 8 * w, k // 8 * h))
        s.save(f'public/stills/roll-{i}.webp', quality=70, method=6)
    open('src/rolls.js', 'w', newline='\n').write('// where the project carpets are in the picture, written by tools/encode.py\nexport const ROLLS = ' + json.dumps(dict(n=N, across=8, W=W, w=w, h=h, y=y, x=x, lanes=[[round(v, 1) for v in l] for l in lanes])) + ';\n')
