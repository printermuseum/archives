#!/usr/bin/env python3
"""Makes the small pictures in the file lists: what is really in a document, drawing or 3D file.

    python3 tools/file-pictures.py --keep DIR [BRAND/MACHINE ...]    every listed PDF, DXF and STL that has none yet
    python3 tools/file-pictures.py --from PICTURE BRAND/MACHINE/ID   use this picture (a CAD program's own render)
    python3 tools/file-pictures.py --out FILE.webp SOURCE            one picture of SOURCE, for a file on a part page

Writes brands/<brand>/<machine>/thumbs/<file id>.webp, 360 x 270 at most, on white. Everything else gets an icon on the site.
Files are read from the repository when they are stored there, or else downloaded once into DIR, one at a time with a pause.
Needs: PyYAML, Pillow, PyMuPDF; ezdxf and matplotlib for DXF; numpy for STL.
"""
import argparse, glob, hashlib, io, os, re, struct, sys, time, urllib.parse, urllib.request
import yaml
from PIL import Image, ImageChops, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIZE, LIMIT = (360, 270), 200e6
KINDS = r'\.(pdf|dxf|stl)$'


def save(img, out):
    if img.mode in ('RGBA', 'LA', 'P'):
        img = img.convert('RGBA')
        img = Image.alpha_composite(Image.new('RGBA', img.size, 'white'), img)
    img = img.convert('RGB')
    box = ImageChops.difference(img, Image.new('RGB', img.size, 'white')).convert('L').point(lambda v: 255 if v > 12 else 0).getbbox()
    if not box:
        raise ValueError('nothing to see in it')
    img.thumbnail(SIZE, Image.LANCZOS)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img.save(out, 'WEBP', quality=80, method=6)


