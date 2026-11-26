(() => {
  "use strict";

  const STORAGE_KEY = "do_buc_pwa_state_v1";
  const TOTAL_ITEMS = 36;
  const PAGE_SIZE = 18;
  const ROWS_PER_COL = 6;
  const VALUES = Array.from({ length: TOTAL_ITEMS }, (_, i) =>
    Number((2.2 + i * 0.1).toFixed(1))
  );

  function round1(val) {
    return (Math.floor(val * 10 + 0.5000001) / 10).toFixed(1);
  }

  function stepRollText(txt, delta) {
    const cleaned = txt.trim();
    if (!cleaned) return delta > 0 ? "1" : "";

    let idx = cleaned.length - 1;
    while (idx >= 0 && /\d/.test(cleaned[idx])) {
      idx -= 1;
    }
    const prefix = cleaned.slice(0, idx + 1);
    const num = cleaned.slice(idx + 1);
    if (!num) return cleaned;

    const newN = Number.parseInt(num, 10) + delta;
    if (newN <= 0 && !prefix) return "";
    return prefix + String(Math.max(0, newN)).padStart(num.length, "0");
  }

  function calculateStats(counts) {
    const total = counts.reduce((acc, c) => acc + c, 0);
    if (total <= 0) {
      return {
        total: 0,
        minT: "0.00",
        minCao: "0.00",
        maxT: "0.00",
        maxCao: "0.00",
        avgT: "0.00",
        avgCao: "0.00",
      };
    }

    let mn = Infinity;
    let mx = -Infinity;
    let sumVal = 0;

    for (let i = 0; i < TOTAL_ITEMS; i += 1) {
      const c = counts[i];
      if (c > 0) {
        const v = VALUES[i];
        if (v < mn) mn = v;
        if (v > mx) mx = v;
        sumVal += v * c;
      }
    }

    const avg = sumVal / total;
    return {
      total,
      minT: round1(mn),
      minCao: round1(mn * 0.9),
      maxT: round1(mx),
      maxCao: round1(mx * 0.9),
      avgT: avg.toFixed(2),
      avgCao: (avg * 0.9).toFixed(2),
    };
  }

  function formatNow() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${dd}/${mm} ${hh}:${mi}`;
  }

  function loadState() {
    const fallback = {
      history: [],
      counts: new Array(TOTAL_ITEMS).fill(0),
      roll: "",
      isModeT: true,
      offset: 0,
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      const counts =
        Array.isArray(parsed.counts) && parsed.counts.length === TOTAL_ITEMS
          ? parsed.counts.map((c) => Math.max(0, Number.parseInt(c, 10) || 0))
          : fallback.counts;
      const history = Array.isArray(parsed.history) ? parsed.history : [];
      const offset = Math.max(0, Math.min(18, Number.parseInt(parsed.offset, 10) || 0));
      return {
        history,
        counts,
        roll: typeof parsed.roll === "string" ? parsed.roll : "",
        isModeT: typeof parsed.isModeT === "boolean" ? parsed.isModeT : true,
        offset,
      };
    } catch {
      return fallback;
    }
  }

  const state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  // DOM References
  const el = {
    btnLog: document.getElementById("btnLog"),
    lblHistoryBadge: document.getElementById("lblHistoryBadge"),
    lblTotal: document.getElementById("lblTotal"),
    btnRollMinus: document.getElementById("btnRollMinus"),
    inpRoll: document.getElementById("inpRoll"),
    btnRollPlus: document.getElementById("btnRollPlus"),
    btnSave: document.getElementById("btnSave"),

    cardMinT: document.getElementById("cardMinT"),
    cardMinCao: document.getElementById("cardMinCao"),
    cardMaxT: document.getElementById("cardMaxT"),
    cardMaxCao: document.getElementById("cardMaxCao"),
    cardAvgT: document.getElementById("cardAvgT"),
    cardAvgCao: document.getElementById("cardAvgCao"),

    valMinT: document.getElementById("valMinT"),
    valMinCao: document.getElementById("valMinCao"),
    valMaxT: document.getElementById("valMaxT"),
    valMaxCao: document.getElementById("valMaxCao"),
    valAvgT: document.getElementById("valAvgT"),
    valAvgCao: document.getElementById("valAvgCao"),

    btnPrev: document.getElementById("btnPrev"),
    btnMode: document.getElementById("btnMode"),
    btnNext: document.getElementById("btnNext"),
    lblRange: document.getElementById("lblRange"),
    lblOfflineStatus: document.getElementById("lblOfflineStatus"),
    gridContainer: document.getElementById("gridContainer"),

    historyModal: document.getElementById("historyModal"),
    historyList: document.getElementById("historyList"),
    btnCopyHistory: document.getElementById("btnCopyHistory"),
    btnExportCsv: document.getElementById("btnExportCsv"),
    btnClearHistory: document.getElementById("btnClearHistory"),
    btnCloseHistory: document.getElementById("btnCloseHistory"),

    confirmModal: document.getElementById("confirmModal"),
    btnConfirmCancel: document.getElementById("btnConfirmCancel"),
    btnConfirmOk: document.getElementById("btnConfirmOk"),

    toast: document.getElementById("toast"),
  };

  let toastTimer = null;
  function showToast(msg, bg = "#1e293b") {
    el.toast.textContent = msg;
    el.toast.style.background = bg;
    el.toast.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 1900);
  }

  // Build 3x6 Grid once
  const valBtns = [];
  const cntBoxes = [];

  for (let col = 0; col < 3; col += 1) {
    const colEl = document.createElement("div");
    colEl.className = "grid-col";

    for (let row = 0; row < ROWS_PER_COL; row += 1) {
      const slot = col * ROWS_PER_COL + row;
      const rowEl = document.createElement("div");
      rowEl.className = "cell-row";

      const vBtn = document.createElement("button");
      vBtn.type = "button";
      vBtn.className = "val-btn";
      vBtn.addEventListener("click", () => changeCount(slot, 1));

      const cBox = document.createElement("div");
      cBox.className = "cnt-box";
      cBox.textContent = "0";

      const mBtn = document.createElement("button");
      mBtn.type = "button";
      mBtn.className = "minus-btn";
      mBtn.textContent = "-";
      mBtn.setAttribute("aria-label", "Giảm 1");
      mBtn.addEventListener("click", () => changeCount(slot, -1));

      rowEl.append(vBtn, cBox, mBtn);
      colEl.appendChild(rowEl);

      valBtns[slot] = vBtn;
      cntBoxes[slot] = cBox;
    }

    el.gridContainer.appendChild(colEl);
  }

  function changeCount(slot, delta) {
    const idx = state.offset + slot;
    if (state.counts[idx] + delta < 0) return;
    state.counts[idx] += delta;
    refreshGrid();
    refreshStats();
    saveState();
  }

  function refreshGrid() {
    for (let s = 0; s < PAGE_SIZE; s += 1) {
      const idx = state.offset + s;
      const c = state.counts[idx];
      valBtns[s].textContent = VALUES[idx].toFixed(1);
      cntBoxes[s].textContent = String(c);
      valBtns[s].classList.toggle("active", c > 0);
      cntBoxes[s].classList.toggle("active", c > 0);
    }

    el.btnPrev.disabled = state.offset <= 0;
    el.btnNext.disabled = state.offset >= 18;
    const startVal = VALUES[state.offset].toFixed(1);
    const endVal = VALUES[state.offset + PAGE_SIZE - 1].toFixed(1);
    el.lblRange.textContent = `Hiển thị: ${startVal} – ${endVal}`;
  }

  function refreshStats() {
    const stats = calculateStats(state.counts);
    el.lblTotal.textContent = String(stats.total);
    el.lblHistoryBadge.textContent = `Sổ: ${state.history.length}`;

    el.valMinT.textContent = stats.minT;
    el.valMinCao.textContent = stats.minCao;
    el.valMaxT.textContent = stats.maxT;
    el.valMaxCao.textContent = stats.maxCao;
    el.valAvgT.textContent = stats.avgT;
    el.valAvgCao.textContent = stats.avgCao;
  }

  function refreshModeUI() {
    const cards = [
      el.cardMinT,
      el.cardMinCao,
      el.cardMaxT,
      el.cardMaxCao,
      el.cardAvgT,
      el.cardAvgCao,
    ];
    cards.forEach((c) => {
      c.className = "stat-card";
    });

    if (state.isModeT) {
      el.btnMode.textContent = "Máy đo Bục (T)";
      el.btnMode.classList.remove("cao");
      el.cardMinT.classList.add("t-min");
      el.cardMaxT.classList.add("t-max");
      el.cardAvgT.classList.add("t-avg");
      el.cardMinCao.classList.add("dim");
      el.cardMaxCao.classList.add("dim");
      el.cardAvgCao.classList.add("dim");
    } else {
      el.btnMode.textContent = "Máy đo Bục (Cao)";
      el.btnMode.classList.add("cao");
      el.cardMinT.classList.add("dim");
      el.cardMaxT.classList.add("dim");
      el.cardAvgT.classList.add("dim");
      el.cardMinCao.classList.add("cao-min");
      el.cardMaxCao.classList.add("cao-max");
      el.cardAvgCao.classList.add("cao-avg");
    }
  }

  function renderHistory() {
    el.historyList.innerHTML = "";
    if (state.history.length === 0) {
      const empty = document.createElement("div");
      empty.className = "history-empty";
      empty.textContent = "Chưa có dữ liệu trong sổ.";
      el.historyList.appendChild(empty);
      return;
    }

    state.history.forEach((item, idx) => {
      const card = document.createElement("div");
      card.className = "history-item";

      const info = document.createElement("div");
      const summary = document.createElement("div");
      summary.className = "history-summary";
      summary.textContent = item.summary || "-";

      const meta = document.createElement("div");
      meta.className = "history-meta";
      meta.textContent = `Máy: ${item.mode || "T"}  •  Số mẫu: ${item.total || 0}  •  ${item.createdAt || ""}`;
      info.append(summary, meta);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "icon-action danger";
      delBtn.textContent = "Xóa";
      delBtn.addEventListener("click", () => {
        state.history.splice(idx, 1);
        saveState();
        renderHistory();
        refreshStats();
      });

      card.append(info, delBtn);
      el.historyList.appendChild(card);
    });
  }

  function updateNetworkStatus() {
    if (navigator.onLine) {
      el.lblOfflineStatus.textContent = "Online";
      el.lblOfflineStatus.classList.remove("offline");
    } else {
      el.lblOfflineStatus.textContent = "Offline";
      el.lblOfflineStatus.classList.add("offline");
    }
  }

  // Event Listeners
  el.inpRoll.value = state.roll;
  el.inpRoll.addEventListener("input", () => {
    state.roll = el.inpRoll.value;
    saveState();
  });

  el.btnRollMinus.addEventListener("click", () => {
    state.roll = stepRollText(el.inpRoll.value, -1);
    el.inpRoll.value = state.roll;
    saveState();
  });

  el.btnRollPlus.addEventListener("click", () => {
    state.roll = stepRollText(el.inpRoll.value, 1);
    el.inpRoll.value = state.roll;
    saveState();
  });

  el.btnSave.addEventListener("click", () => {
    const stats = calculateStats(state.counts);
    if (stats.total > 0) {
      const roll = el.inpRoll.value.trim() || String(state.history.length + 1);
      const vMin = state.isModeT ? stats.minT : stats.minCao;
      const vMax = state.isModeT ? stats.maxT : stats.maxCao;
      const vAvg = state.isModeT ? stats.avgT : stats.avgCao;
      const summary = `C${roll}: ${vMin}-${vMax} TB:${vAvg}`;

      state.history.unshift({
        roll,
        mode: state.isModeT ? "T" : "Cao",
        total: stats.total,
        min: vMin,
        max: vMax,
        avg: vAvg,
        summary,
        createdAt: formatNow(),
      });

      state.roll = stepRollText(el.inpRoll.value, 1);
      el.inpRoll.value = state.roll;
      showToast(`Đã lưu ${summary}`, "#15803d");
    } else {
      showToast("Đã làm mới bộ đếm");
    }

    state.counts.fill(0);
    refreshGrid();
    refreshStats();
    saveState();
  });

  el.btnPrev.addEventListener("click", () => {
    state.offset = Math.max(0, state.offset - 6);
    refreshGrid();
    saveState();
  });

  el.btnNext.addEventListener("click", () => {
    state.offset = Math.min(18, state.offset + 6);
    refreshGrid();
    saveState();
  });

  el.btnMode.addEventListener("click", () => {
    state.isModeT = !state.isModeT;
    refreshModeUI();
    saveState();
  });

  el.btnLog.addEventListener("click", () => {
    renderHistory();
    el.historyModal.classList.remove("hidden");
  });

  el.btnCloseHistory.addEventListener("click", () => {
    el.historyModal.classList.add("hidden");
  });

  el.historyModal.addEventListener("click", (e) => {
    if (e.target === el.historyModal) el.historyModal.classList.add("hidden");
  });

  el.btnCopyHistory.addEventListener("click", async () => {
    if (state.history.length === 0) {
      showToast("Sổ trống, không có gì để sao chép");
      return;
    }
    const text = state.history
      .map(
        (item) =>
          `${item.summary} (Máy ${item.mode}, n=${item.total}, ${item.createdAt})`
      )
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showToast("Đã sao chép toàn bộ sổ", "#084298");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast("Đã sao chép toàn bộ sổ", "#084298");
    }
  });

  el.btnExportCsv.addEventListener("click", () => {
    if (state.history.length === 0) {
      showToast("Sổ trống, chưa thể xuất CSV");
      return;
    }
    const header = "MaCuon,May,SoMau,Min,Max,TrungBinh,ThoiGian\n";
    const rows = state.history
      .map((i) =>
        [i.roll, i.mode, i.total, i.min, i.max, i.avg, i.createdAt]
          .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + header + rows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "do-buc-lich-su.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Đã xuất file CSV", "#084298");
  });

  el.btnClearHistory.addEventListener("click", () => {
    if (state.history.length === 0) return;
    el.confirmModal.classList.remove("hidden");
  });

  el.btnConfirmCancel.addEventListener("click", () => {
    el.confirmModal.classList.add("hidden");
  });

  el.btnConfirmOk.addEventListener("click", () => {
    state.history = [];
    saveState();
    renderHistory();
    refreshStats();
    el.confirmModal.classList.add("hidden");
    showToast("Đã xóa toàn bộ sổ lịch sử");
  });

  window.addEventListener("online", updateNetworkStatus);
  window.addEventListener("offline", updateNetworkStatus);

  // Register Service Worker for offline mode
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        // Ignore registration errors in unsupported contexts
      });
    });
  }

  refreshGrid();
  refreshStats();
  refreshModeUI();
  updateNetworkStatus();
})();
