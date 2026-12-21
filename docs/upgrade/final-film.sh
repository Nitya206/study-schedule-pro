set -e
node film.cjs >future/tests/film.log
REDUCE=1 node film.cjs >future/tests/reduced.log
for f in dark-390 dark-390-reduced; do
ffmpeg -loglevel error -y -i future/film/$f.webm -vf 'fps=1,scale=130:-1,tile=8x6' -frames:v 1 future/film/$f.jpg
done
node compare.cjs >future/tests/final-speed.log
