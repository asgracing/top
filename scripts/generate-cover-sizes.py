"""Smaller WebP versions of large pictures, so that a page loads the size it shows.

python scripts/generate-cover-sizes.py [folder with full track covers]
Track covers: assets/v2-light/tracks/<track>.webp -> <track>-640.webp and <track>-960.webp.
Some full covers are served from the VPS and are not in this repository: pass a folder that has all of them.
News and community pictures: <picture>.png or .jpg -> <picture>-640.webp and <picture>-1280.webp next to it.
"""
from pathlib import Path
import json
import sys
from PIL import Image

root = Path(__file__).resolve().parents[1]
covers = root / 'assets/v2-light/tracks'
full = Path(sys.argv[1]) if len(sys.argv) > 1 else covers
small = ('-640', '-960', '-1280')

jobs = [(source, covers, (640, 960)) for source in sorted(full.glob('*.webp')) if not source.stem.endswith(small)]
jobs += [(source, source.parent, (640, 1280)) for source in sorted((root / 'news-content/images').glob('*/*'))
         if source.suffix in ('.png', '.jpg')]
jobs += [(root / 'community' / name, root / 'community', (1280,)) for name in ('newserv1.png', 'newserv2.png')]

report = []
for source, folder, widths in jobs:
    with Image.open(source) as original:
        for width in widths:
            image = original.convert('RGB')
            # A picture is never enlarged: the file name is the upper limit of its width.
            image.thumbnail((width, width * 4), Image.Resampling.LANCZOS)
            target = folder / f'{source.stem}-{width}.webp'
            image.save(target, 'WEBP', quality=80, method=6)
            report.append({'path': target.relative_to(root).as_posix(), 'bytes': target.stat().st_size,
                           'was': source.stat().st_size, 'width': image.width, 'height': image.height})
print(json.dumps({'files': len(report), 'bytes': sum(r['bytes'] for r in report), 'details': report}, indent=1))
