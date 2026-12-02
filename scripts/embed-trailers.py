"""Build the all-in-one Origin file: dist/index.html with every trailer in public/trailers embedded as base64.
Usage: npm run build && python3 scripts/embed-trailers.py   ->  dist/origin-all-in-one.html"""
import base64, glob, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
html = open(os.path.join(root, 'dist', 'index.html'), encoding='utf-8').read()
tags = []
for f in sorted(glob.glob(os.path.join(root, 'public', 'trailers', '*.mp4'))):
    fid = os.path.splitext(os.path.basename(f))[0]
    tags.append(f'<script type="text/plain" id="clip-{fid}">' + base64.b64encode(open(f, 'rb').read()).decode('ascii') + '</script>')
    print('embedded', fid, os.path.getsize(f) // 1024, 'KB')
i = html.rfind('</body>')
out = html[:i] + '\n'.join(tags) + html[i:] if i >= 0 else html + '\n'.join(tags)
dst = os.path.join(root, 'dist', 'origin-all-in-one.html')
open(dst, 'w', encoding='utf-8').write(out)
print(dst, os.path.getsize(dst) // (1024 * 1024), 'MB')
