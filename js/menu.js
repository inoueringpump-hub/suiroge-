(function () {
  "use strict";

  const screenPassword = document.getElementById("screen-password");
  const screenMenu = document.getElementById("screen-menu");
  const screenGame = document.getElementById("screen-game");
  const passwordInput = document.getElementById("password-input");
  const passwordError = document.getElementById("password-error");
  const btnPassword = document.getElementById("btn-password");
  const levelGrid = document.getElementById("level-grid");
  const menuSummary = document.getElementById("menu-summary");
  const btnContinue = document.getElementById("btn-continue");

  function showScreen(name) {
    screenPassword.classList.toggle("hidden", name !== "password");
    screenMenu.classList.toggle("hidden", name !== "menu");
    screenGame.classList.toggle("hidden", name !== "game");
  }

  function sizeBadge(level) {
    const n = LEVEL_CONFIG.sizeForLevel(level);
    return n + "×" + n;
  }

  function goToGame(levelIndex) {
    showScreen("game");
    window.Game.startLevel(levelIndex);
  }

  function buildLevelGrid() {
    levelGrid.innerHTML = "";
    const cleared = Storage.getClearedSet();

    for (let i = 0; i < TOTAL_LEVELS; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-cell";
      btn.setAttribute("role", "listitem");
      if (cleared.has(i)) btn.classList.add("level-cell--cleared");
      btn.innerHTML =
        '<span class="level-cell-num">' +
        (i + 1) +
        '</span><span class="level-cell-size">' +
        sizeBadge(i) +
        "</span>";
      btn.addEventListener("click", () => {
        goToGame(i);
      });
      levelGrid.appendChild(btn);
    }

    menuSummary.textContent =
      "クリア " + Storage.clearedCount() + " / " + TOTAL_LEVELS;
    updateStorageNote();
  }

  function updateStorageNote() {
    const el = document.getElementById("menu-storage-note");
    if (!el) return;
    if (!Storage.canPersist()) {
      el.textContent =
        "プライベートモードではクリア記録は保存されません。通常のブラウザで開いてください。";
    } else {
      el.textContent =
        "水色＝クリア済み　タップでそのステージを遊べます（記録は端末に保存されます）";
    }
  }

  function openMenu() {
    buildLevelGrid();
    showScreen("menu");
  }

  function tryPassword() {
    const val = passwordInput.value.trim();
    if (Storage.checkPassword(val)) {
      Storage.setAuthed();
      passwordError.classList.add("hidden");
      openMenu();
    } else {
      passwordError.classList.remove("hidden");
      passwordInput.value = "";
      passwordInput.focus();
    }
  }

  btnPassword.addEventListener("click", tryPassword);
  passwordInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") tryPassword();
  });

  btnContinue.addEventListener("click", () => {
    goToGame(Storage.getLastLevel());
  });

  window.App = {
    showScreen,
    openMenu,
    init() {
      if (Storage.isAuthed()) {
        openMenu();
      } else {
        showScreen("password");
        passwordInput.focus();
      }
    },
  };
})();
