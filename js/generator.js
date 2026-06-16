/**
 * パズル自動生成
 * - N×N 全マスを水路で埋める
 * - 行き止まりの「ゴミ枝」なし（端点はすべて木、または一本道）
 * - 十字(4方向)タイルなし
 */
const Generator = (function () {
  "use strict";

  const DIRS = [
    { dr: -1, dc: 0, bit: 0, opp: 2 },
    { dr: 0, dc: 1, bit: 1, opp: 3 },
    { dr: 1, dc: 0, bit: 2, opp: 0 },
    { dr: 0, dc: -1, bit: 3, opp: 1 },
  ];

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function key(r, c) {
    return r + "," + c;
  }

  function inBounds(r, c, n) {
    return r >= 0 && r < n && c >= 0 && c < n;
  }

  function rotateConns(base, rot) {
    const r = ((rot % 4) + 4) % 4;
    const out = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) out[i] = base[(i - r + 4) % 4];
    return out;
  }

  function degree(conns) {
    return conns[0] + conns[1] + conns[2] + conns[3];
  }

  function pickTileType(conns) {
    const n = degree(conns);
    if (n === 2) {
      if ((conns[0] && conns[2]) || (conns[1] && conns[3])) return "STRAIGHT";
      return "CORNER";
    }
    if (n === 3) return "TEE";
    return "STRAIGHT";
  }

  function rotationForConns(type, target) {
    const base = TILE_DEFS[type].conns;
    for (let rot = 0; rot < 4; rot++) {
      const rc = rotateConns(base, rot);
      if (rc.every((v, i) => v === target[i])) return rot;
    }
    return 0;
  }

  function link(connsMap, r1, c1, r2, c2) {
    for (let i = 0; i < 4; i++) {
      const nr = r1 + DIRS[i].dr;
      const nc = c1 + DIRS[i].dc;
      if (nr === r2 && nc === c2) {
        connsMap.get(key(r1, c1))[i] = 1;
        connsMap.get(key(r2, c2))[DIRS[i].opp] = 1;
        return;
      }
    }
  }

  function emptyConnsMap(n) {
    const connsMap = new Map();
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        connsMap.set(key(r, c), [0, 0, 0, 0]);
      }
    }
    return connsMap;
  }

  function unvisitedNeighborCount(r, c, visited, n) {
    let count = 0;
    for (const d of DIRS) {
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (inBounds(nr, nc, n) && !visited.has(key(nr, nc))) count++;
    }
    return count;
  }

  /** 枝分かれあり・全端点を木にするスパニングツリー */
  function buildBranchedTree(n, rng) {
    const connsMap = emptyConnsMap(n);
    const sr = Math.floor(rng() * n);
    const sc = Math.floor(rng() * n);
    const visited = new Set([key(sr, sc)]);
    const stack = [[sr, sc]];

    while (visited.size < n * n) {
      if (stack.length === 0) {
        let resumed = false;
        for (const k of visited) {
          const [r, c] = k.split(",").map(Number);
          for (const d of DIRS) {
            const nr = r + d.dr;
            const nc = c + d.dc;
            if (!inBounds(nr, nc, n)) continue;
            if (visited.has(key(nr, nc))) continue;
            stack.push([nr, nc]);
            resumed = true;
            break;
          }
          if (resumed) break;
        }
        if (!resumed) return null;
        continue;
      }

      const [r, c] = stack[stack.length - 1];
      const options = [];
      for (const d of DIRS) {
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (!inBounds(nr, nc, n)) continue;
        if (visited.has(key(nr, nc))) continue;
        options.push([nr, nc]);
      }
      if (options.length === 0) {
        stack.pop();
        continue;
      }

      options.sort(
        (a, b) =>
          unvisitedNeighborCount(b[0], b[1], visited, n) -
          unvisitedNeighborCount(a[0], a[1], visited, n)
      );
      const top = unvisitedNeighborCount(options[0][0], options[0][1], visited, n);
      const best = options.filter(
        ([nr, nc]) => unvisitedNeighborCount(nr, nc, visited, n) === top
      );
      const [nr, nc] = best[Math.floor(rng() * best.length)];
      link(connsMap, r, c, nr, nc);
      visited.add(key(nr, nc));
      stack.push([nr, nc]);
    }

    const sourceCandidates = [];
    for (const [k, conns] of connsMap) {
      if (degree(conns) < 2) continue;
      const [r, c] = k.split(",").map(Number);
      sourceCandidates.push([r, c]);
    }
    if (sourceCandidates.length === 0) return null;

    const source =
      sourceCandidates[Math.floor(rng() * sourceCandidates.length)];
    const sourceKey = key(source[0], source[1]);
    const treeKeys = [];
    for (const [k, conns] of connsMap) {
      if (k === sourceKey) continue;
      if (degree(conns) === 1) treeKeys.push(k);
    }
    if (treeKeys.length === 0) return null;

    return { connsMap, source, treeKeys };
  }

  function hasCrossTile(connsMap) {
    for (const conns of connsMap.values()) {
      if (degree(conns) >= 4) return true;
    }
    return false;
  }

  function getBaseConns(level, r, c) {
    const custom = level.customConns[r][c];
    if (custom) return custom;
    const type = level.grid[r][c];
    if (!type || type === "EMPTY") return [0, 0, 0, 0];
    return TILE_DEFS[type].conns;
  }

  function getConnsFor(level, rotGrid, r, c) {
    return rotateConns(getBaseConns(level, r, c), rotGrid[r][c]);
  }

  function neighbor(r, c, dir, n) {
    const nr = r + dir.dr;
    const nc = c + dir.dc;
    if (!inBounds(nr, nc, n)) return null;
    return [nr, nc];
  }

  function flowCheck(level, rotGrid) {
    const n = level.n;
    const trees = [];
    const queue = [];
    const visited = new Set();
    const flow = new Set();

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (TILE_DEFS[level.grid[r][c]]?.isTree) trees.push(key(r, c));
        if (TILE_DEFS[level.grid[r][c]]?.isSource) {
          const k = key(r, c);
          visited.add(k);
          flow.add(k);
          queue.push([r, c]);
        }
      }
    }

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      if (TILE_DEFS[level.grid[r][c]]?.isTree) continue;
      const conns = getConnsFor(level, rotGrid, r, c);
      for (const d of DIRS) {
        if (!conns[d.bit]) continue;
        const nb = neighbor(r, c, d, n);
        if (!nb) continue;
        const [nr, nc] = nb;
        const nk = key(nr, nc);
        if (!getConnsFor(level, rotGrid, nr, nc)[d.opp]) continue;
        if (visited.has(nk)) continue;
        visited.add(nk);
        flow.add(nk);
        queue.push([nr, nc]);
      }
    }

    return trees.length > 0 && trees.every((t) => flow.has(t));
  }

  function noLeaks(level, rotGrid) {
    const n = level.n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (level.grid[r][c] === "EMPTY") continue;
        const conns = getConnsFor(level, rotGrid, r, c);
        for (let i = 0; i < 4; i++) {
          if (!conns[i]) continue;
          const nb = neighbor(r, c, DIRS[i], n);
          if (!nb) return false;
          const [nr, nc] = nb;
          if (!getConnsFor(level, rotGrid, nr, nc)[DIRS[i].opp]) return false;
        }
      }
    }
    return true;
  }

  function allPipesUsed(level, rotGrid) {
    const n = level.n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const type = level.grid[r][c];
        if (type === "EMPTY" || type === "SOURCE" || type === "TREE") continue;
        if (!flowReachable(level, rotGrid, r, c)) return false;
      }
    }
    return true;
  }

  function flowReachable(level, rotGrid, tr, tc) {
    const n = level.n;
    const target = key(tr, tc);
    const queue = [];
    const visited = new Set();

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (TILE_DEFS[level.grid[r][c]]?.isSource) {
          const k = key(r, c);
          visited.add(k);
          queue.push([r, c]);
        }
      }
    }

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      if (key(r, c) === target) return true;
      if (TILE_DEFS[level.grid[r][c]]?.isTree) continue;
      const conns = getConnsFor(level, rotGrid, r, c);
      for (const d of DIRS) {
        if (!conns[d.bit]) continue;
        const nb = neighbor(r, c, d, n);
        if (!nb) continue;
        const [nr, nc] = nb;
        const nk = key(nr, nc);
        if (!getConnsFor(level, rotGrid, nr, nc)[d.opp]) continue;
        if (visited.has(nk)) continue;
        visited.add(nk);
        queue.push([nr, nc]);
      }
    }
    return false;
  }

  function isFullGrid(level) {
    const n = level.n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (level.grid[r][c] === "EMPTY") return false;
      }
    }
    return true;
  }

  function scramble(solvedRot, grid, rng) {
    return grid.map((row, r) =>
      row.map((type, c) => {
        if (type === "SOURCE" || type === "TREE") return solvedRot[r][c];
        const sol = solvedRot[r][c];
        const wrong = [0, 1, 2, 3].filter((x) => x !== sol);
        return wrong[Math.floor(rng() * wrong.length)];
      })
    );
  }

  function leafCountOk(count, levelIndex, n) {
    const want = LEVEL_CONFIG.treeCount(levelIndex, n);
    const slack = n <= 5 ? 1 : 2;
    return count >= want && count <= want + slack;
  }

  function buildLevel(levelIndex, attempt) {
    const seed = levelIndex * 7919 + attempt * 104729 + 17;
    const rng = mulberry32(seed);
    const n = LEVEL_CONFIG.sizeForLevel(levelIndex);
    const layout = buildBranchedTree(n, rng);
    if (!layout) return null;

    const { connsMap, source, treeKeys } = layout;
    if (hasCrossTile(connsMap)) return null;
    if (!leafCountOk(treeKeys.length, levelIndex, n)) return null;

    const sourceKey = key(source[0], source[1]);
    const treeSet = new Set(treeKeys);
    const grid = Array.from({ length: n }, () => Array(n).fill("EMPTY"));
    const customConns = Array.from({ length: n }, () => Array(n).fill(null));
    const solvedRot = Array.from({ length: n }, () => Array(n).fill(0));
    const gates = Array.from({ length: n }, () => Array(n).fill(null));

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const k = key(r, c);
        const conns = connsMap.get(k);
        if (k === sourceKey) {
          grid[r][c] = "SOURCE";
          customConns[r][c] = conns.slice();
        } else if (treeSet.has(k)) {
          grid[r][c] = "TREE";
          customConns[r][c] = conns.slice();
        } else {
          const type = pickTileType(conns);
          grid[r][c] = type;
          solvedRot[r][c] = rotationForConns(type, conns);
        }
      }
    }

    const levelDraft = { n, grid, customConns };
    if (!isFullGrid(levelDraft)) return null;
    if (!noLeaks(levelDraft, solvedRot)) return null;
    if (!flowCheck(levelDraft, solvedRot)) return null;
    if (!allPipesUsed(levelDraft, solvedRot)) return null;

    const rot = scramble(solvedRot, grid, rng);

    return {
      index: levelIndex,
      n,
      name: n + "×" + n + "（全マス）",
      grid,
      customConns,
      rot,
      solvedRot,
      gates,
    };
  }

  function generateLevel(levelIndex) {
    for (let attempt = 0; attempt < 300; attempt++) {
      const level = buildLevel(levelIndex, attempt);
      if (level) return level;
    }
    throw new Error("Failed to generate level " + levelIndex);
  }

  function validateLevel(level) {
    if (!isFullGrid(level)) return false;
    if (!noLeaks(level, level.solvedRot)) return false;
    if (!flowCheck(level, level.solvedRot)) return false;
    if (!allPipesUsed(level, level.solvedRot)) return false;
    return true;
  }

  return {
    generateLevel,
    getConnsFor,
    getBaseConns,
    neighbor: (level, r, c, dir) => neighbor(r, c, dir, level.n),
    rotateConns,
    validateLevel,
    isFullGrid,
    DIRS,
    key,
  };
})();
