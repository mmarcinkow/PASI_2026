/* DFS z usuwaniem działań przeciwnych. Historia jest przechowywana tylko dla animacji. */
(() => {
  "use strict";

  const DIRECTIONS = [
    {id: "E", arrow: "→", name: "w prawo", dx: 1, dy: 0},
    {id: "S", arrow: "↓", name: "w dół", dx: 0, dy: 1},
    {id: "W", arrow: "←", name: "w lewo", dx: -1, dy: 0},
    {id: "N", arrow: "↑", name: "w górę", dx: 0, dy: -1}
  ];
  const direction = Object.fromEntries(DIRECTIONS.map(action => [action.id, action]));

  function makeMaze() {
    const columns = 4, rows = 4;
    const corridors = [[0,1],[0,4],[1,2],[1,5],[2,3],[2,6],[5,6],[5,9],
      [6,7],[7,11],[9,10],[10,11],[10,14],[14,15],[4,8],[8,12],[12,13]];
    const states = Array.from({length: columns*rows}, (_,i) => `s${i}`);
    const adjacent = states.map(() => new Set());
    corridors.forEach(([u,v]) => { adjacent[u].add(v); adjacent[v].add(u); });
    const actions = Object.fromEntries(states.map((state,i) => [state, DIRECTIONS.flatMap(action => {
      const x = i%columns+action.dx, y = Math.floor(i/columns)+action.dy;
      const to = y*columns+x;
      return x >= 0 && x < columns && y >= 0 && y < rows && adjacent[i].has(to)
        ? [{id: action.id, to: states[to]}] : [];
    })]));
    return {columns, rows, corridors, states, actions, start: "s0", goals: ["s13"]};
  }
  const MAZE = makeMaze();

  function pathTo(nodes, id) {
    const path = [];
    for (let current = id; current !== null; current = nodes[current].parent) path.push(current);
    return path.reverse();
  }

  function createTrace(graph = MAZE) {
    const goals = new Set(graph.goals), nodes = [{id: 0, state: graph.start, parent: null, depth: 0}];
    const makeEntry = node => {
      const actions = graph.actions[node.state].map(action => ({...action, pending: true}));
      const byTarget = new Map();
      actions.forEach(action => {
        if (!byTarget.has(action.to)) byTarget.set(action.to, []);
        byTarget.get(action.to).push(action);
      });
      return {node, actions, byTarget, next: 0};
    };
    const root = makeEntry(nodes[0]), stack = [root];
    // Tylko bieżąca ścieżka: stan -> wpis. Nie ma globalnego zbioru odwiedzonych stanów.
    const onPath = new Map([[graph.start, root]]), statuses = {0: "current"}, frames = [];
    let current = 0, position = graph.start, examined = 0, prunedCount = 0, backtracks = 0;
    let maxStack = 1, solution = null;
    const record = (kind, detail = {}) => {
      maxStack = Math.max(maxStack, stack.length);
      frames.push({kind, current, position, examined, prunedCount, backtracks, maxStack, solution,
        discovered: nodes.length, statuses: {...statuses},
        stack: stack.map(entry => ({node: entry.node.id,
          remaining: entry.actions.filter(action => action.pending).map(({id,to}) => ({id,to}))})),
        dictionary: [...onPath].map(([state,entry]) => ({state, node: entry.node.id})), ...detail});
    };
    record("start");
    while (stack.length) {
      const entry = stack.at(-1), node = entry.node;
      current = node.id;
      if (goals.has(node.state)) {
        solution = current;
        statuses[current] = "goal";
        record("goal");
        break;
      }
      // Każdą pozycję listy mijamy raz, również gdy wcześniej usunięto działanie przeciwne.
      while (entry.next < entry.actions.length && !entry.actions[entry.next].pending) entry.next++;
      if (entry.next === entry.actions.length) {
        stack.pop();
        onPath.delete(node.state);
        statuses[node.id] = "finished";
        backtracks++;
        current = stack.at(-1)?.node.id ?? null;
        const parent = stack.at(-1)?.node;
        if (parent) { statuses[parent.id] = "current"; position = parent.state; }
        record("backtrack", {removed: node.id, edge: parent ? {from: node.state, to: parent.state} : null});
        continue;
      }
      const action = entry.actions[entry.next++];
      action.pending = false;
      examined++;
      const edge = {from: node.state, to: action.to, action: action.id};
      const ancestor = onPath.get(action.to);
      if (ancestor) {
        const reverse = ancestor.byTarget.get(node.state) || [];
        ancestor.byTarget.delete(node.state);
        const pruned = [];
        for (const inverse of reverse) if (inverse.pending) {
          inverse.pending = false;
          pruned.push({id: inverse.id, to: inverse.to});
        }
        prunedCount += pruned.length;
        record("prune", {edge, ancestor: ancestor.node.id, pruned});
        continue;
      }
      const child = {id: nodes.length, state: action.to, parent: current, depth: node.depth+1};
      const childEntry = makeEntry(child);
      nodes.push(child);
      statuses[current] = "active";
      stack.push(childEntry);
      onPath.set(child.state, childEntry);
      current = child.id;
      position = child.state;
      statuses[current] = "current";
      record("advance", {added: child.id, edge});
    }
    if (!stack.length && solution === null) record("failure");
    return {graph, nodes, frames};
  }

  function layoutTree(nodes) {
    const children = nodes.map(() => []), positions = new Map();
    nodes.forEach(node => { if (node.parent !== null) children[node.parent].push(node.id); });
    let leaf = 0;
    const place = id => {
      const xs = children[id].map(place);
      const x = xs.length ? (xs[0]+xs.at(-1))/2 : 32+leaf++*68;
      positions.set(id, {x, y: 30+nodes[id].depth*52});
      return x;
    };
    place(0);
    const width = Math.max(220,leaf*68-4), offset = (width-(leaf*68-4))/2;
    positions.forEach(p => { p.x += offset; });
    return {positions, width};
  }

  const api = {DIRECTIONS, MAZE, makeMaze, createTrace, pathTo, layoutTree};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  const SVG = "http://www.w3.org/2000/svg";
  function element(tag, attrs = {}, text, svg = false) {
    const node = svg ? document.createElementNS(SVG,tag) : document.createElement(tag);
    Object.entries(attrs).forEach(([key,value]) => node.setAttribute(key,value));
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const svgElement = (tag,attrs,text) => element(tag,attrs,text,true);
  const plainName = state => `s${state.slice(1).replace(/\d/g,d => "₀₁₂₃₄₅₆₇₈₉"[d])}`;
  function stateName(state, attrs = {}, svg = false) {
    const node = element(svg ? "text" : "span", {...attrs,class: "graph-dfs__vertex-name"},undefined,svg);
    node.append(element(svg ? "tspan" : "i",svg ? {"font-style":"italic"} : {},"s",svg),
      element(svg ? "tspan" : "sub",svg ? {"font-size":"55%",dy:3} : {},state.slice(1),svg));
    return node;
  }

  function initialize(root, animationIndex) {
    if (root.dataset.ready) return;
    root.dataset.ready = "true";
    const trace = createTrace(), layout = layoutTree(trace.nodes), graph = trace.graph;
    const get = name => root.querySelector(`[data-mdfs-${name}]`);
    const button = name => root.querySelector(`[data-mdfs-action="${name}"]`);
    const maze = get("maze"), tree = get("tree"), treeScroll = get("tree-scroll"), slider = get("slider");
    const stackList = get("stack"), mazeLayer = svgElement("g");
    const person = svgElement("g",{class:"walk-widget__person maze-dfs__person","aria-hidden":"true"});
    const sprite = svgElement("g",{transform:"translate(-13 17) scale(.75)"});
    // Ten sam krasnal co w animacji PageRanku.
    sprite.append(
      svgElement("ellipse",{cx:33,cy:-2,rx:5,ry:2.5,class:"walk-widget__gnome-boots"}),
      svgElement("ellipse",{cx:45,cy:-2,rx:5,ry:2.5,class:"walk-widget__gnome-boots"}),
      svgElement("path",{d:"M 31 -20 Q 27 -13 28 -5 Q 39 0 50 -5 Q 51 -13 47 -20 Z"}),
      svgElement("path",{d:"M 30 -20 Q 39 -17 48 -20 Q 47 -11 39 -6 Q 31 -11 30 -20 Z",class:"walk-widget__gnome-beard"}),
      svgElement("path",{d:"M 28 -21 L 39 -39 L 50 -21 Q 39 -18 28 -21 Z",class:"walk-widget__gnome-hat"}),
      svgElement("ellipse",{cx:39,cy:-19,rx:3.5,ry:2.8,class:"walk-widget__gnome-nose"}));
    const body = svgElement("g"), arm = svgElement("path",{class:"maze-dfs__arm",opacity:0});
    const hand = svgElement("circle",{r:2.4,class:"maze-dfs__hand",opacity:0});
    body.append(sprite);
    person.append(body,arm,hand);
    const treasure = svgElement("g",{class:"maze-dfs__treasure","data-phase":"waiting"});
    const pot = svgElement("g",{transform:"translate(-16 8)",class:"maze-dfs__pot",role:"img",
      "aria-label":"Garnek ze złotem w stanie końcowym s trzynaście"});
    pot.append(svgElement("title",{},"Garnek ze złotem — cel"),
      svgElement("path",{d:"M-10,6 Q-19,9 -14,17 M10,6 Q19,9 14,17",class:"maze-dfs__pot-handles"}),
      svgElement("path",{d:"M-10,5 Q-17,12 -11,22 Q0,27 11,22 Q17,12 10,5 Z",class:"maze-dfs__pot-body"}),
      svgElement("ellipse",{cx:0,cy:5,rx:11,ry:4,class:"maze-dfs__pot-rim"}));
    [[-7,4],[-2,5],[4,5],[8,3],[-5,1],[1,1],[5,0],[-1,-2]].forEach(([cx,cy]) => {
      pot.append(svgElement("ellipse",{cx,cy,rx:3.5,ry:2.2,class:"maze-dfs__gold"}));
    });
    pot.append(svgElement("path",{d:"M-8,13 Q-10,18 -5,21",class:"maze-dfs__pot-shine"}));
    treasure.append(pot);
    const reward = svgElement("g",{class:"maze-dfs__reward","aria-hidden":"true"});
    const coin = svgElement("g",{class:"maze-dfs__coin"});
    coin.append(svgElement("ellipse",{rx:4.6,ry:4.6,class:"maze-dfs__gold"}),
      svgElement("path",{d:"M0,-2.4 V2.4 M-1.4,-1.4 Q1.5,-2.5 1.4,0 Q1.2,2.4 -1.4,1.4",class:"maze-dfs__coin-mark"}));
    const sparkles = svgElement("g",{class:"maze-dfs__sparkles",opacity:0});
    [[-23,-8],[10,-22]].forEach(([x,y]) => sparkles.append(svgElement("path",{
      d:`M${x-3},${y} H${x+3} M${x},${y-3} V${y+3}`})));
    reward.append(coin,sparkles);
    const defs = svgElement("defs"), markerId = `mdfs-prune-${animationIndex}`;
    const marker = svgElement("marker",{id:markerId,viewBox:"0 0 8 8",refX:7,refY:4,
      markerWidth:7,markerHeight:7,orient:"auto",markerUnits:"userSpaceOnUse"});
    marker.append(svgElement("path",{d:"M0,0 L8,4 L0,8 Z",fill:"#b75c5c"}));
    defs.append(marker);
    maze.append(defs,mazeLayer,treasure,person,reward);
    maze.setAttribute("viewBox",`0 0 ${graph.columns*76+24} ${graph.rows*76+24}`);
    slider.max = String(trace.frames.length-1);
    let index = 0, timer = null, movement = null, personPoint = null, collection = null;
    const point = state => {
      const number = Number(state.slice(1));
      return {x:50+(number%graph.columns)*76,y:50+Math.floor(number/graph.columns)*76};
    };
    const labelHTML = state => stateName(state).outerHTML;
    const actionText = action => `${direction[action.id].arrow} ${labelHTML(action.to)}`;
    get("endpoints").append("start: ",stateName(graph.start)," · cel: ",stateName(graph.goals[0]));
    const goalState = graph.goals[0], goalPoint = point(goalState);
    [treasure,reward].forEach(layer => layer.setAttribute("transform",`translate(${goalPoint.x} ${goalPoint.y})`));

    function resetTreasure() {
      if (collection !== null) cancelAnimationFrame(collection);
      collection = null;
      treasure.dataset.phase = "waiting";
      coin.setAttribute("transform","translate(-14 5)");
      body.removeAttribute("transform");
      arm.setAttribute("opacity",0);
      hand.setAttribute("opacity",0);
      sparkles.setAttribute("opacity",0);
    }

    function collectCoin() {
      if (treasure.dataset.phase !== "waiting") return;
      treasure.dataset.phase = "collecting";
      arm.setAttribute("opacity",1);
      hand.setAttribute("opacity",1);
      const ease = t => t*t*(3-2*t);
      const pose = t => {
        const reaching = t <= .35, p = ease(reaching ? t/.35 : (t-.35)/.65);
        const x = reaching ? 9+(-14-9)*p : -14+(10+14)*p;
        const y = reaching ? 12+(5-12)*p : 5+(4-5)*p-16*Math.sin(Math.PI*p);
        arm.setAttribute("d",`M10,6 Q${x+4},${y-3} ${x},${y}`);
        hand.setAttribute("cx",x);
        hand.setAttribute("cy",y);
        body.setAttribute("transform",`rotate(${-14*Math.sin(Math.PI*t)} 16 15)`);
        const cx = reaching ? -14 : -14+(8+14)*p;
        const cy = reaching ? 5 : 5+(-1-5)*p-21*Math.sin(Math.PI*p);
        coin.setAttribute("transform",`translate(${cx} ${cy})`);
        sparkles.setAttribute("opacity",reaching ? 0 : Math.sin(Math.PI*p));
      };
      const complete = () => {
        collection = null;
        treasure.dataset.phase = "collected";
        maze.setAttribute("aria-label",`Labirynt. Krasnal w ${plainName(goalState)} bierze monetę z garnka ze złotem.`);
      };
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) { pose(1); complete(); return; }
      const began = performance.now();
      const tick = now => {
        const t = Math.min(1,(now-began)/1200);
        pose(t);
        if (t < 1) collection = requestAnimationFrame(tick);
        else complete();
      };
      pose(0);
      collection = requestAnimationFrame(tick);
    }
    resetTreasure();

    function message(frame) {
      if (frame.kind === "start") return `Zaczynamy przy wejściu ${labelHTML(graph.start)}. Wpis zawiera wszystkie dostępne działania. Wybieramy kierunki kolejno: prawo, dół, lewo, góra.`;
      if (frame.kind === "advance") return `Przechodzimy z ${labelHTML(frame.edge.from)} do ${labelHTML(frame.edge.to)} ${direction[frame.edge.action].name}. Wybrane działanie znika z poprzedniego wpisu. Dokładamy nowy wpis ze wszystkimi działaniami i zapisujemy go w słowniku.`;
      if (frame.kind === "prune") {
        const first = `Działanie z ${labelHTML(frame.edge.from)} do ${labelHTML(frame.edge.to)} wraca do stanu na stosie, więc krasnal pozostaje na swoim polu.`;
        return first+(frame.pruned.length
          ? ` Ze słownika odczytujemy wpis ${labelHTML(frame.edge.to)} i usuwamy z niego działanie przeciwne: ${frame.pruned.map(actionText).join(", ")}. Jest teraz przekreślone na stosie.`
          : ` Działanie przeciwne we wpisie ${labelHTML(frame.edge.to)} zostało już zużyte. Nie dokładamy wpisu ani węzła drzewa.`);
      }
      if (frame.kind === "backtrack") return `Wpis ${labelHTML(trace.nodes[frame.removed].state)} nie ma już działań. Zdejmujemy go i usuwamy ze słownika.${frame.edge ? ` Krasnal wraca do ${labelHTML(frame.edge.to)}; nie tworzymy nowego wpisu.` : " Stos jest pusty."}`;
      if (frame.kind === "goal") return `Krasnal dotarł do garnka ze złotem w ${labelHTML(frame.position)} i bierze monetę. Kończymy. Stos zawiera drogę ${frame.stack.map(entry => labelHTML(trace.nodes[entry.node].state)).join(" → ")}.`;
      return "Stos jest pusty. Cel jest nieosiągalny; sprawdziliśmy wszystkie stany osiągalne z wejścia.";
    }

    function movePerson(state, animate, onArrival) {
      if (movement !== null) cancelAnimationFrame(movement);
      movement = null;
      const target = point(state), origin = personPoint || target;
      person.dataset.state = state;
      const place = p => { personPoint = p; person.setAttribute("transform",`translate(${p.x} ${p.y})`); };
      if (!animate || (origin.x === target.x && origin.y === target.y) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        place(target); onArrival(); return;
      }
      const began = performance.now();
      const tick = now => {
        const t = Math.min(1,(now-began)/300);
        place({x:origin.x+(target.x-origin.x)*t,y:origin.y+(target.y-origin.y)*t});
        movement = t < 1 ? requestAnimationFrame(tick) : null;
        if (t === 1) onArrival();
      };
      movement = requestAnimationFrame(tick);
    }

    function drawMaze(frame, animate) {
      mazeLayer.replaceChildren();
      const path = new Set(frame.stack.map(entry => trace.nodes[entry.node].state));
      const discovered = new Set(trace.nodes.slice(0,frame.discovered).map(node => node.state));
      const connected = (u,v) => graph.actions[`s${u}`].some(action => action.to === `s${v}`);
      const floors = svgElement("g"), walls = svgElement("g",{class:"maze-dfs__walls"}), labels = svgElement("g");
      graph.states.forEach((state,i) => {
        const p = point(state), x = p.x-38, y = p.y-38, row = Math.floor(i/graph.columns), col = i%graph.columns;
        const cls = `${discovered.has(state) ? " is-finished" : ""}${path.has(state) ? " is-active" : ""}${state === frame.position ? " is-current" : ""}${graph.goals.includes(state) ? " is-goal" : ""}`;
        floors.append(svgElement("rect",{x:x+3,y:y+3,width:70,height:70,rx:5,
          class:`maze-dfs__cell${cls}`,"data-state":state}));
        const wall = (x1,y1,x2,y2) => walls.append(svgElement("line",{x1,y1,x2,y2}));
        if (row === 0) wall(x,y,x+76,y);
        if (col === 0 && state !== graph.start) wall(x,y,x,y+76);
        if (col === graph.columns-1 || !connected(i,i+1)) wall(x+76,y,x+76,y+76);
        if (row === graph.rows-1 ? !graph.goals.includes(state) : !connected(i,i+graph.columns)) wall(x,y+76,x+76,y+76);
        const text = stateName(state,{x:p.x-12,y:p.y+(state === goalState ? -23 : 4),"text-anchor":"middle"},true);
        text.append(svgElement("title",{},`${plainName(state)}${graph.goals.includes(state) ? ": garnek ze złotem" : state === graph.start ? ": wejście" : ""}`));
        labels.append(text);
      });
      const trail = svgElement("polyline",{points:frame.stack.map(entry => {
        const p=point(trace.nodes[entry.node].state); return `${p.x},${p.y}`;
      }).join(" "),class:`maze-dfs__trail${frame.kind === "goal" ? " is-goal" : ""}`});
      mazeLayer.append(floors,trail);
      if (frame.kind === "prune" && frame.pruned.length) {
        const a = point(frame.edge.to), b = point(frame.edge.from), length = Math.hypot(b.x-a.x,b.y-a.y);
        const dx = (b.x-a.x)/length, dy = (b.y-a.y)/length;
        mazeLayer.append(svgElement("line",{x1:a.x+dx*25,y1:a.y+dy*25,x2:b.x-dx*25,y2:b.y-dy*25,
          class:"graph-dfs__edge is-skip","marker-end":`url(#${markerId})`,"data-pruned-edge":`${frame.edge.to}:${frame.edge.from}`}));
      }
      mazeLayer.append(walls,labels);
      maze.setAttribute("aria-label",`Labirynt. Krasnal: ${plainName(frame.position)}. Odkryte stany: ${frame.discovered}.`);
      if (frame.position !== goalState) resetTreasure();
      movePerson(frame.position,animate,() => {
        if (frame.position === goalState) collectCoin();
      });
    }

    function drawTree(frame) {
      tree.replaceChildren();
      const path = new Set(frame.stack.map(entry => entry.node)), visible = trace.nodes.slice(0,frame.discovered);
      tree.setAttribute("viewBox",`0 0 ${layout.width} ${60+Math.max(...visible.map(node => node.depth))*52}`);
      const edges = svgElement("g"), nodes = svgElement("g");
      visible.forEach(node => {
        const p = layout.positions.get(node.id);
        if (node.parent !== null) {
          const parent = layout.positions.get(node.parent);
          edges.append(svgElement("path",{d:`M${parent.x},${parent.y+16} C${parent.x},${parent.y+28} ${p.x},${p.y-28} ${p.x},${p.y-17}`,
            class:`graph-dfs__tree-edge${path.has(node.id) ? frame.kind === "goal" ? " is-goal" : " is-active" : ""}`}));
        }
        const cls = `${frame.kind === "goal" && path.has(node.id) ? " is-goal" : ` is-${frame.statuses[node.id]}`}${frame.pruned?.length && frame.ancestor === node.id ? " is-pruned" : ""}`;
        const group = svgElement("g",{transform:`translate(${p.x} ${p.y})`,class:`graph-dfs__tree-node${cls}`,
          "data-node":node.id,"data-state":node.state,role:"img",
          "aria-label":`Droga: ${pathTo(trace.nodes,node.id).map(id => plainName(trace.nodes[id].state)).join(" → ")}`});
        group.append(svgElement("circle",{r:16}),stateName(node.state,{y:4,"text-anchor":"middle"},true));
        nodes.append(group);
      });
      tree.append(edges,nodes);
      followCurrent();
    }

    function followCurrent() {
      const frame = trace.frames[index];
      if (frame.current === null) return;
      const p = layout.positions.get(frame.current), scale = tree.getBoundingClientRect().width/layout.width;
      const x=p.x*scale, y=p.y*scale;
      if (y+24 > treeScroll.scrollTop+treeScroll.clientHeight) treeScroll.scrollTop=y+28-treeScroll.clientHeight;
      else if (y-24 < treeScroll.scrollTop) treeScroll.scrollTop=Math.max(0,y-28);
      if (x+24 > treeScroll.scrollLeft+treeScroll.clientWidth) treeScroll.scrollLeft=x+28-treeScroll.clientWidth;
      else if (x-24 < treeScroll.scrollLeft) treeScroll.scrollLeft=Math.max(0,x-28);
    }

    function actionChip(action, deleted = false) {
      const chip = element(deleted ? "del" : "span",{class:"maze-dfs__action","data-action":action.id,"data-to":action.to});
      chip.append(`${direction[action.id].arrow} `,stateName(action.to));
      return chip;
    }

    function render(animate = false) {
      const frame = trace.frames[index], last = trace.frames.length-1;
      drawMaze(frame,animate);
      drawTree(frame);
      stackList.replaceChildren();
      [...frame.stack].reverse().forEach((entry,i) => {
        const highlighted = frame.pruned?.length && frame.ancestor === entry.node;
        const item = element("li",{class:`graph-dfs__entry${i === 0 ? " is-current" : ""}${highlighted ? " is-pruned" : ""}`,
          "data-node":entry.node,"data-state":trace.nodes[entry.node].state,
          "data-remaining":entry.remaining.map(action => action.id).join(",")});
        const name = element("strong"), actions = element("span",{class:"maze-dfs__actions"});
        name.append(stateName(trace.nodes[entry.node].state));
        entry.remaining.forEach(action => actions.append(actionChip(action)));
        if (!entry.remaining.length) actions.append("∅");
        if (highlighted) frame.pruned.forEach(action => actions.append(actionChip(action,true)));
        item.append(name,actions);
        stackList.append(item);
      });
      const focus = frame.pruned?.length ? stackList.querySelector(`[data-node="${frame.ancestor}"]`) : stackList.firstElementChild;
      if (focus) {
        const parent = stackList.getBoundingClientRect(), rect = focus.getBoundingClientRect();
        if (rect.bottom > parent.bottom) stackList.scrollTop += rect.bottom-parent.bottom+5;
        else if (rect.top < parent.top) stackList.scrollTop -= parent.top-rect.top+5;
      }
      get("stack-empty").hidden = frame.stack.length > 0;
      get("stack-count").textContent = String(frame.stack.length);
      get("tree-count").textContent = String(frame.discovered);
      get("status").innerHTML = message(frame);
      get("metrics").textContent = `Odkryte stany: ${frame.discovered} · Usunięte działania przeciwne: ${frame.prunedCount} · Nawroty: ${frame.backtracks} · Maks. wpisów na stosie: ${frame.maxStack}`;
      get("step").textContent = `Krok ${index} / ${last}`;
      slider.value = String(index);
      button("previous").disabled = button("reset").disabled = index === 0;
      ["next","play","finish"].forEach(name => { button(name).disabled = index === last; });
    }

    function stop() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      button("play").textContent = "Odtwarzaj";
      button("play").setAttribute("aria-pressed","false");
    }
    function seek(next, animate = false) {
      stop();
      index = Math.max(0,Math.min(trace.frames.length-1,next));
      render(animate);
    }
    button("previous").addEventListener("click",() => seek(index-1));
    button("next").addEventListener("click",() => seek(index+1,true));
    button("reset").addEventListener("click",() => seek(0));
    button("finish").addEventListener("click",() => seek(trace.frames.length-1));
    slider.addEventListener("input",() => seek(Number(slider.value)));
    button("play").addEventListener("click",() => {
      if (timer !== null) { stop(); return; }
      button("play").textContent = "Pauza";
      button("play").setAttribute("aria-pressed","true");
      timer = setInterval(() => {
        if (index < trace.frames.length-1) { index++; render(true); }
        if (index === trace.frames.length-1) stop();
      },1400);
    });
    function expand(value) {
      root.classList.toggle("is-expanded",value);
      button("expand").textContent = value ? "Zwiń" : "Powiększ";
      button("expand").setAttribute("aria-expanded",String(value));
    }
    button("expand").addEventListener("click",() => expand(!root.classList.contains("is-expanded")));
    root.addEventListener("keydown",event => {
      if (event.key === "Escape" && root.classList.contains("is-expanded")) { expand(false); button("expand").focus(); }
      if (event.target.matches("button,input,select,textarea")) return;
      if (["ArrowLeft","ArrowRight"].includes(event.key)) {
        event.preventDefault();
        seek(index+(event.key === "ArrowLeft" ? -1 : 1));
      }
    });
    document.addEventListener("visibilitychange",() => { if (document.hidden) stop(); });
    render();
    new ResizeObserver(followCurrent).observe(treeScroll);
  }

  function start() { document.querySelectorAll("[data-maze-dfs]").forEach(initialize); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();
