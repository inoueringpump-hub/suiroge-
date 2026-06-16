/**
 * タイル定義
 * conns: [北, 東, 南, 西] 基本の水路（回転0のとき）
 */
const TILE_DEFS = {
  EMPTY:    { conns: [0, 0, 0, 0] },
  STRAIGHT: { conns: [1, 0, 1, 0] },
  CORNER:   { conns: [1, 1, 0, 0] },
  TEE:      { conns: [1, 1, 1, 0] },
  CROSS:    { conns: [1, 1, 1, 1] },
  SOURCE:   { conns: [1, 1, 1, 1], isSource: true },
  TREE:     { conns: [1, 1, 1, 1], isTree: true },
};

const TOTAL_LEVELS = 1200;

const LEVEL_CONFIG = {
  total: TOTAL_LEVELS,
  /** 最大7×7。1201問目以降は別ティア（3×3再開など）を想定 */
  sizeForLevel(level) {
    if (level < 50) return 3;
    if (level < 150) return 4;
    if (level < 280) return 5;
    if (level < 420) return 6;
    return 7;
  },
  treeCount(level, n) {
    if (level < 30) return 2;
    if (n <= 4) return 2;
    if (n === 5) return level < 200 ? 2 : 3;
    if (n === 6) return level < 350 ? 2 : 3;
    if (level < 600) return 3;
    if (level < 1000) return 4;
    return 4;
  },
};