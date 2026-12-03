/* Trzy wersje DFS ze stosem wpisów. Pełna historia służy wyłącznie wizualizacji. */
(() => {
  "use strict";

  const GRAPH = {
    start: "s0", goals: ["g"],
    states: ["s0", "u", "v", "a", "b", "c", "d", "g"],
    actions: {s0: ["u", "v", "d"], u: ["a"], v: ["a"],
      a: ["b"], b: ["c"], c: ["a"], d: ["g"], g: []}
  };
  const MODES = {
    basic: "DFS",
    cycle: "DFS z odcinaniem cykli",
    global: "DFS bez powtarzania stanów"
  };

  function pathTo(nodes, id) {
    const path = [];
    for (let current = id; current !== null; current = nodes[current].parent) path.push(current);
    return path.reverse();
  }

  function createTrace(mode = "cycle", graph = GRAPH, maxActions = mode === "basic" ? 12 : Infinity) {
    if (!Object.hasOwn(MODES, mode)) throw new RangeError("Nieznana wersja DFS.");
    if (maxActions !== Infinity && (!Number.isInteger(maxActions) || maxActions < 1)) throw new RangeError("Limit pokazu musi być dodatni.");
    const goals = new Set(graph.goals);
    const nodes = [{id: 0, state: graph.start, parent: null, depth: 0}];
    // Odwrócone listy pozwalają brać kolejne działania przez pop(), bez przesuwania tablicy.
    const makeEntry = node => ({node: node.id, remaining: [...graph.actions[node.state]].reverse()});
    const stack = [makeEntry(nodes[0])];
    const memory = mode === "basic" ? null : new Set([graph.start]);
    const statuses = {0: "current"}, frames = [];
    let current = 0, examined = 0, skipped = 0, backtracks = 0, maxStack = 1, solution = null;
    const record = (kind, detail = {}) => {
      maxStack = Math.max(maxStack, stack.length);
      frames.push({kind, current, examined, skipped, backtracks, maxStack, solution,
        discovered: nodes.length, statuses: {...statuses}, memory: memory ? [...memory] : [],
        stack: stack.map(entry => ({node: entry.node, remaining: [...entry.remaining].reverse()})),
        ...detail});
    };
    record("start");
    while (stack.length) {
      const entry = stack.at(-1), node = nodes[entry.node];
      current = entry.node;
      if (goals.has(node.state)) {
        solution = current;
        statuses[current] = "goal";
        record("goal");
        break;
      }
      if (!entry.remaining.length) {
        const removed = stack.pop().node;
        statuses[removed] = "finished";
        if (mode === "cycle") memory.delete(node.state);
        backtracks++;
        current = stack.at(-1)?.node ?? null;
        if (current !== null) statuses[current] = "current";
        record("backtrack", {removed});
        continue;
      }
      // Ograniczamy długość animacji, nie zmieniamy warunku odcinania w algorytmie.
      if (examined === maxActions) {
        record("limit");
        break;
      }
      const target = entry.remaining.pop();
      examined++;
      const edge = {from: node.state, to: target};
      if (memory?.has(target)) {
        skipped++;
        record("skip", {edge, reason: mode});
        continue;
      }
      const child = {id: nodes.length, state: target, parent: current, depth: node.depth + 1};
      nodes.push(child);
      statuses[current] = "active";
      stack.push(makeEntry(child));
      memory?.add(target);
      current = child.id;
      statuses[current] = "current";
      record("advance", {added: child.id, edge});
    }
    if (!stack.length && solution === null) record("failure");
    return {mode, graph, nodes, frames};
  }

  function layoutTree(nodes) {
    const children = nodes.map(() => []);
    nodes.forEach(node => { if (node.parent !== null) children[node.parent].push(node.id); });
    const positions = new Map();
    let leaf = 0;
    const place = id => {
      const xs = children[id].map(place);
      const x = xs.length ? (xs[0] + xs.at(-1)) / 2 : 42 + leaf++ * 96;
      positions.set(id, {x, y: 38 + nodes[id].depth * 68});
      return x;
    };
    place(0);
    const width = Math.max(240, leaf * 96 - 12), offset = (width - (leaf * 96 - 12)) / 2;
    positions.forEach(position => { position.x += offset; });
    return {positions, width};
  }

  const api = {GRAPH, MODES, createTrace, pathTo, layoutTree};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  const SVG = "http://www.w3.org/2000/svg";
  const label = state => ({s0: "s₀", g: "cel"}[state] || state);
  const route = (states, format = label) => states.map(format).join(" → ");
  const POINTS = {s0: [40,160], u: [132,50], v: [132,150], a: [232,90],
    b: [320,160], c: [232,220], d: [132,290], g: [270,290]};
  function element(name, attrs = {}, text, svg = false) {
    const node = svg ? document.createElementNS(SVG, name) : document.createElement(name);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const svgElement = (name, attrs, text) => element(name, attrs, text, true);

  // Tak jak w PageRanku: kursywa dla zmiennej, osobno składany indeks.
  function stateLabel(state, attrs = {}, svg = false) {
    const node = element(svg ? "text" : "span", {...attrs,
      class: `graph-dfs__vertex-name${attrs.class ? ` ${attrs.class}` : ""}`}, undefined, svg);
    if (state === "g") {
      node.textContent = "cel";
    } else {
      node.append(element(svg ? "tspan" : "i", svg ? {"font-style": "italic"} : {},
        state === "s0" ? "s" : state, svg));
      if (state === "s0") node.append(element(svg ? "tspan" : "sub",
        svg ? {"font-size": "55%", dy: 3} : {}, "0", svg));
    }
    return node;
  }

  function actionLabels(actions) {
    const node = element("span");
    if (!actions.length) node.textContent = "∅";
    actions.forEach((state, i) => node.append(i ? ", → " : "→ ", stateLabel(state)));
    return node;
  }

  function initialize(root, widgetIndex) {
    if (root.dataset.ready) return;
    root.dataset.ready = "true";
    const get = name => root.querySelector(`[data-gdfs-${name}]`);
    const button = name => root.querySelector(`[data-gdfs-action="${name}"]`);
    const select = get("mode"), slider = get("slider"), graphSvg = get("graph"), treeSvg = get("tree");
    const treeScroll = get("tree-scroll"), markerPrefix = `gdfs-${widgetIndex}`;
    let trace, layout, index = 0, timer = null;

    function stop() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      button("play").textContent = "Odtwarzaj";
      button("play").setAttribute("aria-pressed", "false");
    }

    function markerDefs() {
      const defs = svgElement("defs");
      ["normal", "path", "skip"].forEach(type => {
        const marker = svgElement("marker", {id: `${markerPrefix}-${type}`, markerWidth: 8,
          markerHeight: 8, refX: 7, refY: 4, orient: "auto", markerUnits: "userSpaceOnUse"});
        marker.append(svgElement("path", {d: "M0,0 L8,4 L0,8 Z", class: `graph-dfs__arrow graph-dfs__arrow--${type}`}));
        defs.append(marker);
      });
      return defs;
    }

    function message(frame, format = label) {
      if (frame.kind === "start") return `Zaczynamy od wpisu dla ${format("s0")}. Jego działania prowadzą kolejno do ${format("u")}, ${format("v")} i ${format("d")}. Najpierw wybierzemy ${format("u")}; pozostałe działania zostają we wpisie.`;
      if (frame.kind === "advance") {
        const repeated = trace.nodes.slice(0, frame.added).some(node => node.state === frame.edge.to);
        return `Wybieramy krawędź ${route([frame.edge.from,frame.edge.to],format)}, usuwamy ją z niewykorzystanych działań i dokładamy wpis dla ${format(frame.edge.to)} ze wszystkimi jego działaniami.${repeated ? " Ten sam stan ma już inne wystąpienie w drzewie, odpowiadające innej drodze." : ""}`;
      }
      if (frame.kind === "skip") return frame.reason === "cycle"
        ? `Pomijamy ${route([frame.edge.from,frame.edge.to],format)}: stan ${format(frame.edge.to)} jest na aktualnej ścieżce. Usuwamy działanie z wpisu, ale nie dokładamy nowego wpisu ani węzła drzewa.`
        : `Pomijamy ${route([frame.edge.from,frame.edge.to],format)}: stan ${format(frame.edge.to)} został już odkryty. ${frame.stack.some(entry => trace.nodes[entry.node].state === frame.edge.to) ? "Jest także na bieżącej ścieżce." : "Nie ma go już na stosie, lecz pozostał w zbiorze odkrytych stanów."} Nie tworzymy nowego węzła drzewa.`;
      if (frame.kind === "backtrack") {
        const state = trace.nodes[frame.removed].state;
        const memory = trace.mode === "cycle" ? ` Usuwamy ${format(state)} także ze zbioru stanów na ścieżce.`
          : trace.mode === "global" ? ` Stan ${format(state)} pozostaje w zbiorze odkrytych stanów.` : "";
        return `Wpis dla ${format(state)} nie ma niewykorzystanych działań. Zdejmujemy go ze stosu.${memory} ${frame.current === null ? "Stos jest pusty." : `Wracamy do wpisu dla ${format(trace.nodes[frame.current].state)}.`}`;
      }
      if (frame.kind === "goal") return `Rozpoznajemy stan końcowy. Stos zawiera drogę ${route(frame.stack.map(entry => trace.nodes[entry.node].state),format)}. Kończymy, pozostawiając tę drogę na stosie.`;
      if (frame.kind === "limit") return `To tylko koniec pokazanego fragmentu: DFS nadal przechodziłby po cyklu ${route(["a","b","c","a"],format)}. Działania prowadzące do ${format("v")} i ${format("d")} pozostają niewykorzystane we wpisie ${format("s0")}, więc algorytm nie dotrze do celu.`;
      return "Stos jest pusty. Nie znaleziono rozwiązania.";
    }

    function drawGraph(frame) {
      graphSvg.replaceChildren(markerDefs());
      const pathStates = frame.stack.map(entry => trace.nodes[entry.node].state);
      const onPath = new Set(pathStates), discovered = new Set(trace.nodes.slice(0,frame.discovered).map(node => node.state));
      const pathEdges = new Set(pathStates.slice(1).map((state,i) => `${pathStates[i]}:${state}`));
      const currentState = frame.current === null ? null : trace.nodes[frame.current].state;
      for (const from of GRAPH.states) for (const to of GRAPH.actions[from]) {
        const [x1,y1] = POINTS[from], [x2,y2] = POINTS[to];
        const length = Math.hypot(x2-x1,y2-y1), dx = (x2-x1)/length, dy = (y2-y1)/length;
        const skipped = frame.kind === "skip" && frame.edge.from === from && frame.edge.to === to;
        const type = skipped ? "skip" : pathEdges.has(`${from}:${to}`) ? "path" : "normal";
        graphSvg.append(svgElement("line", {x1: x1+dx*21, y1: y1+dy*21,
          x2: x2-dx*(to === "g" ? 26 : 23), y2: y2-dy*(to === "g" ? 26 : 23),
          class: `graph-dfs__edge is-${type}`, "marker-end": `url(#${markerPrefix}-${type})`,
          "data-edge": `${from}:${to}`}));
      }
      for (const state of GRAPH.states) {
        let cls = discovered.has(state) ? " is-discovered" : "";
        if (onPath.has(state)) cls += " is-active";
        if (currentState === state) cls += " is-current";
        if (state === "g") cls += " is-goal";
        const group = svgElement("g", {class: `graph-dfs__state${cls}`, "data-state": state,
          transform: `translate(${POINTS[state].join(" ")})`, role: "img", "aria-label": state === "s0" ? "Stan początkowy s zero" : state === "g" ? "Stan końcowy" : `Stan ${state}`});
        group.append(svgElement("circle", {r: 20}));
        if (state === "g") group.append(svgElement("circle", {r: 24, class: "graph-dfs__goal-ring"}));
        group.append(stateLabel(state, {y: 4, "text-anchor": "middle"}, true));
        graphSvg.append(group);
      }
    }

    function drawTree(frame) {
      treeSvg.replaceChildren();
      const path = new Set(frame.stack.map(entry => entry.node));
      const visible = trace.nodes.slice(0,frame.discovered);
      const height = 80 + Math.max(...visible.map(node => node.depth)) * 68;
      treeSvg.setAttribute("viewBox", `0 0 ${layout.width} ${height}`);
      treeSvg.style.minWidth = `${Math.min(layout.width,220)}px`;
      const edges = svgElement("g", {"aria-hidden": "true"}), nodes = svgElement("g");
      visible.forEach(node => {
        const p = layout.positions.get(node.id);
        if (node.parent !== null) {
          const parent = layout.positions.get(node.parent);
          edges.append(svgElement("path", {d: `M${parent.x},${parent.y+19} C${parent.x},${parent.y+38} ${p.x},${p.y-38} ${p.x},${p.y-20}`,
            class: `graph-dfs__tree-edge${path.has(node.id) ? frame.kind === "goal" ? " is-goal" : " is-active" : ""}`}));
        }
        let cls = ` is-${frame.statuses[node.id]}`;
        if (frame.kind === "goal" && path.has(node.id)) cls += " is-goal";
        const group = svgElement("g", {class: `graph-dfs__tree-node${cls}`, "data-node": node.id, "data-state": node.state,
          transform: `translate(${p.x} ${p.y})`, role: "img", "aria-label": `Droga: ${route(pathTo(trace.nodes,node.id).map(id => trace.nodes[id].state))}`});
        group.append(svgElement("title", {}, `Droga: ${route(pathTo(trace.nodes,node.id).map(id => trace.nodes[id].state))}`));
        group.append(svgElement("circle", {r: 19}));
        group.append(stateLabel(node.state, {y: 4, "text-anchor": "middle"}, true));
        if (frame.kind === "skip" && node.id === frame.current) {
          const skipped = stateLabel(frame.edge.to, {x: 25, y: -14, class: "graph-dfs__skip-label"}, true);
          skipped.prepend(svgElement("tspan", {}, "× "));
          group.append(skipped);
        }
        nodes.append(group);
      });
      treeSvg.append(edges,nodes);
      treeSvg.setAttribute("aria-label", `Drzewo przeszukiwania: ${frame.discovered} węzłów. ${message(frame)}`);
      followCurrent();
    }

    function followCurrent() {
      const frame = trace?.frames[index];
      if (frame && frame.current !== null) {
        const p = layout.positions.get(frame.current), rect = treeSvg.getBoundingClientRect();
        const scale = rect.width/layout.width, y = p.y*scale, x = p.x*scale;
        const top = treeScroll.scrollTop, bottom = top+treeScroll.clientHeight;
        if (y+30 > bottom) treeScroll.scrollTop = y+40-treeScroll.clientHeight;
        else if (y-30 < top) treeScroll.scrollTop = Math.max(0,y-40);
        const left = treeScroll.scrollLeft, right = left+treeScroll.clientWidth;
        if (x+26 > right) treeScroll.scrollLeft = x+30-treeScroll.clientWidth;
        else if (x-26 < left) treeScroll.scrollLeft = Math.max(0,x-30);
      }
    }

    function render() {
      const frame = trace.frames[index], last = trace.frames.length-1;
      drawGraph(frame);
      drawTree(frame);
      const stackList = get("stack");
      stackList.replaceChildren();
      [...frame.stack].reverse().forEach((entry,i) => {
        const state = trace.nodes[entry.node].state;
        const item = element("li", {class: `graph-dfs__entry${i === 0 ? " is-current" : ""}`,
          "data-node": entry.node, "data-state": state, "data-remaining": entry.remaining.join(",")});
        const name = element("strong");
        name.append(stateLabel(state));
        item.append(name, actionLabels(entry.remaining));
        stackList.append(item);
      });
      get("stack-empty").hidden = frame.stack.length > 0;
      get("stack-count").textContent = String(frame.stack.length);
      get("tree-count").textContent = String(frame.discovered);
      get("memory-title").textContent = trace.mode === "cycle" ? "Zbiór stanów na aktualnej ścieżce"
        : trace.mode === "global" ? "Zbiór wszystkich odkrytych stanów" : "Bez pomocniczego zbioru";
      get("memory-note").textContent = trace.mode === "cycle" ? "Przy nawrocie usuwamy stan z tego zbioru."
        : trace.mode === "global" ? "Przy nawrocie zachowujemy stan w tym zbiorze."
        : "Ta wersja używa tylko stosu i nie sprawdza powtórzeń.";
      const memoryList = get("memory"), onPath = new Set(frame.stack.map(entry => trace.nodes[entry.node].state));
      memoryList.replaceChildren();
      frame.memory.forEach(state => {
        const item = element("li", {"data-state": state,
          class: `${onPath.has(state) ? "is-active" : ""}${frame.current !== null && trace.nodes[frame.current].state === state ? " is-current" : ""}`});
        item.append(stateLabel(state));
        memoryList.append(item);
      });
      get("memory-count").textContent = trace.mode === "basic" ? "—" : String(frame.memory.length);
      // Nazwy tworzymy przez DOM, więc ich tekst jest escapowany przed wstawieniem do opisu.
      get("status").innerHTML = message(frame, state => stateLabel(state).outerHTML);
      get("metrics").textContent = `Węzły drzewa: ${frame.discovered} · Wypróbowane działania: ${frame.examined} · Pominięte ruchy: ${frame.skipped} · Maks. wpisów na stosie: ${frame.maxStack}`;
      get("step").textContent = `Krok ${index} / ${last}`;
      slider.value = String(index);
      button("previous").disabled = index === 0;
      button("reset").disabled = index === 0;
      ["next","finish","play"].forEach(name => button(name).disabled = index === last);
    }

    function chooseMode() {
      stop();
      // Tylko podstawowy DFS wymaga skończonego wycinka nieskończonego przebiegu.
      trace = createTrace(select.value);
      layout = layoutTree(trace.nodes);
      index = 0;
      slider.max = String(trace.frames.length-1);
      button("finish").textContent = select.value === "basic" ? "Do końca pokazu" : "Do rozwiązania";
      treeScroll.scrollTop = 0;
      treeScroll.scrollLeft = 0;
      render();
    }
    function seek(next) {
      stop();
      index = Math.max(0,Math.min(trace.frames.length-1,next));
      render();
    }
    select.addEventListener("change",chooseMode);
    button("previous").addEventListener("click",() => seek(index-1));
    button("next").addEventListener("click",() => seek(index+1));
    button("reset").addEventListener("click",() => seek(0));
    button("finish").addEventListener("click",() => seek(trace.frames.length-1));
    slider.addEventListener("input",() => seek(Number(slider.value)));
    button("play").addEventListener("click",() => {
      if (timer !== null) { stop(); return; }
      button("play").textContent = "Pauza";
      button("play").setAttribute("aria-pressed","true");
      timer = setInterval(() => {
        if (index < trace.frames.length-1) { index++; render(); }
        if (index === trace.frames.length-1) stop();
      },1200);
    });
    function expand(value) {
      root.classList.toggle("is-expanded",value);
      button("expand").textContent = value ? "Zwiń" : "Powiększ";
      button("expand").setAttribute("aria-expanded",String(value));
    }
    button("expand").addEventListener("click",() => expand(!root.classList.contains("is-expanded")));
    root.addEventListener("keydown",event => {
      if (event.key === "Escape" && root.classList.contains("is-expanded")) {
        expand(false);
        button("expand").focus();
      }
      if (event.target.matches("input,select,textarea,button")) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        seek(index + (event.key === "ArrowLeft" ? -1 : 1));
      }
    });
    document.addEventListener("visibilitychange",() => { if (document.hidden) stop(); });
    chooseMode();
    const observer = new ResizeObserver(followCurrent);
    observer.observe(treeScroll);
  }

  function start() { document.querySelectorAll("[data-graph-dfs]").forEach(initialize); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",start,{once: true});
  else start();
})();
