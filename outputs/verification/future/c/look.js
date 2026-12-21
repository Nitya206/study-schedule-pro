(() => {
  const vista = document.querySelector('#v8Today .vista');
  if (!vista || vista.querySelector('.vision-tide')) return;
  const tide = document.createElement('div');
  tide.className = 'vision-tide';
  tide.setAttribute('aria-hidden', 'true');
  const shell = document.createElement('div');
  shell.className = 'vision-shell';
  const petals = [
    [1, 0], [.91, 19], [.81, 39], [.71, 58], [.61, 84], [.51, 111], [.42, 148]
  ];
  for (const [size, twist] of petals) {
    const petal = document.createElement('div');
    petal.className = 'vision-petal';
    petal.style.setProperty('--size', size);
    petal.style.setProperty('--twist', twist + 'deg');
    shell.append(petal);
  }
  const pearl = document.createElement('div');
  pearl.className = 'vision-pearl';
  shell.append(pearl);
  tide.append(shell);
  vista.append(tide);
})();
