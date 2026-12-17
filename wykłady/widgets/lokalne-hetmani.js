// Mapa kosztów dla czterech hetmanów. Numery wierszy i kolumn mapy liczymy od zera.
(() => {
  "use strict";

  function stateAt(row, col) {
    return [1 + Math.floor(row / 4), 1 + Math.floor(col / 4), 1 + row % 4, 1 + col % 4];
  }

  function cost(state) {
    let count = 0;
    for (let i = 0; i < state.length; ++i) {
      for (let j = i + 1; j < state.length; ++j) {
        const d = Math.abs(state[i] - state[j]);
        if (d === 0 || d === j - i) ++count;
      }
    }
    return count;
  }

  // Kolejność na liście rozstrzyga remisy.
  function neighbors(state) {
    const moves = [];
    state.forEach((from, row) => {
      for (let to = 1; to <= state.length; ++to) {
        if (to === from) continue;
        const next = [...state];
        next[row] = to;
        moves.push({state: next, cost: cost(next), row, from, to});
      }
    });
    return moves;
  }

  function trace(start, limit) {
    let state = start, sideways = 0;
    const steps = [];
    while (true) {
      const value = cost(state);
      const moves = neighbors(state);
      const best = moves.reduce((a, b) => b.cost < a.cost ? b : a);
      const next = best.cost < value || (best.cost === value && sideways < limit) ? best : null;
      steps.push({state, cost: value, moves, next, sideways});
      if (!next) return steps;
      sideways = next.cost < value ? 0 : sideways + 1;
      state = next.state;
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {stateAt, cost, neighbors, trace};
  }
  if (typeof document === "undefined") return;

  const tuple = state => "(" + state.join(", ") + ")";
  const key = state => state.join("");

  function buildMap(map, select) {
    const cells = new Map();
    function label(row, col, text, cls) {
      const div = document.createElement("div");
      div.className = cls;
      div.style.gridArea = row + " / " + col;
      div.textContent = text;
      div.setAttribute("aria-hidden", "true");
      map.append(div);
      return div;
    }

    for (let i = 0; i < 4; i++) {
      label(1, 3 + i, "q₂ = " + (i + 1), "lq-axis");
      label(3 + i, 1, "q₁ = " + (i + 1), "lq-axis lq-vertical");
      for (const axis of [label(2, i + 3, "", "lq-cols"), label(i + 3, 2, "", "lq-rows")]) {
        for (let j = 1; j <= 4; j++) {
          const n = document.createElement("span");
          n.textContent = j;
          axis.append(n);
        }
      }
    }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const block = document.createElement("div");
      block.className = "lq-block";
      block.style.gridArea = (i + 3) + " / " + (j + 3);
      map.append(block);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const row = 4 * i + r, col = 4 * j + c;
        const state = stateAt(row, col);
        const cell = document.createElement("button");
        cell.type = "button";
        cell.tabIndex = -1;
        cell.textContent = cost(state);
        cell.title = tuple(state) + ", koszt " + cell.textContent;
        cell.setAttribute("aria-label", cell.title);
        cell.addEventListener("click", () => select(state));
        cell.addEventListener("keydown", event => {
          const delta = {ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1]}[event.key];
          if (!delta) return;
          event.preventDefault();
          const y = row + delta[0], x = col + delta[1];
          if (y < 0 || y > 15 || x < 0 || x > 15) return;
          const destination = cells.get(key(stateAt(y, x)));
          cell.tabIndex = -1;
          destination.tabIndex = 0;
          destination.focus();
        });
        cells.set(key(state), cell);
        block.append(cell);
      }
    }
    return cells;
  }

  // Taki sam kształt hetmana jak na planszy DFS z wykładu 7.
  const queen = '<path d="M-4.5,3.3 L-5.8,-4.6 L-2.6,-2.2 L0,-6.8 L2.6,-2.2 L5.8,-4.6 L4.5,3.3 Z M-4.6,4.4 H4.6 V5.5 H-4.6 Z M-6,7.4 L-4.6,5.9 H4.6 L6,7.4 Z"/>' +
    '<circle cx="-5.8" cy="-5.2" r="1.1"/><circle cy="-7.4" r="1.1"/><circle cx="5.8" cy="-5.2" r="1.1"/>';

  function drawBoard(board, {state, next}) {
    let svg = "";
    for (let i = 0; i < 4; i++) {
      const mid = 50 + 52 * i;
      svg += '<text x="' + mid + '" y="17">' + (i + 1) + '</text>' +
        '<text x="10" y="' + (mid + 5) + '">' + (i + 1) + '</text>';
      for (let j = 0; j < 4; j++) {
        const chosen = next && next.row === i && next.to === j + 1;
        const fill = chosen ? "#a5e1d7" : (i + j) % 2 ? "#e7f0ff" : "#fff";
        svg += '<rect x="' + (24 + 52 * j) + '" y="' + (mid - 26) +
          '" width="52" height="52" fill="' + fill + '" stroke="#8c99a5"/>';
        if (chosen) svg += '<circle cx="' + (50 + 52 * j) + '" cy="' + mid + '" r="6" fill="#0d6664"/>';
      }
      const ink = next && next.row === i ? "#0d6664" : "#263746";
      svg += '<g transform="translate(' + (50 + 52 * (state[i] - 1)) + ' ' + mid +
        ') scale(2.4)" fill="' + ink + '">' + queen + '</g>';
    }
    board.innerHTML = svg;
    board.setAttribute("aria-label", "Kolumny hetmanów od góry " + state.join(", "));
  }

  function init(root) {
    const get = name => root.querySelector('[data-lq="' + name + '"]');
    const limit = get("limit");
    const cells = buildMap(get("map"), choose);
    let steps, index;

    function render() {
      const current = steps[index];
      const {state, next, moves} = current;
      for (const cell of cells.values()) {
        cell.className = "";
        cell.removeAttribute("aria-current");
      }
      for (const move of moves) cells.get(key(move.state)).classList.add("neighbor");
      for (const step of steps.slice(0, index)) cells.get(key(step.state)).classList.add("visited");
      if (next) cells.get(key(next.state)).classList.add("next");
      const active = cells.get(key(state));
      active.className = "current";
      active.setAttribute("aria-current", "true");
      drawBoard(get("board"), current);
      get("step").textContent = "Krok " + index;
      get("cost").textContent = "Koszt " + current.cost;
      get("state").textContent = "s = " + tuple(state);
      get("history").textContent = steps.slice(0, index + 1).map(s => s.cost).join(" → ");

      if (next) {
        get("decision").textContent = "Ruch w wierszu " + (next.row + 1) + " z kolumny " + next.from + " do " + next.to;
        get("detail").textContent = "Otrzymamy " + tuple(next.state) + (next.cost < current.cost
          ? " o koszcie " + next.cost + "." : " bez zmiany kosztu.");
      } else if (current.cost === 0) {
        get("decision").textContent = "Minimum globalne";
        get("detail").textContent = "Znaleźliśmy rozwiązanie. Żadne dwa hetmany się nie atakują.";
      } else {
        get("decision").textContent = "Minimum lokalne o koszcie " + current.cost;
        get("detail").textContent = "Żaden ruch nie zmniejsza kosztu." +
          (limit.value === "0" && moves.some(m => m.cost === current.cost) ? " Sprawdź, co się stanie dla L = 1." : "");
      }
      get("prev").disabled = index === 0;
      get("next").disabled = !next;
    }

    function choose(state) {
      const id = key(state);
      for (const [k, cell] of cells) cell.tabIndex = k === id ? 0 : -1;
      steps = trace(state, Number(limit.value));
      go(0);
    }

    function go(to) {
      index = to;
      render();
    }

    function expand(on) {
      root.classList.toggle("is-expanded", on);
      get("expand").textContent = on ? "Zmniejsz" : "Powiększ";
      get("expand").setAttribute("aria-expanded", String(on));
    }

    limit.onchange = () => {
      // Przebieg dla L = 0 jest początkiem przebiegu dla L = 1.
      steps = trace(steps[0].state, Number(limit.value));
      go(Math.min(index, steps.length - 1));
    };
    get("prev").onclick = () => go(index - 1);
    get("next").onclick = () => go(index + 1);
    get("expand").onclick = () => expand(!root.classList.contains("is-expanded"));
    root.addEventListener("keydown", event => {
      if (event.key === "Escape") expand(false);
      if (event.defaultPrevented || event.target.matches("select")) return;
      if (event.key === "ArrowRight" && index < steps.length - 1) go(index + 1);
      if (event.key === "ArrowLeft" && index > 0) go(index - 1);
    });
    choose([4, 3, 2, 1]);
  }

  document.querySelectorAll("[data-local-queens]").forEach(init);
})();
