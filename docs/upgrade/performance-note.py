from pathlib import Path
import re,json
def results(file):
    rows = []
    for line in Path(file).read_text().splitlines():
        values = re.findall(r'(?:load|paint|route): ([\d.]+)',line)
        rows.append(' / '.join(f'{float(v):.1f}' for v in values))
    return ' to '.join(rows)
a=results('refinement/speed.log')
b=Path('../../outputs/Study-Schedule-Pro.html').stat().st_size
c=Path('refinement/before/Study-Schedule-Pro.html').stat().st_size
data=json.loads(Path('refinement/concurrent-motion.log').read_text())
worst=max(x['max'] for x in data)
Path('future/tests/performance.txt').write_text(f"""The recordings include a reload after saving a subject. The observer recorded layout changes during that reload. A [reduced-motion recording during concurrent tests](refinement/concurrent-motion.log) measured a single interval of {worst:.1f} ms. The reduced-motion figures above are from the isolated rerun. Continuous 60 fps on a physical phone remains unverified.

For the Focus refinement alone, [median load / first contentful paint / synchronous route work](refinement/speed.log) changed from {a} ms. HTML size went from 1,608,590 bytes for the clean build to {c:,} for the initial redesign and {b:,} for the current version. The app archive also carries the offline companion files. The HTML still includes the original styling along with the redesign. Size reduction was deferred as requested.
""")
