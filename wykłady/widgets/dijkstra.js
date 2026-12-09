/* Dijkstra w środowisku z nieujemnymi kosztami. Historia służy tylko wizualizacji. */
(() => {
  "use strict";

  const move = (to, cost) => ({name: `do ${to}`, to, cost});
  const GRAPH = {
    start: "s0", goal: "t", states: ["s0", "a", "b", "c", "d", "e", "t"],
    actions: {
      s0: [move("a", 8), move("b", 2), move("c", 6)],
      a: [move("e", 2)],
      b: [move("a", 3), move("c", 1), move("d", 9)],
      c: [move("a", 1), move("d", 6), move("t", 12)],
      d: [move("e", 0), move("t", 5)],
      e: [move("a", 1), move("t", 2)], t: []
    }
  };

  function pathTo(nodes, id) {
    const path = [];
    for (let at = id; at !== null; at = nodes[at].parent) path.push(at);
    return path.reverse();
  }

  function predecessorPath(previous, target) {
    if (!Object.hasOwn(previous, target)) return [];
    const path = [], seen = new Set();
    for (let at = target; at !== null; at = previous[at]?.[0] ?? null) {
      if (seen.has(at)) throw new Error("Cykl w zapisanych poprzednikach.");
      seen.add(at);
      path.push(at);
    }
    return path.reverse();
  }

  const costTo = (distances, state) => distances[state] ?? Infinity;

  function createTrace(graph = GRAPH) {
    const states = new Set(graph.states);
    if (states.size !== graph.states.length || !states.has(graph.start)
      || !states.has(graph.goal)) throw new RangeError("Niepoprawny zbiór stanów lub stan docelowy.");
    for (const state of graph.states) {
      if (!Array.isArray(graph.actions[state])) throw new RangeError("Brak listy działań.");
      for (const action of graph.actions[state]) {
        if (!states.has(action.to) || !Number.isFinite(action.cost) || action.cost < 0)
          throw new RangeError("Działania muszą prowadzić do stanów grafu i mieć nieujemne, skończone koszty.");
      }
    }
    const distances = {[graph.start]: 0};
    const previous = {[graph.start]: null}, best = {[graph.start]: 0};
    const nodes = [{id: 0, state: graph.start, cost: 0, parent: null, depth: 0, action: null}];
    const queue = [0], settled = new Set(), statuses = {0: "queued"}, frames = [];
    let current = null, solution = null, examined = 0, improvements = 0, popped = 0, skipped = 0, maxQueue = 1;
    const record = (kind, detail = {}) => {
      maxQueue = Math.max(maxQueue, queue.length);
      frames.push({kind, current, examined, improvements, popped, skipped, maxQueue,
        distances: {...distances}, previous: {...previous}, best: {...best},
        queue: [...queue], settled: [...settled], statuses: {...statuses}, nodeCount: nodes.length,
        ...detail});
    };
    record("start");
    while (queue.length) {
      current = queue.shift();
      const node = nodes[current], u = node.state;
      popped++;
      if (settled.has(u)) {
        statuses[current] = "skipped";
        skipped++;
        record("stale");
        current = null;
        continue;
      }
      settled.add(u);
      statuses[current] = "current";
      record("visit");
      if (u === graph.goal) {
        solution = u;
        break;
      }
      for (const action of graph.actions[u]) {
        examined++;
        const v = action.to, edge = {from: u, to: v, cost: action.cost, action: action.name};
        if (settled.has(v)) {
          record("settled", {edge});
          continue;
        }
        const candidate = distances[u] + action.cost, oldDistance = costTo(distances, v);
        if (candidate < oldDistance) {
          distances[v] = candidate;
          previous[v] = [u, action];
          const child = {id: nodes.length, state: v, cost: candidate,
            parent: current, depth: node.depth + 1, action: action.name};
          nodes.push(child);
          best[v] = child.id;
          statuses[child.id] = "queued";
          queue.push(child.id);
          // Posortowana lista pokazuje abstrakcyjną kolejkę; remis rozstrzyga czas dodania.
          queue.sort((a, b) => nodes[a].cost - nodes[b].cost || a - b);
          improvements++;
          record("improve", {edge, candidate, oldDistance, added: child.id});
        } else record("unchanged", {edge, candidate});
      }
      statuses[current] = "expanded";
      record("expanded");
      current = null;
    }
    record("done", {solution, solutionPath: solution === null ? [] : predecessorPath(previous, solution)});
    return {graph, nodes, frames};
  }

  function layoutTree(nodes) {
    const children = nodes.map(() => []), positions = new Map();
    nodes.forEach(node => { if (node.parent !== null) children[node.parent].push(node.id); });
    let slot = 0;
    const place = id => {
      const xs = children[id].map(place);
      const x = xs.length ? (xs[0] + xs.at(-1)) / 2 : 29 + slot++ * 58;
      positions.set(id, {x, y: 29 + nodes[id].depth * 70});
      return x;
    };
    place(0);
    return {positions, width: Math.max(230, slot * 58), height: 65 + Math.max(...nodes.map(n => n.depth)) * 70};
  }

  const api = {GRAPH, createTrace, pathTo, predecessorPath, layoutTree};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  const SVG = "http://www.w3.org/2000/svg";
  const POINTS = {s0: [36, 152], a: [240, 68], b: [130, 252], c: [240, 252],
    d: [350, 252], e: [350, 68], t: [460, 152]};
  const CURVES = {"s0:a": [115, 30], "s0:c": [137, 153], "b:d": [240, 365],
    "c:t": [329, 156], "e:a": [295, 6]};
  const COST_POSITIONS = {"s0:a": [123, 65], "s0:b": [64, 213], "s0:c": [133, 179],
    "b:a": [173, 151], "b:c": [185, 240], "b:d": [244, 323], "c:a": [225, 158],
    "c:d": [295, 240], "c:t": [306, 192], "a:e": [295, 58], "d:e": [367, 153],
    "d:t": [414, 215], "e:a": [295, 22], "e:t": [415, 99]};
  const label = state => ({s0: "s₀"}[state] || state);
  const number = value => value === Infinity ? "∞" : String(value);
  const polishPlurals = new Intl.PluralRules("pl");
  function countLabel(count, forms) {
    return `${count} ${forms[polishPlurals.select(count)]}`;
  }
  function element(name, attrs = {}, text, svg = false) {
    const node = svg ? document.createElementNS(SVG, name) : document.createElement(name);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const svgElement = (name, attrs, text) => element(name, attrs, text, true);
  function stateLabel(state, attrs = {}, svg = false) {
    const node = element(svg ? "text" : "span", {...attrs,
      class: `graph-dfs__vertex-name${attrs.class ? ` ${attrs.class}` : ""}`}, undefined, svg);
    node.append(element(svg ? "tspan" : "i", svg ? {"font-style": "italic"} : {},
      state === "s0" ? "s" : state, svg));
    if (state === "s0") node.append(element(svg ? "tspan" : "sub",
      svg ? {"font-size": "60%", dy: 3} : {}, "0", svg));
    return node;
  }

  function initialize(root, widgetIndex) {
    if (root.dataset.ready) return;
    root.dataset.ready = "true";
    const get = name => root.querySelector(`[data-dijkstra-${name}]`);
    const button = name => root.querySelector(`[data-dijkstra-action="${name}"]`);
    const trace = createTrace(), layout = layoutTree(trace.nodes);
    const graphSvg = get("graph"), treeSvg = get("tree"), treeScroll = get("tree-scroll");
    const slider = get("slider"), target = get("target"), markerPrefix = `dijkstra-${widgetIndex}`;
    let index = 0, timer = null;
    GRAPH.states.forEach(state => target.append(element("option", {value: state}, label(state))));
    target.value = GRAPH.goal;
    slider.max = String(trace.frames.length - 1);

    function stop() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      button("play").textContent = "Odtwarzaj";
      button("play").setAttribute("aria-pressed", "false");
    }
    function message(frame, format = label) {
      const current = frame.current === null ? null : trace.nodes[frame.current];
      if (frame.kind === "start") return `Znamy pustą drogę do ${format("s0")} o koszcie 0. Zapisujemy tylko d[${format("s0")}] = 0 i dodajemy wpis (${format("s0")}, 0). Dla pozostałych stanów nie ma jeszcze wpisów w d; traktujemy ich brak jak ∞.`;
      if (frame.kind === "visit") return current.state === GRAPH.goal
        ? `Pobieramy (${format(current.state)}, ${current.cost}) i odwiedzamy cel. Koszt d[${format(current.state)}] = ${current.cost} jest już najmniejszy możliwy. Kończymy bez rozwijania celu.`
        : `Pobieramy (${format(current.state)}, ${current.cost}), wpis o najmniejszym priorytecie. Odwiedzamy ${format(current.state)} i rozwijamy ten stan: przeglądamy jego działania.`;
      if (frame.kind === "stale") return `Pobieramy starszy wpis (${format(current.state)}, ${current.cost}). Stan ${format(current.state)} został już odwiedzony przy d[${format(current.state)}] = ${frame.distances[current.state]}. Pomijamy wpis; nie rozwijamy tego stanu ponownie.`;
      if (frame.kind === "expanded") return `Zakończyliśmy rozwijanie ${format(current.state)}. Wszystkie jego działania zostały przejrzane. Wracamy do pobierania z kolejki.`;
      if (frame.kind === "done") return frame.solution === null
        ? `Kolejka jest pusta. Droga do celu ${format(GRAPH.goal)} nie istnieje.`
        : `Zakończyliśmy po pobraniu celu ${format(frame.solution)}. Odtwarzamy z poprzedników najtańszą drogę o koszcie ${frame.distances[frame.solution]}. ${frame.queue.length ? "W kolejce pozostały wpisy; nie musimy ich już rozpatrywać." : ""}`;
      const edge = frame.edge, from = format(edge.from), to = format(edge.to);
      if (frame.kind === "settled") return `Sprawdzamy działanie ${from} → ${to} o koszcie ${edge.cost}. Stan ${to} jest już odwiedzony, więc d[${to}] i p[${to}] nie zmieniamy.`;
      const calculation = `${frame.distances[edge.from]} + ${edge.cost} = ${frame.candidate}`;
      if (frame.kind === "unchanged") return `Droga przez ${from} do ${to} ma koszt ${calculation}. Nie poprawia d[${to}] = ${frame.distances[edge.to]}. Pozostawiamy d[${to}] i p[${to}] bez zmian.`;
      const first = frame.oldDistance === Infinity;
      return `${first ? "Odkrywamy" : "Ponownie odkrywamy"} ${to}: droga przez ${from} ma koszt ${calculation}. Zmieniamy d[${to}]: ${number(frame.oldDistance)} → ${frame.candidate}, zapisujemy p[${to}] = (${from}, ${edge.action}) i dodajemy (${to}, ${frame.candidate}).${first ? "" : " Starszy wpis pozostaje w kolejce."}`;
    }

    function markerDefs() {
      const defs = svgElement("defs");
      ["normal", "path", "current"].forEach(type => {
        const marker = svgElement("marker", {id: `${markerPrefix}-${type}`, markerWidth: 8,
          markerHeight: 8, refX: 7, refY: 4, orient: "auto", markerUnits: "userSpaceOnUse"});
        marker.append(svgElement("path", {d: "M0,0 L8,4 L0,8 Z", class: `dijkstra__arrow--${type}`}));
        defs.append(marker);
      });
      return defs;
    }

    function drawGraph(frame, path) {
      graphSvg.replaceChildren(markerDefs());
      const visited = new Set(frame.settled), onPath = new Set(path);
      const pathEdges = new Set(path.slice(1).map((state, i) => `${path[i]}:${state}`));
      const currentState = frame.current === null || frame.kind === "stale" ? null : trace.nodes[frame.current].state;
      for (const from of GRAPH.states) for (const action of GRAPH.actions[from]) {
        const to = action.to, key = `${from}:${to}`, control = CURVES[key];
        const [x1, y1] = POINTS[from], [x2, y2] = POINTS[to];
        const startDx = (control?.[0] ?? x2) - x1, startDy = (control?.[1] ?? y2) - y1;
        const endDx = x2 - (control?.[0] ?? x1), endDy = y2 - (control?.[1] ?? y1);
        const startLength = Math.hypot(startDx, startDy), endLength = Math.hypot(endDx, endDy);
        const sx = x1 + 30 * startDx / startLength, sy = y1 + 30 * startDy / startLength;
        const ex = x2 - 34 * endDx / endLength, ey = y2 - 34 * endDy / endLength;
        const active = frame.edge?.from === from && frame.edge.to === to;
        const type = active ? "current" : pathEdges.has(key) ? "path" : "normal";
        const d = control ? `M${sx},${sy} Q${control[0]},${control[1]} ${ex},${ey}` : `M${sx},${sy} L${ex},${ey}`;
        graphSvg.append(svgElement("path", {d, class: `dijkstra__edge is-${type}`,
          "marker-end": `url(#${markerPrefix}-${type})`, "data-edge": key}));
        const [cx, cy] = COST_POSITIONS[key];
        graphSvg.append(svgElement("text", {x: cx, y: cy, "text-anchor": "middle",
          class: `dijkstra__weight${active ? " is-current" : ""}`}, String(action.cost)));
      }
      GRAPH.states.forEach(state => {
        let cls = costTo(frame.distances, state) < Infinity ? " is-active" : " is-undiscovered";
        if (visited.has(state)) cls = " is-discovered";
        if (onPath.has(state) && !visited.has(state)) cls += " is-path";
        if (currentState === state) cls += " is-current";
        const group = svgElement("g", {class: `graph-dfs__state dijkstra__state${cls}`,
          transform: `translate(${POINTS[state].join(" ")})`, "data-state": state});
        group.append(svgElement("title", {}, `${label(state)}: d = ${number(costTo(frame.distances, state))}`));
        group.append(svgElement("circle", {r: 29}));
        if (state === GRAPH.goal) group.append(svgElement("circle", {r: 33, class: "graph-dfs__goal-ring"}));
        const value = stateLabel(state, {y: 5, "text-anchor": "middle"}, true);
        value.append(svgElement("tspan", {"font-style": "normal", dy: state === "s0" ? -3 : 0}, `: ${number(costTo(frame.distances, state))}`));
        group.append(value);
        graphSvg.append(group);
      });
    }

    function drawTree(frame) {
      const bestNode = frame.best[target.value];
      const path = new Set(bestNode === undefined ? [] : pathTo(trace.nodes, bestNode));
      const visible = trace.nodes.slice(0, frame.nodeCount);
      treeSvg.replaceChildren();
      treeSvg.setAttribute("viewBox", `0 0 ${layout.width} ${layout.height}`);
      treeSvg.style.width = `${layout.width}px`;
      const edges = svgElement("g", {"aria-hidden": "true"}), nodes = svgElement("g");
      visible.forEach(node => {
        const p = layout.positions.get(node.id);
        if (node.parent !== null) {
          const parent = layout.positions.get(node.parent);
          edges.append(svgElement("path", {d: `M${parent.x},${parent.y+25} C${parent.x},${parent.y+35} ${p.x},${p.y-35} ${p.x},${p.y-25}`,
            class: `dijkstra__tree-edge${path.has(node.id) ? " is-path" : ""}`}));
        }
        const status = frame.statuses[node.id];
        const old = node.cost > frame.distances[node.state];
        let cls = status === "queued" ? " is-active" : status === "current" ? " is-current" : " is-finished";
        if (old) cls += " is-old";
        if (path.has(node.id) && status === "queued") cls += " is-path";
        const group = svgElement("g", {class: `graph-dfs__tree-node dijkstra__tree-node${cls}`,
          transform: `translate(${p.x} ${p.y})`, "data-node": node.id, "data-state": node.state,
          role: "img", "aria-label": `${pathTo(trace.nodes, node.id).map(id => label(trace.nodes[id].state)).join(" → ")}; koszt ${node.cost}${old ? "; starszy wpis" : ""}`});
        group.append(svgElement("title", {}, group.getAttribute("aria-label")));
        group.append(svgElement("circle", {r: 24}));
        const value = stateLabel(node.state, {y: 5, "text-anchor": "middle"}, true);
        value.append(svgElement("tspan", {"font-style": "normal", dy: node.state === "s0" ? -3 : 0}, `: ${node.cost}`));
        group.append(value);
        nodes.append(group);
      });
      treeSvg.append(edges, nodes);
    }

    function drawQueue(frame) {
      const list = get("queue");
      list.replaceChildren();
      frame.queue.forEach((id, i) => {
        const node = trace.nodes[id], old = node.cost > frame.distances[node.state];
        const row = element("li", {class: `dijkstra__entry${i === 0 ? " is-next" : ""}${old ? " is-old" : ""}`,
          "data-node": id, "data-state": node.state, "data-cost": node.cost});
        const pair = element("span", {class: "dijkstra__pair"});
        pair.append("(", stateLabel(node.state), `, ${node.cost})`);
        row.append(pair, element("span", {class: "dijkstra__entry-note"}, old ? "starszy wpis" : i === 0 ? "minimum" : ""));
        list.append(row);
      });
      get("queue-count").textContent = countLabel(frame.queue.length, {
        one: "wpis", few: "wpisy", many: "wpisów"
      });
      get("queue-empty").hidden = frame.queue.length > 0;
    }

    function drawMemory(frame, path) {
      const table = get("table"), visited = new Set(frame.settled);
      table.replaceChildren();
      GRAPH.states.forEach(state => {
        const improved = frame.kind === "improve" && frame.edge.to === state;
        const current = frame.current !== null && frame.kind !== "stale" && trace.nodes[frame.current].state === state;
        const row = element("tr", {"data-state": state, class: `${current ? "is-current" : ""}${improved ? " is-improved" : ""}`});
        const name = element("th", {scope: "row"});
        name.append(stateLabel(state));
        const distance = element("td", {class: "dijkstra__distance-cell", "data-distance": number(costTo(frame.distances, state))});
        if (improved) distance.append(element("span", {class: "dijkstra__old-distance"}, `${number(frame.oldDistance)} → `));
        distance.append(element("strong", {}, number(costTo(frame.distances, state))));
        const parent = element("td");
        if (frame.previous[state]) {
          const [u, action] = frame.previous[state];
          parent.append("(", stateLabel(u), `, ${action.name})`);
        }
        else parent.textContent = "—";
        const status = visited.has(state) ? "odwiedzony" : costTo(frame.distances, state) < Infinity ? "odkryty" : "nieodkryty";
        row.append(name, distance, parent, element("td", {class: `dijkstra__state-status is-${status}`}, status));
        table.append(row);
      });
      get("settled-count").textContent = `odwiedzone: ${frame.settled.length} / ${GRAPH.states.length}`;
      const route = get("route");
      route.replaceChildren();
      if (!path.length) route.textContent = "Nie odkryliśmy jeszcze drogi do tego stanu.";
      else path.forEach((state, i) => route.append(...(i ? [" → ", stateLabel(state)] : [stateLabel(state)])));
      get("route-cost").textContent = !path.length ? "d = ∞" : `Koszt drogi: ${frame.distances[target.value]}${visited.has(target.value) ? " · stan odwiedzony" : " · najlepsza dotąd odkryta"}`;
      const frontier = get("frontier");
      frontier.replaceChildren(element("strong", {}, "Brzeg B: "));
      const states = GRAPH.states.filter(state => !visited.has(state) && costTo(frame.distances, state) < Infinity);
      if (!states.length) frontier.append("∅");
      else states.forEach((state, i) => frontier.append(...(i ? [", ", stateLabel(state)] : [stateLabel(state)])));
    }

    function followCurrent() {
      const frame = trace.frames[index];
      const id = frame.added ?? frame.current ?? (frame.kind === "done" ? frame.best[target.value] : undefined);
      if (id === null || id === undefined) return;
      const p = layout.positions.get(id);
      const top = treeScroll.scrollTop, bottom = top + treeScroll.clientHeight;
      if (p.y + 44 > bottom) treeScroll.scrollTop = p.y + 52 - treeScroll.clientHeight;
      else if (p.y - 28 < top) treeScroll.scrollTop = Math.max(0, p.y - 36);
      const left = treeScroll.scrollLeft, right = left + treeScroll.clientWidth;
      if (p.x + 30 > right) treeScroll.scrollLeft = p.x + 38 - treeScroll.clientWidth;
      else if (p.x - 30 < left) treeScroll.scrollLeft = Math.max(0, p.x - 38);
    }

    function render() {
      const frame = trace.frames[index], last = trace.frames.length - 1;
      const path = predecessorPath(frame.previous, target.value);
      drawGraph(frame, path);
      drawTree(frame);
      drawQueue(frame);
      drawMemory(frame, path);
      get("status").innerHTML = message(frame, state => stateLabel(state).outerHTML);
      get("tree-count").textContent = countLabel(frame.nodeCount, {
        one: "węzeł", few: "węzły", many: "węzłów"
      });
      get("metrics").textContent = `Przejrzane działania: ${frame.examined} · Aktualizacje kosztów: ${frame.improvements} · Pominięte starsze wpisy: ${frame.skipped} · Maks. wpisów w kolejce: ${frame.maxQueue}`;
      get("step").textContent = `Krok ${index} / ${last}`;
      slider.value = String(index);
      button("previous").disabled = index === 0;
      button("reset").disabled = index === 0;
      ["next", "play", "finish"].forEach(name => button(name).disabled = index === last);
      followCurrent();
    }
    function seek(next) {
      stop();
      index = Math.max(0, Math.min(trace.frames.length - 1, next));
      treeScroll.scrollTop = 0;
      treeScroll.scrollLeft = 0;
      render();
    }
    button("previous").addEventListener("click", () => seek(index - 1));
    button("next").addEventListener("click", () => seek(index + 1));
    button("reset").addEventListener("click", () => seek(0));
    button("finish").addEventListener("click", () => seek(trace.frames.length - 1));
    slider.addEventListener("input", () => seek(Number(slider.value)));
    target.addEventListener("change", () => render());
    button("play").addEventListener("click", () => {
      if (timer !== null) { stop(); return; }
      button("play").textContent = "Pauza";
      button("play").setAttribute("aria-pressed", "true");
      timer = setInterval(() => {
        if (index < trace.frames.length - 1) { index++; render(); }
        if (index === trace.frames.length - 1) stop();
      }, 1300);
    });
    function expand(value) {
      root.classList.toggle("is-expanded", value);
      button("expand").textContent = value ? "Zwiń" : "Powiększ";
      button("expand").setAttribute("aria-expanded", String(value));
      followCurrent();
    }
    button("expand").addEventListener("click", () => expand(!root.classList.contains("is-expanded")));
    root.addEventListener("keydown", event => {
      if (event.key === "Escape" && root.classList.contains("is-expanded")) {
        expand(false);
        button("expand").focus();
      }
      if (event.target.matches("input, select, textarea, button")) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        seek(index + (event.key === "ArrowLeft" ? -1 : 1));
      }
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
    render();
    new ResizeObserver(followCurrent).observe(treeScroll);
  }
  function start() { document.querySelectorAll("[data-dijkstra]").forEach(initialize); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, {once: true});
  else start();
})();