def pdf(path):
    import pymupdf
    with pymupdf.open(path) as d:
        for page in list(d)[:3]:  # a blank first page tells nobody anything
            z = 900 / max(page.rect.width, page.rect.height)
            p = page.get_pixmap(matrix=pymupdf.Matrix(z, z), alpha=False)
            img = Image.frombytes('RGB', (p.width, p.height), p.samples)
            if min(img.convert('L').getextrema()) < 200:
                box = ImageChops.difference(img, Image.new('RGB', img.size, 'white')).convert('L').point(lambda v: 255 if v > 24 else 0).getbbox()
                x0, y0, x1 = max(box[0] - 24, 0), max(box[1] - 24, 0), min(box[2] + 24, img.width)
                return img.crop((x0, y0, x1, min(img.height, y0 + (x1 - x0) * 3 // 4)))  # the top of the page: a whole one is too small to read
    raise ValueError('blank pages')


def dxf(path):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from ezdxf import recover
    from ezdxf.addons.drawing import Frontend, RenderContext
    from ezdxf.addons.drawing.config import BackgroundPolicy, ColorPolicy, Configuration
    from ezdxf.addons.drawing.matplotlib import MatplotlibBackend
    from ezdxf.fonts import fonts
    if not fonts.font_manager.has_font('DejaVuSans.ttf'):   # any font will do; matplotlib always brings this one
        import matplotlib
        fonts.font_manager.build([os.path.join(matplotlib.get_data_path(), 'fonts', 'ttf')])
    raw = open(path, 'rb').read()
    if not raw.startswith(b'AutoCAD Binary'):   # layer names with characters that ezdxf refuses, such as / and "; not *Model_Space
        raw = re.sub(rb'(?m)^([ \t]*[28]\r?\n)((?!\*)[^\r\n]*[<>/\\":;?*|=`][^\r\n]*)', lambda m: m[1] + re.sub(rb'[<>/\\":;?*|=`]', b'_', m[2]), raw)
    doc, _ = recover.read(io.BytesIO(raw))
    fig = plt.figure(figsize=(9, 6.75))
    ax = fig.add_axes([0.02, 0.02, 0.96, 0.96])
    Frontend(RenderContext(doc), MatplotlibBackend(ax), config=Configuration(background_policy=BackgroundPolicy.WHITE, color_policy=ColorPolicy.BLACK, min_lineweight=0.35)).draw_layout(doc.modelspace(), finalize=True)
    b = io.BytesIO()
    fig.savefig(b, dpi=220, facecolor='white')
    plt.close(fig)
    return drawing(Image.open(b))


def drawing(img):
    """Crops a line drawing to where the lines are (a stray dot far away would make it tiny) and draws them thicker."""
    import numpy as np
    img = img.convert('L')
    dark = np.array(img) < 200
    if dark.sum() > 500:
        at = []
        for n in (dark.sum(0), dark.sum(1)):
            c = np.cumsum(n) / n.sum()
            a, b = int(np.searchsorted(c, 0.003)), int(np.searchsorted(c, 0.997))
            pad = int((b - a) * 0.03) + 8
            at.append((max(0, a - pad), min(len(n), b + pad)))
        img = img.crop((at[0][0], at[1][0], at[0][1], at[1][1]))
    if max(img.size) > 700:
        img = img.filter(ImageFilter.MinFilter(3))
    return img.convert('RGB')


def stl(path):
    import numpy as np
    raw = open(path, 'rb').read()
    n = struct.unpack('<I', raw[80:84])[0] if len(raw) > 84 else 0
    if len(raw) == 84 + 50 * n and n:
        t = np.frombuffer(raw[84:], dtype=np.dtype([('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')]))['v'].reshape(-1, 3, 3).astype(float)
    else:
        t = np.array(re.findall(rb'vertex\s+(\S+)\s+(\S+)\s+(\S+)', raw), dtype=float).reshape(-1, 3, 3)
    if not len(t):
        raise ValueError('no triangles')
    a, b = np.radians(-35), np.radians(28)  # turned, then seen from above
    r = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a) * np.sin(b), np.cos(a) * np.sin(b), np.cos(b)], [-np.sin(a) * np.cos(b), -np.cos(a) * np.cos(b), np.sin(b)]])
    q = t @ r.T
    nrm = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
    ln = np.linalg.norm(nrm, axis=1)
    q, nrm = q[ln > 0], nrm[ln > 0] / ln[ln > 0][:, None]
    light = np.clip(np.abs(nrm @ np.array([-.35, .55, .76])), 0, 1)
    W, H = 1080, 810
    lo, hi = q.reshape(-1, 3).min(0), q.reshape(-1, 3).max(0)
    k = min((W - 40) / max(hi[0] - lo[0], 1e-9), (H - 40) / max(hi[1] - lo[1], 1e-9))
    p = np.empty_like(q)
    p[..., 0] = (q[..., 0] - (lo[0] + hi[0]) / 2) * k + W / 2
    p[..., 1] = H / 2 - (q[..., 1] - (lo[1] + hi[1]) / 2) * k
    p[..., 2] = q[..., 2]
    depth, shade = np.full((H, W), -np.inf), np.full((H, W), 255, np.uint8)
    for tri, s in zip(p, light):
        x0, y0 = np.floor(tri[:, :2].min(0)).astype(int)
        x1, y1 = np.ceil(tri[:, :2].max(0)).astype(int) + 1
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, W), min(y1, H)
        d = (tri[1, 0] - tri[0, 0]) * (tri[2, 1] - tri[0, 1]) - (tri[2, 0] - tri[0, 0]) * (tri[1, 1] - tri[0, 1])
        if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        u = ((X - tri[0, 0]) * (tri[2, 1] - tri[0, 1]) - (tri[2, 0] - tri[0, 0]) * (Y - tri[0, 1])) / d
        v = ((tri[1, 0] - tri[0, 0]) * (Y - tri[0, 1]) - (X - tri[0, 0]) * (tri[1, 1] - tri[0, 1])) / d
        z = tri[0, 2] + u * (tri[1, 2] - tri[0, 2]) + v * (tri[2, 2] - tri[0, 2])
        D = depth[y0:y1, x0:x1]
        m = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (z > D)
        D[m] = z[m]
        shade[y0:y1, x0:x1][m] = int(70 + 150 * s)
    return Image.fromarray(shade)


def wiki(url):
    """reprap.org bars automated readers: its files come from the museum's copy of the wiki."""
    m = re.match(r'https?://(?:www\.)?reprap\.org/(?:wiki/File:|mediawiki/images/\w/\w\w/)(.+)$', url)
    if not m:
        return url
    name = urllib.parse.unquote(m[1]).replace(' ', '_')
    return f'https://raw.githubusercontent.com/printermuseum/reprap-wiki/main/images/{name[0].upper()}/' + urllib.parse.quote(name)


