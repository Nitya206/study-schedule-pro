from pathlib import Path
import re,shutil,zipfile
d=Path(__file__).resolve().parent
root=d.parents[1]
out=root/'outputs'
public=out/'verification'
public.mkdir(exist_ok=True)
for pattern in ('refinement/focus/*.png','refinement/focus/dark-474-focus.webm','refinement/*.log','refinement/ratings.md','refinement/before/Study-Schedule-Pro.html','future/Gallery.html','future/screens/*.png','future/walk/*','future/baseline/screens/*.png','future/baseline/walk/*.png','future/baseline/*.md','future/baseline/Study-Schedule-Pro.html','future/film/dark-390*','future/film/*.jpg','future/tests/*.txt','future/tests/check.log','future/tests/film.log','future/tests/reduced.log','future/tests/matrix.log','future/tests/axe-*.log','future/tests/focused.log','future/tests/signatures.log','future/tests/folds.log','future/tests/plots.log','future/tests/logs-final.log','future/tests/focus.log','future/tests/final-speed.log','future/c/*','future/visual/*','future/product/*','future/motion/*','*.md','before/*.png','after/*.png','regression/*','motion/*.webm','motion/metrics.json','motion/reduce.jpg','motion/no-preference.jpg','final-axe-[0-9]*.log','final-matrix.log','baseline.txt','speed.log','check.log','focused.log','motion.log','file-open.log'):
 for f in d.glob(pattern):
  if not f.is_file():continue
  dest=public/f.relative_to(d)
  dest.parent.mkdir(exist_ok=True,parents=True)
  shutil.copyfile(f,dest)
for suite in (d/'focused.log').read_text().splitlines():
 name=suite.split()[0]+'.log'
 shutil.copyfile(d/name,public/name)
for path in re.findall(r'\]\(([^)]+)\)',(public/'REPORT.md').read_text()):
 if not path.startswith('http'):assert (public/path).exists(),path
target=out/'Study-Schedule-Pro.zip'
prefix='Study-Schedule-Pro/'
with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 z.writestr(prefix+'README.txt','Open outputs/Study-Schedule-Pro.html with the companion files beside it.\nSee docs/upgrade/REPORT.md for backup guidance, screenshots and test instructions.\n')
 for pattern in ('docs/upgrade/performance-note.py','docs/upgrade/release-check.sh','docs/upgrade/refinement-report.py','docs/upgrade/final-film.sh','docs/upgrade/tide-report.py','build.py','src/*','outputs/*','outputs/icons/*','docs/upgrade/*.cjs','docs/upgrade/package*.json','docs/upgrade/contracts.d.ts','docs/upgrade/test-wave.sh','docs/upgrade/original.html','docs/upgrade/report.py','docs/upgrade/package-release.py'):
  for f in root.glob(pattern):
   if f.is_file() and not f.name.startswith('.') and f.suffix!='.zip':z.write(f,prefix+str(f.relative_to(root)))
 for f in public.rglob('*'):
  if f.is_file():z.write(f,prefix+'docs/upgrade/'+str(f.relative_to(public)))
with zipfile.ZipFile(target) as z:
 assert not z.testzip()
 assert len(set(z.namelist()))==len(z.namelist())
 print('Archive and report links OK',len(z.namelist()),target.stat().st_size)

with zipfile.ZipFile(out/'Study-Schedule-App.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
 for pattern in ('*','icons/*'):
  for f in out.glob(pattern):
   if f.is_file() and not f.name.startswith('.') and f.suffix!='.zip':
    z.write(f,'Study-Schedule/'+str(f.relative_to(out)))
with zipfile.ZipFile(out/'Study-Schedule-App.zip') as z:
 assert not z.testzip()
 print('App only',len(z.namelist()))
