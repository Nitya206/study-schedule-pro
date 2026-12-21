set -eu
python3 tide-report.py
python3 refinement-report.py
python3 package-release.py
mkdir -p ../../work/tide-test
unzip -oq ../../outputs/Study-Schedule-Pro.zip -d ../../work/tide-test
unzip -oq ../../outputs/Study-Schedule-App.zip -d ../../work/tide-test
cmp ../../outputs/Study-Schedule-Pro.html ../../work/tide-test/Study-Schedule-Pro/outputs/Study-Schedule-Pro.html
node file-open.cjs ../../work/tide-test/Study-Schedule/Study-Schedule-Pro.html
node gallery-test.cjs ../../work/tide-test/Study-Schedule-Pro/docs/upgrade/future/Gallery.html
node gallery-test.cjs ../../outputs/verification/future/Gallery.html
ls -lh ../../outputs/*.zip
