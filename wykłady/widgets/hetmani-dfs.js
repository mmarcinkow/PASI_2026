/* DFS z nawrotami: na stosie są wpisy aktualnej ścieżki i ich niewykorzystane działania. */
(() => {
  "use strict";

  function legalColumns(state, size = 4) {
    if (state.length >= size) return [];
    return Array.from({length: size}, (_, i) => i + 1).filter(column =>
      state.every((previous, row) => previous !== column &&
        Math.abs(previous - column) !== state.length - row));
  }

  function createTrace(size = 4) {
    if (!Number.isInteger(size) || size < 1 || size > 8) throw new RangeError("Rozmiar planszy: od 1 do 8.");
    const nodes = [{id: 0, state: [], parent: null, column: null}];
    const stack = [{node: 0, remaining: legalColumns([], size)}];
    const statuses = {0: "current"}, frames = [];
    let current = 0, backtracks = 0, maxStack = 1, solution = null;
    const record = (kind, detail = {}) => {
      maxStack = Math.max(maxStack, stack.length);
      frames.push({kind, current,
        stack: stack.map(entry => ({node: entry.node, remaining: [...entry.remaining]})),
        statuses: {...statuses}, discovered: nodes.length, backtracks, maxStack, solution, ...detail});
    };
    record("start");
    while (stack.length) {
      const entry = stack.at(-1);
      current = entry.node;
      const node = nodes[current];
      if (node.state.length === size) {
        statuses[current] = "goal";
        solution = current;
        record("goal");
        break;
      }
      if (entry.remaining.length) {
        const column = entry.remaining.shift();
        const child = {id: nodes.length, state: [...node.state, column], parent: current, column};
        nodes.push(child);
        statuses[current] = "active";
        stack.push({node: child.id, remaining: legalColumns(child.state, size)});
        current = child.id;
        statuses[current] = "current";
        record("advance", {added: child.id, action: column});
      } else {
        const removed = stack.pop().node;
        statuses[removed] = legalColumns(node.state, size).length ? "finished" : "dead";
        backtracks++;
        current = stack.at(-1)?.node ?? null;
        if (current !== null) statuses[current] = "current";
        record("backtrack", {removed});
      }
    }
    if (solution === null) {
      current = null;
      record("failure");
    }
    return {size, nodes, frames};
  }

  function pathTo(nodes, id) {
    const path = [];
    for (let current = id; current !== null; current = nodes[current].parent) path.push(current);
    return path.reverse();
  }

  function layoutTree(nodes) {
    const children = new Map(nodes.map(node => [node.id, []]));
    nodes.forEach(node => { if (node.parent !== null) children.get(node.parent).push(node.id); });
    children.forEach(list => list.sort((a, b) => nodes[a].column - nodes[b].column));
    const positions = new Map();
    let leaf = 0;
    const place = id => {
      const xs = children.get(id).map(place);
      const x = xs.length ? (xs[0] + xs.at(-1)) / 2 : 48 + leaf++ * 88;
      positions.set(id, {x, y: 50 + nodes[id].state.length * 104});
      return x;
    };
    place(0);
    return {positions, width: Math.max(240, leaf * 88 + 8),
      height: 100 + Math.max(...nodes.map(node => node.state.length)) * 104};
  }

  const api = {legalColumns, createTrace, pathTo, layoutTree};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  const SVG = "http://www.w3.org/2000/svg";
  const BOARD_VIEWBOX_SIZE = 76;
  const QUEEN = "M-4.5,3.3 L-5.8,-4.6 L-2.6,-2.2 L0,-6.8 L2.6,-2.2 L5.8,-4.6 L4.5,3.3 Z M-4.6,4.4 H4.6 V5.5 H-4.6 Z M-6,7.4 L-4.6,5.9 H4.6 L6,7.4 Z";
  function element(name, attrs = {}, text, svg = false) {
    const node = svg ? document.createElementNS(SVG, name) : document.createElement(name);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const svgElement = (name, attrs, text) => element(name, attrs, text, true);
  const describeBoard = state => state.length ?
    `Hetmany: ${state.map((column, row) => `wiersz ${row + 1}, kolumna ${column}`).join("; ")}.` : "Pusta szachownica.";
  const queenCount = n => n === 1 ? "1 hetman" : `${n} ${n >= 2 && n <= 4 ? "hetmany" : "hetmanów"}`;
  const stateCount = n => n === 1 ? "1 stan" : `${n} ${n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "stany" : "stanów"}`;

  function drawBoard(parent, state, x, y, options = {}) {
    const group = svgElement("g", {class: `queens-dfs__board ${options.className || ""}`,
      transform: `translate(${x} ${y})`, role: "img", "aria-label": `${describeBoard(state)} ${options.label || ""}`});
    group.append(svgElement("title", {}, `${describeBoard(state)} ${options.label || ""}`));
    group.append(svgElement("rect", {class: "queens-dfs__board-frame", x: -4, y: -4, width: 72, height: 72, rx: 5}));
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      group.append(svgElement("rect", {x: col * 16, y: row * 16, width: 16, height: 16,
        class: (row + col) % 2 ? "queens-dfs__square is-dark" : "queens-dfs__square"}));
    }
    state.forEach((column, row) => {
      const piece = svgElement("g", {class: "queens-dfs__queen", transform: `translate(${(column - 1) * 16 + 8} ${row * 16 + 8})`});
      piece.append(svgElement("path", {d: QUEEN}));
      [[-5.8,-5.2], [0,-7.4], [5.8,-5.2]].forEach(([cx, cy]) => piece.append(svgElement("circle", {cx, cy, r: 1.1})));
      group.append(piece);
    });
    if (options.badge) group.append(svgElement("text", {class: "queens-dfs__node-badge", x: 70, y: 3}, options.badge));
    parent.append(group);
    return group;
  }

  function initialize(root) {
    if (root.dataset.ready) return;
    root.dataset.ready = "true";
    const trace = createTrace(), layout = layoutTree(trace.nodes);
    const get = name => root.querySelector(`[data-dfs-${name}]`);
    const button = name => root.querySelector(`[data-dfs-action="${name}"]`);
    const tree = get("tree"), stackList = get("stack"), slider = get("slider");
    let index = 0, timer = null;
    const statusNames = {active: "Stan na aktualnej ścieżce.", current: "Bieżący stan.",
      finished: "Wszystkie działania wypróbowane; wpis zdjęty ze stosu.",
      dead: "Ślepy zaułek; wpis zdjęty ze stosu.", goal: "Rozwiązanie."};
    tree.setAttribute("viewBox", `0 0 ${layout.width} ${layout.height}`);
    tree.style.setProperty("--dfs-tree-width", `calc(var(--dfs-board-size) * ${layout.width / BOARD_VIEWBOX_SIZE})`);
    slider.max = String(trace.frames.length - 1);

    function stop() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      button("play").textContent = "Odtwarzaj";
      button("play").setAttribute("aria-pressed", "false");
    }

    function message(frame) {
      const depth = frame.current === null ? 0 : trace.nodes[frame.current].state.length;
      if (frame.kind === "start") return "Na stosie jest jeden wpis: pusta szachownica i wszystkie jej działania — kolumny 1, 2, 3, 4. Wybierzemy najmniejszą niewykorzystaną kolumnę i od razu przejdziemy do następnego stanu.";
      if (frame.kind === "advance") {
        const child = trace.nodes[frame.added];
        const remaining = frame.stack.at(-1).remaining;
        const next = depth === trace.size ? "Plansza jest pełna; w kolejnym kroku sprawdzimy cel." : remaining.length
          ? `Nowy wpis zawiera wszystkie dostępne tu działania: ${remaining.join(", ")}.`
          : `Nowy wpis ma pusty zbiór działań: w wierszu ${depth + 1} nie ma bezpiecznego pola. W kolejnym kroku wrócimy do rodzica.`;
        return `Wykonujemy działanie ${child.column}: stawiamy hetmana w wierszu ${child.state.length}. Usuwamy to działanie z wpisu rodzica, dokładamy wpis dla nowego stanu i od razu do niego przechodzimy. ${next}`;
      }
      if (frame.kind === "backtrack") {
        const reason = frame.statuses[frame.removed] === "dead" ? "To ślepy zaułek." : "Wszystkie gałęzie tego stanu zostały już sprawdzone.";
        return `Zdejmujemy wpis, bo nie ma w nim niewykorzystanych działań. ${reason} ${frame.current === null ? "Stos jest teraz pusty." : `Wracamy do poprzedniego stanu (${queenCount(depth)}). Jego wpis pamięta pozostałe działania: ${frame.stack.at(-1).remaining.join(", ") || "∅"}.`}`;
      }
      if (frame.kind === "goal") return "Na wierzchu stosu jest plansza z czterema hetmanami. Rozpoznajemy cel przed sprawdzeniem działań i kończymy bez zdejmowania wpisu. Stos zawiera całą ścieżkę do rozwiązania, zaznaczoną w drzewie na zielono.";
      return "Stos jest pusty. Nie znaleziono rozwiązania.";
    }

    function render() {
      const frame = trace.frames[index], isGoal = frame.kind === "goal";
      const path = new Set(frame.stack.map(entry => entry.node));
      tree.replaceChildren();
      const links = svgElement("g", {class: "queens-dfs__links", "aria-hidden": "true"});
      const boards = svgElement("g", {class: "queens-dfs__nodes"});
      trace.nodes.slice(0, frame.discovered).forEach(node => {
        const position = layout.positions.get(node.id);
        if (node.parent !== null) {
          const parent = layout.positions.get(node.parent);
          const className = `queens-dfs__edge${path.has(node.id) ? isGoal ? " is-solution" : " is-path" : ""}`;
          links.append(svgElement("path", {class: className,
            d: `M${parent.x},${parent.y + 36} C${parent.x},${parent.y + 58} ${position.x},${position.y - 58} ${position.x},${position.y - 37}`}));
        }
        const status = frame.statuses[node.id];
        let cls = `is-${status}`;
        if (frame.current === node.id && status !== "dead" && status !== "goal") cls += " is-current";
        if (isGoal && path.has(node.id)) cls += " is-solution";
        if (frame.added === node.id) cls += " is-new";
        const board = drawBoard(boards, node.state, position.x - 32, position.y - 32,
          {className: cls, label: frame.current === node.id ? status === "dead" ? statusNames.dead : isGoal ? statusNames.goal : statusNames.current : statusNames[status],
            badge: status === "dead" ? "×" : status === "goal" ? "✓" : ""});
        board.dataset.node = String(node.id);
      });
      tree.append(links, boards);
      tree.setAttribute("aria-label", `Odkryta część drzewa: ${stateCount(frame.discovered)}. ${frame.current === null ? "Na początku jest pusta plansza." : describeBoard(trace.nodes[frame.current].state)}`);
      stackList.replaceChildren();
      [...frame.stack].reverse().forEach((entry, position) => {
        const id = entry.node;
        const item = element("li", {class: `queens-dfs__stack-item${position === 0 ? " is-top" : ""}${frame.added === id ? " is-new" : ""}`,
          "data-node": id, "data-remaining": entry.remaining.join(",")});
        const svg = svgElement("svg", {viewBox: `-6 -6 ${BOARD_VIEWBOX_SIZE} ${BOARD_VIEWBOX_SIZE}`, "aria-hidden": "true"});
        drawBoard(svg, trace.nodes[id].state, 0, 0, {className: isGoal ? "is-solution" : position === 0 ? "is-current" : "is-active"});
        const text = element("div");
        text.append(element("strong", {}, position === 0 ? "Bieżący stan" : "Na ścieżce"),
          element("span", {}, queenCount(trace.nodes[id].state.length)),
          element("span", {class: "queens-dfs__actions-label"}, "Niewykorzystane działania:"),
          element("span", {class: "queens-dfs__actions"}, entry.remaining.length ? `{${entry.remaining.join(", ")}}` : "∅"));
        item.setAttribute("aria-label", `${position + 1}. ${position === 0 ? "Wierzch stosu. " : ""}${describeBoard(trace.nodes[id].state)} Niewykorzystane działania: ${entry.remaining.join(", ") || "brak"}.`);
        item.append(svg, text);
        stackList.append(item);
      });
      get("empty").hidden = frame.stack.length !== 0;
      get("discovered").textContent = stateCount(frame.discovered);
      get("stack-count").textContent = String(frame.stack.length);
      get("metrics").textContent = `Wygenerowane stany: ${frame.discovered} · Nawroty: ${frame.backtracks} · Wpisy na stosie: ${frame.stack.length} · Najwięcej wpisów na stosie: ${frame.maxStack}`;
      get("status").textContent = message(frame);
      get("step").textContent = `Krok ${index} / ${trace.frames.length - 1}`;
      slider.value = String(index);
      button("previous").disabled = index === 0;
      button("reset").disabled = index === 0;
      button("next").disabled = index === trace.frames.length - 1;
      button("finish").disabled = index === trace.frames.length - 1;
      button("play").disabled = index === trace.frames.length - 1;
    }

    function seek(next) {
      stop();
      index = Math.max(0, Math.min(trace.frames.length - 1, next));
      render();
    }
    button("previous").addEventListener("click", () => seek(index - 1));
    button("next").addEventListener("click", () => seek(index + 1));
    button("reset").addEventListener("click", () => seek(0));
    button("finish").addEventListener("click", () => seek(trace.frames.length - 1));
    slider.addEventListener("input", () => seek(Number(slider.value)));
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
  }

  function start() { document.querySelectorAll("[data-queens-dfs]").forEach(initialize); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, {once: true});
  else start();
})();
