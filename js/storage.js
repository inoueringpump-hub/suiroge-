/**
 * 進行状況の保存（ブラウザの localStorage）
 */
const Storage = (function () {
  "use strict";

  const PASSWORD = "1234";
  const AUTH_KEY = "mizunomichi-auth";
  const CLEARED_KEY = "mizunomichi-cleared";
  const LAST_KEY = "mizunomichi-last";

  function isAuthed() {
    return sessionStorage.getItem(AUTH_KEY) === "1";
  }

  function setAuthed() {
    sessionStorage.setItem(AUTH_KEY, "1");
  }

  function checkPassword(input) {
    return input === PASSWORD;
  }

  function getClearedSet() {
    try {
      const raw = localStorage.getItem(CLEARED_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }

  function saveClearedSet(set) {
    localStorage.setItem(CLEARED_KEY, JSON.stringify([...set].sort((a, b) => a - b)));
  }

  function isCleared(index) {
    return getClearedSet().has(index);
  }

  function markCleared(index) {
    const set = getClearedSet();
    set.add(index);
    saveClearedSet(set);
  }

  function clearedCount() {
    return getClearedSet().size;
  }

  function getLastLevel() {
    const v = parseInt(localStorage.getItem(LAST_KEY) || "0", 10);
    return isNaN(v) ? 0 : Math.max(0, Math.min(v, TOTAL_LEVELS - 1));
  }

  function setLastLevel(index) {
    localStorage.setItem(LAST_KEY, String(index));
  }

  function canPersist() {
    try {
      const k = "__mizunomichi_test__";
      localStorage.setItem(k, "1");
      localStorage.removeItem(k);
      return true;
    } catch {
      return false;
    }
  }

  return {
    PASSWORD,
    isAuthed,
    setAuthed,
    checkPassword,
    isCleared,
    markCleared,
    clearedCount,
    getLastLevel,
    setLastLevel,
    getClearedSet,
    canPersist,
  };
})();
