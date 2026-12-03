(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const print = matchMedia('print');

  for (const figure of document.querySelectorAll('[data-network-overview]')) {
    const drawing = figure.querySelector('.network-drawing');
    const overlay = figure.querySelector('.network-overlay');
    const tasks = [...figure.querySelectorAll('[data-task]')];
    if (!drawing || !overlay || tasks.length !== 2) continue;
    const wires = new Map([...overlay.querySelectorAll('[data-wire]')].map(node => [node.dataset.wire, node]));
    const fibres = new Map([...overlay.querySelectorAll('[data-fibres]')].map(node => [node.dataset.fibres, node]));
    const evidenceWave = overlay.querySelector('[data-evidence-signal]');
    const point = p => p.x.toFixed(2) + ' ' + p.y.toFixed(2);
    const line = path => path.map((p, i) => (i ? 'L' : 'M') + point(p)).join(' ');
    const wire = (name, points) => wires.get(name).setAttribute('d', line(points));

    // Each taper widens from a data vector (or score vector) to the whole node column.
    function ribbon(name, tip, nodes, direction, stacked) {
      function curve(from, to) {
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const bend = Math.min(18, Math.abs(dx) * .43);
        return {
          from, to,
          a: stacked ? { x: from.x, y: from.y + dy * .54 } : { x: from.x + dx * .55, y: from.y },
          b: stacked ? { x: to.x - direction * bend, y: to.y } : { x: to.x - dx * .28, y: to.y },
        };
      }
      function cubic(c, backwards) {
        return 'C' + (backwards ? [c.b, c.a, c.from] : [c.a, c.b, c.to]).map(point).join(' ');
      }
      const lip = 2.3;
      const topLip = stacked ? { x: tip.x + direction * lip, y: tip.y } : { x: tip.x, y: tip.y - lip };
      const bottomLip = stacked ? { x: tip.x - direction * lip, y: tip.y } : { x: tip.x, y: tip.y + lip };
      const top = curve(topLip, { x: nodes[0].x, y: nodes[0].y - 2 });
      const bottom = curve(bottomLip, { x: nodes[2].x, y: nodes[2].y + 2 });
      wires.get(name).setAttribute('d', 'M' + point(top.from) + cubic(top, false) + 'L' + point(bottom.to) + cubic(bottom, true) + 'Z');
      const reverse = direction < 0;
      for (const [i, path] of Array.from(fibres.get(name).children).entries()) {
        const c = curve(tip, nodes[i]);
        path.setAttribute('d', 'M' + point(reverse ? c.to : c.from) + cubic(c, reverse));
      }
    }

    function draw() {
      const bounds = overlay.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      overlay.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);
      const center = node => {
        const rect = node.getBoundingClientRect();
        return { x: rect.left + rect.width / 2 - bounds.left, y: rect.top + rect.height / 2 - bounds.top };
      };
      for (const task of tasks) {
        const graph = task.querySelector('.network-graph');
        const matrix = graph.getScreenCTM();
        if (!matrix) continue;
        function vertex(x, y) {
          const p = graph.createSVGPoint();
          p.x = x; p.y = y;
          const transformed = p.matrixTransform(matrix);
          return { x: transformed.x - bounds.left, y: transformed.y - bounds.top };
        }
        const key = task.dataset.task;
        const stacked = task.querySelector('.network-result').getBoundingClientRect().bottom <= graph.getBoundingClientRect().top;
        const levels = [11, 38, 65];
        ribbon(key + '-in', center(task.querySelector('[data-source-port]')), levels.map(y => vertex(13, y)), 1, stacked);
        ribbon(key + '-out', center(task.querySelector('[data-result-port]')), levels.map(y => vertex(387, y)), -1, stacked);
        if (key !== 'mnist') continue;

        const left = vertex(140, 70), right = vertex(260, 70);
        const y = Math.max(left.y, right.y) + 9;
        wire('hidden-bracket', [left, {x: left.x, y}, {x: right.x, y}, right]);
        const mid = (left.x + right.x) / 2;
        const typePin = center(figure.querySelector('[data-type-pin]'));
        const turn = Math.min(y + 12, (y + typePin.y) / 2);
        wire('hidden-leader', [{x: mid, y}, {x: mid, y: turn}, {x: typePin.x, y: turn}, typePin]);

        const back = center(figure.querySelector('[data-reverse-port]'));
        const queryPin = center(figure.querySelector('[data-query-pin]'));
        const route = stacked
          ? [back, {x: bounds.width - 4, y: back.y}, {x: bounds.width - 4, y: queryPin.y}, queryPin]
          : [back, {x: back.x, y: (back.y + queryPin.y) / 2}, {x: queryPin.x, y: (back.y + queryPin.y) / 2}, queryPin];
        wire('reverse-leader', route);
        evidenceWave.setAttribute('d', line(route));
      }
    }

    const animations = [];
    const period = 8890;
    // A shared timeline brings each full layer up as the preceding nine connections arrive.
    function schedule(node, frames, start, length) {
      const first = { ...frames[0], offset: 0 };
      const last = { ...frames[frames.length - 1], offset: 1 };
      const span = frames.map((frame, i) => ({
        ...frame,
        offset: (start + (frame.offset ?? i / (frames.length - 1)) * length) / period,
      }));
      const animation = node.animate([first, ...span, last], {duration: period, iterations: Infinity, easing: 'linear'});
      animation.pause();
      animations.push(animation);
    }

    function wave(node, start, length, reverse = false) {
      schedule(node, [
        {strokeDashoffset: reverse ? '-100' : '24', opacity: 0},
        {offset: .12, opacity: .95},
        {offset: .86, opacity: .95},
        {strokeDashoffset: reverse ? '24' : '-100', opacity: 0},
      ], start, length);
    }

    function pulse(node, start, color) {
      const original = getComputedStyle(node).fill;
      schedule(node, [
        {fill: original, strokeWidth: 1.25},
        {offset: .38, fill: color, strokeWidth: 1.7},
        {fill: original, strokeWidth: 1.25},
      ], start, 390);
    }

    function makeTimeline() {
      for (const [i, task] of tasks.entries()) {
        const base = 80 + i * 2280;
        const key = task.dataset.task;
        const layers = [...task.querySelectorAll('[data-neuron-layer]')];
        wave(fibres.get(key + '-in'), base, 410);
        for (const stage of task.querySelectorAll('[data-wave-stage]')) {
          wave(stage, base + 355 + Number(stage.dataset.waveStage) * 355, 390);
        }
        layers.forEach((group, j) => pulse(group, base + 275 + j * 355, '#e3ae7e'));
        wave(fibres.get(key + '-out'), base + 1410, 420);
        const panel = task.querySelector('.network-result');
        const backgroundColor = getComputedStyle(panel).backgroundColor;
        schedule(panel, [{backgroundColor}, {backgroundColor: '#ffe2bc'}, {backgroundColor}], base + 1720, 490);
      }

      const mnist = tasks.find(task => task.dataset.task === 'mnist');
      const reverseStart = 4690;
      const reverseLayers = [...mnist.querySelectorAll('[data-neuron-layer]')];
      // Query one output unit. Only three incoming edges leave this unit in reverse;
      // downstream hidden projections then involve all nine visible connections.
      pulse(reverseLayers[3].children[1], reverseStart, '#d9a197');
      for (const stage of mnist.querySelectorAll('[data-reverse-stage]')) {
        const step = 2 - Number(stage.dataset.reverseStage);
        wave(stage, reverseStart + 190 + step * 355, 390, true);
      }
      for (let j = 2; j >= 0; j--) pulse(reverseLayers[j], reverseStart + 470 + (2 - j) * 355, '#e1b3a6');
      wave(evidenceWave, reverseStart + 1490, 430);
      const query = figure.querySelector('.network-query');
      const borderColor = getComputedStyle(query).borderTopColor;
      schedule(query, [{borderColor}, {borderColor: '#bb8975'}, {borderColor}], reverseStart + 1800, 480);
    }

    let inView = false;
    let printing = false;
    function sync() {
      if (reduced.matches || print.matches || printing) {
        while (animations.length) animations.pop().cancel();
        return;
      }
      const active = inView && !document.hidden;
      if (active && !animations.length) makeTimeline();
      for (const animation of animations) {
        if (active) animation.play();
        else animation.pause();
      }
    }

    draw();
    if ('ResizeObserver' in window) {
      const resize = new ResizeObserver(draw);
      resize.observe(drawing);
      for (const task of tasks) resize.observe(task);
    } else {
      window.addEventListener('resize', draw, { passive: true });
    }
    document.fonts?.ready.then(draw);
    if (typeof Element.prototype.animate !== 'function') continue;

    if ('IntersectionObserver' in window) {
      const visibility = new IntersectionObserver(entries => {
        inView = entries.some(entry => entry.isIntersecting && entry.intersectionRatio > 0);
        sync();
      }, {threshold: [0, .01]});
      visibility.observe(figure);
    } else {
      const checkViewport = () => {
        const rect = figure.getBoundingClientRect();
        inView = rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
        sync();
      };
      window.addEventListener('scroll', checkViewport, {passive: true});
      window.addEventListener('resize', checkViewport, {passive: true});
      checkViewport();
    }
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    print.addEventListener('change', sync);
    window.addEventListener('beforeprint', () => { printing = true; sync(); });
    window.addEventListener('afterprint', () => { printing = false; sync(); });
  }
})();
