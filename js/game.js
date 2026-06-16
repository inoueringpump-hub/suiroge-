(function () {
  "use strict";

  const DIRS = Generator.DIRS;
  const ARM = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const levelLabel = document.getElementById("level-label");
  const levelProgress = document.getElementById("level-progress");
  const statusText = document.getElementById("status-text");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayMessage = document.getElementById("overlay-message");
  const btnNext = document.getElementById("btn-next");
  const btnReset = document.getElementById("btn-reset");
  const btnHint = document.getElementById("btn-hint");
  const btnMenu = document.getElementById("btn-menu");
  const btnClearMenu = document.getElementById("btn-clear-menu");
  const btnGuide = document.getElementById("btn-guide");
  const btnGuideClose = document.getElementById("btn-guide-close");
  const guidePanel = document.getElementById("guide-panel");
  const guideSummary = document.getElementById("guide-summary");
  const guideNext = document.getElementById("guide-next");
  const guideList = document.getElementById("guide-list");
  const footerNote = document.getElementById("footer-note");

  let levelIndex = 0;
  let level = null;
  let rotations = [];
  let rows = 0;
  let cols = 0;
  let cellSize = 80;
  let padding = 8;
  let flowSet = new Set();
  let treeSet = new Set();
  let wateredTrees = new Set();
  let cleared = false;
  let hintCell = null;
  let guideOpen = false;
  let guideCell = null;
  let hintTimer = null;
  let logicalW = 0;
  let logicalH = 0;

  function scheduleLayout() {
    requestAnimationFrame(() => {
      resizeCanvas();
      draw();
    });
  }

  function startLevel(index) {
    loadLevel(index, true);
    scheduleLayout();
  }

  function loadLevel(index, deferLayout) {
    levelIndex = index;
    Storage.setLastLevel(index);
    level = Generator.generateLevel(index);
    rows = level.n;
    cols = level.n;
    rotations = level.rot.map((row) => row.slice());
    treeSet = new Set();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (TILE_DEFS[gridAt(r, c)]?.isTree) treeSet.add(key(r, c));
      }
    }
    cleared = false;
    hintCell = null;
    guideCell = null;
    overlay.classList.add("hidden");
    levelLabel.textContent = "ステージ " + (index + 1) + "：" + level.name;
    levelProgress.textContent = index + 1 + " / " + TOTAL_LEVELS;

    footerNote.textContent = "タップで水路が90°回転します";

    statusText.textContent = "水路をタップして回転できます";
    computeFlow();
    renderGuide();
    if (!deferLayout) {
      resizeCanvas();
      draw();
    }
  }

  function getBaseConns(r, c) {
    return Generator.getBaseConns(level, r, c);
  }

  function getConns(r, c) {
    return Generator.getConnsFor(level, rotations, r, c);
  }

  function key(r, c) {
    return Generator.key(r, c);
  }

  function gridAt(r, c) {
    return level.grid[r][c];
  }

  function computeFlow() {
    flowSet = new Set();
    wateredTrees = new Set();
    const queue = [];
    const visited = new Set();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (TILE_DEFS[gridAt(r, c)]?.isSource) {
          const k = key(r, c);
          visited.add(k);
          flowSet.add(k);
          queue.push([r, c]);
        }
      }
    }

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      if (TILE_DEFS[gridAt(r, c)]?.isTree) continue;
      const conns = getConns(r, c);
      for (const dir of DIRS) {
        if (!conns[dir.bit]) continue;
        const nb = Generator.neighbor(level, r, c, dir);
        if (!nb) continue;
        const [nr, nc] = nb;
        const nk = key(nr, nc);
        if (!getConns(nr, nc)[dir.opp]) continue;
        if (visited.has(nk)) continue;
        visited.add(nk);
        flowSet.add(nk);
        queue.push([nr, nc]);
      }
    }

    for (const tk of treeSet) {
      if (flowSet.has(tk)) wateredTrees.add(tk);
    }

    const total = treeSet.size;
    const done = wateredTrees.size;
    if (done > 0 && done < total) {
      statusText.textContent = "木に水が届いています（" + done + " / " + total + "）";
    } else if (done === 0) {
      statusText.textContent = "水路をつなげて、木に水を届けましょう";
    }

    if (!cleared && done === total && total > 0) {
      cleared = true;
      statusText.textContent = "おめでとうございます！すべての木に水が届きました";
      Storage.markCleared(levelIndex);
      setTimeout(showClear, 400);
    }
  }

  function showClear() {
    if (levelIndex < TOTAL_LEVELS - 1) {
      overlayTitle.textContent = "クリア！";
      overlayMessage.textContent = "すべての木が元気になりました";
      btnNext.textContent = "次のステージへ";
    } else {
      overlayTitle.textContent = "全ステージクリア！";
      overlayMessage.textContent = "お疲れさまでした！";
      btnNext.textContent = "最初から遊ぶ";
    }
    overlay.classList.remove("hidden");
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const vw = window.innerWidth;
    const vh = window.visualViewport
      ? window.visualViewport.height
      : window.innerHeight;

    const wrap = canvas.parentElement;
    const top = wrap.getBoundingClientRect().top;
    const maxW = Math.min(vw - 16, wrap.clientWidth || vw - 16);
    const maxH = Math.max(120, vh - top - 24);

    const cellW = Math.floor((maxW - padding * 2) / cols);
    const cellH = Math.floor(maxH / rows);
    cellSize = Math.max(44, Math.min(cellW, cellH));

    logicalW = cols * cellSize + padding * 2;
    logicalH = rows * cellSize + padding * 2;

    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    canvas.style.width = logicalW + "px";
    canvas.style.height = logicalH + "px";

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
  }

  function cellCenter(r, c) {
    return {
      x: padding + c * cellSize + cellSize / 2,
      y: padding + r * cellSize + cellSize / 2,
    };
  }

  function edgeLen() {
    return cellSize / 2 - 4;
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawTileBg(x, y, wet) {
    const half = cellSize / 2 - 2;
    ctx.fillStyle = wet ? "#8bc34a" : "#ead9a8";
    roundRect(x - half, y - half, half * 2, half * 2, 7);
    ctx.fill();
    ctx.strokeStyle = "rgba(74,55,40,0.15)";
    ctx.lineWidth = 1;
    roundRect(x - half, y - half, half * 2, half * 2, 7);
    ctx.stroke();
  }

  function drawChannels(conns, hasFlow) {
    const len = edgeLen();
    const w = cellSize * 0.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = hasFlow ? "#29b6f6" : "#795548";
    ctx.lineWidth = w;
    ctx.fillStyle = hasFlow ? "#4fc3f7" : "#a1887f";

    for (let i = 0; i < 4; i++) {
      if (!conns[i]) continue;
      const [ax, ay] = ARM[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ax * len, ay * len);
      ctx.stroke();
    }

    if (conns.some(Boolean)) {
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSourceTile(x, y, r, c) {
    ctx.save();
    ctx.translate(x, y);
    drawChannels(getBaseConns(r, c), true);
    const rad = cellSize * 0.16;
    ctx.fillStyle = "#0288d1";
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#01579b";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawTreeTile(x, y, r, c, watered) {
    if (watered) {
      ctx.save();
      ctx.translate(x, y);
      drawChannels(getBaseConns(r, c), true);
      ctx.restore();
    }

    const trunkH = cellSize * 0.14;
    const trunkW = cellSize * 0.1;
    ctx.fillStyle = "#5d4037";
    ctx.fillRect(x - trunkW / 2, y + cellSize * 0.02, trunkW, trunkH);

    const crownR = cellSize * 0.26;
    const greens = watered
      ? ["#66bb6a", "#43a047", "#2e7d32"]
      : ["#bcaaa4", "#a1887f", "#8d6e63"];

    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 - Math.PI / 2;
      const cx = x + Math.cos(angle) * crownR * 0.3;
      const cy = y - crownR * 0.2 + Math.sin(angle) * crownR * 0.15;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.arc(cx, cy, crownR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHint(x, y) {
    ctx.strokeStyle = "#ff9800";
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    const half = cellSize / 2 - 4;
    roundRect(x - half, y - half, half * 2, half * 2, 8);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawGuide(x, y) {
    ctx.strokeStyle = "#03a9f4";
    ctx.lineWidth = 4;
    ctx.setLineDash([]);
    const half = cellSize / 2 - 5;
    roundRect(x - half, y - half, half * 2, half * 2, 9);
    ctx.stroke();
  }

  function getRemainingMoves() {
    const moves = [];
    if (!level) return moves;
    const targetRot = level.solvedRot;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = gridAt(r, c);
        if (t === "EMPTY" || TILE_DEFS[t].isSource || TILE_DEFS[t].isTree) continue;
        const taps = (targetRot[r][c] - rotations[r][c] + 4) % 4;
        if (taps > 0) moves.push({ r, c, taps });
      }
    }
    return moves;
  }

  function moveText(move) {
    return (move.r + 1) + "行 " + (move.c + 1) + "列を" + move.taps + "回タップ";
  }

  function renderGuide() {
    if (!guidePanel) return;
    const moves = getRemainingMoves();
    guideCell = guideOpen && moves.length > 0 ? moves[0] : null;
    guidePanel.classList.toggle("hidden", !guideOpen);

    if (!guideOpen) return;

    guideSummary.textContent = "残り " + moves.length + " マス";
    guideList.innerHTML = "";

    if (moves.length === 0) {
      guideNext.textContent = "手順は完了です。このままクリアになります。";
      return;
    }

    guideNext.textContent = "次: " + moveText(moves[0]);
    moves.forEach((move, index) => {
      const li = document.createElement("li");
      li.textContent = moveText(move);
      if (index === 0) li.className = "guide-current";
      guideList.appendChild(li);
    });
  }

  function setGuideOpen(open) {
    guideOpen = open;
    renderGuide();
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, logicalW, logicalH);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const type = gridAt(r, c);
        if (type === "EMPTY") continue;

        const { x, y } = cellCenter(r, c);
        const k = key(r, c);
        const hasFlow = flowSet.has(k);
        const def = TILE_DEFS[type];
        const wetBg = hasFlow && !def.isSource && !def.isTree;

        drawTileBg(x, y, wetBg);

        if (def.isSource) {
          drawSourceTile(x, y, r, c);
        } else if (def.isTree) {
          drawTreeTile(x, y, r, c, wateredTrees.has(k));
        } else {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rotations[r][c] * Math.PI / 2);
          const base = getBaseConns(r, c);
          const useBase = base.some(Boolean) ? base : TILE_DEFS[type].conns;
          drawChannels(useBase, hasFlow);
          ctx.restore();
        }

        if (guideCell && guideCell.r === r && guideCell.c === c) drawGuide(x, y);
        if (hintCell && hintCell.r === r && hintCell.c === c) drawHint(x, y);
      }
    }
  }

  function getCellFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = logicalW / rect.width;
    const scaleY = logicalH / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const px = (clientX - rect.left) * scaleX;
    const py = (clientY - rect.top) * scaleY;
    const c = Math.floor((px - padding) / cellSize);
    const r = Math.floor((py - padding) / cellSize);
    if (r < 0 || r >= rows || c < 0 || c >= cols) return null;
    if (gridAt(r, c) === "EMPTY") return null;
    return { r, c };
  }

  function rotateCell(r, c) {
    if (cleared) return;
    const def = TILE_DEFS[gridAt(r, c)];
    if (def.isSource || def.isTree) return;

    rotations[r][c] = (rotations[r][c] + 1) % 4;
    hintCell = null;
    computeFlow();
    renderGuide();
    draw();
  }

  function resetLevel() {
    loadLevel(levelIndex);
  }

  function findHint() {
    if (cleared) return;
    const targetRot = level.solvedRot;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = gridAt(r, c);
        if (t === "EMPTY" || TILE_DEFS[t].isSource || TILE_DEFS[t].isTree) continue;
        if (rotations[r][c] !== targetRot[r][c]) {
          hintCell = { r, c };
          statusText.textContent = "オレンジの枠のマスを回転してみましょう";
          draw();
          if (hintTimer) clearTimeout(hintTimer);
          hintTimer = setTimeout(() => {
            hintCell = null;
            draw();
          }, 4000);
          return;
        }
      }
    }
    statusText.textContent = "もう少しでクリアです！";
  }

  function onPointer(e) {
    e.preventDefault();
    const cell = getCellFromEvent(e);
    if (cell) rotateCell(cell.r, cell.c);
  }

  canvas.addEventListener("click", onPointer);
  canvas.addEventListener("touchstart", onPointer, { passive: false });
  btnReset.addEventListener("click", resetLevel);
  btnHint.addEventListener("click", findHint);
  btnGuide.addEventListener("click", () => setGuideOpen(!guideOpen));
  btnGuideClose.addEventListener("click", () => setGuideOpen(false));
  btnMenu.addEventListener("click", () => window.App.openMenu());
  btnClearMenu.addEventListener("click", () => window.App.openMenu());
  btnNext.addEventListener("click", () => {
    if (levelIndex < TOTAL_LEVELS - 1) {
      loadLevel(levelIndex + 1);
    } else {
      loadLevel(0);
    }
  });

  window.addEventListener("resize", () => {
    if (document.getElementById("screen-game").classList.contains("hidden")) return;
    resizeCanvas();
    draw();
  });

  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", () => {
      if (document.getElementById("screen-game").classList.contains("hidden")) return;
      resizeCanvas();
      draw();
    });
  }

  window.Game = { startLevel, scheduleLayout };

  window.App.init();
})();