def address(f):
    st = f.get('storage') or []
    urls = [s['url'] for t in ('release', 'git-mirror', 'ia', 'origin') for s in st if s.get('type') == t and s.get('url')] + ([f['origin_url']] if f.get('origin_url') else [])
    for u in urls:
        if not re.search(KINDS, urllib.parse.urlparse(u).path, re.I):
            continue
        u = re.sub(r'^https://github\.com/([^/]+/[^/]+)/(?:blob|raw)/', r'https://raw.githubusercontent.com/\1/', wiki(u))
        return re.sub(r'^(https?://web\.archive\.org/web/\d+)(?:id_)?/', r'\1id_/', u)


def fetch(url, keep):
    path = os.path.join(keep, hashlib.sha1(url.encode()).hexdigest()[:16] + re.search(KINDS, urllib.parse.urlparse(url).path, re.I)[0].lower())
    if not os.path.exists(path):
        time.sleep(4 if 'web.archive.org' in url else 1.5)
        q = urllib.request.Request(urllib.parse.quote(url, safe=":/?&=%#+,;@()!~*'$"), headers={'User-Agent': 'file-archiver/1.0'})
        with urllib.request.urlopen(q, timeout=90) as r:
            if int(r.headers.get('content-length') or 0) > LIMIT:
                raise ValueError('too big')
            data = r.read(int(LIMIT))
        with open(path, 'wb') as o:
            o.write(data)
        with open(os.path.join(keep, 'fetched.tsv'), 'a') as o:
            o.write(f'{os.path.basename(path)}\t{hashlib.sha256(data).hexdigest()}\t{len(data)}\t{url}\n')
    return path


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('--keep')
    a.add_argument('--from', dest='pic')
    a.add_argument('--out')
    a.add_argument('what', nargs='*')
    o = a.parse_args()
    if o.out:
        read = {'.pdf': pdf, '.dxf': dxf, '.stl': stl}.get(os.path.splitext(o.what[0])[1].lower(), Image.open)
        return save(read(o.what[0]), o.out)
    if o.pic:
        b, m, i = o.what[0].split('/')
        img = Image.open(o.pic).convert('RGBA')
        img = Image.alpha_composite(Image.new('RGBA', img.size, 'white'), img).convert('RGB')
        box = ImageChops.difference(img, Image.new('RGB', img.size, 'white')).convert('L').point(lambda v: 255 if v > 12 else 0).getbbox()
        return save(img.crop(box) if box else img, f'{ROOT}/brands/{b}/{m}/thumbs/{i}.webp')
    if not o.keep:
        a.error('--keep DIR is where downloaded files go')
    os.makedirs(o.keep, exist_ok=True)
    made = bad = 0
    for y in sorted(glob.glob(f'{ROOT}/brands/*/*/files.yaml')):
        d = os.path.dirname(y)
        if o.what and '/'.join(d.split('/')[-2:]) not in o.what:
            continue
        for f in yaml.safe_load(open(y))['files'] or []:
            out = f'{d}/thumbs/{f["id"]}.webp'
            if os.path.exists(out):
                continue
            repo = next((s['path'] for s in f.get('storage') or [] if s.get('type') == 'repo'), None)
            url = None if repo else address(f)
            if not (url or repo and re.search(KINDS, repo, re.I)):
                continue
            try:
                path = f'{d}/{repo}' if repo else fetch(url, o.keep)
                head = open(path, 'rb').read(1024)
                if path.lower().endswith('.pdf') and b'%PDF' not in head:
                    raise ValueError('not a PDF')
                save({'.pdf': pdf, '.dxf': dxf, '.stl': stl}[os.path.splitext(path)[1].lower()](path), out)
                made += 1
            except Exception as e:  # one bad file must not stop the rest
                bad += 1
                print('no', '/'.join(d.split('/')[-2:]), f['id'], repo or url, str(e)[:120].replace('\n', ' '), sep='\t', flush=True)
    print(f'{made} pictures made, {bad} files gave none')


main()
