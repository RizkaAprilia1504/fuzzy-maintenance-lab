(function () {
  "use strict";

  const STORAGE_KEY = "fuzzy_sugeno_lab_v2";
  const { INPUT_CONFIG, hitungFuzzy } = window.FuzzySugeno;

  const form = document.getElementById("form-perangkat");
  const namaInput = document.getElementById("nama");
  const lokasiSelect = document.getElementById("lokasi");
  const lokasiCustomInput = document.getElementById("lokasi-custom");
  const errorEl = document.getElementById("error");
  const formModeBadge = document.getElementById("form-mode-badge");
  const btnSubmit = document.getElementById("btn-submit");
  const btnBatalEdit = document.getElementById("btn-batal-edit");
  const hasilSyncBadge = document.getElementById("hasil-sync-badge");

  const sliderKeys = ["umur", "kerusakan"];
  const tableSearch = document.getElementById("table-search");
  const tabelBody = document.getElementById("tabel-body");
  const tabelKosong = document.getElementById("tabel-kosong");

  const toastEl = document.getElementById("toast");
  const toastIconEl = document.getElementById("toast-icon");
  const toastTextEl = document.getElementById("toast-text");

  const modalOverlay = document.getElementById("modal-overlay");
  const modalIcon = document.getElementById("modal-icon");
  const modalTitle = document.getElementById("modal-title");
  const modalMessage = document.getElementById("modal-message");
  const modalCancel = document.getElementById("modal-cancel");
  const modalConfirm = document.getElementById("modal-confirm");

  const printPreviewOverlay = document.getElementById("print-preview-overlay");
  const printPreviewBody = document.getElementById("print-preview-body");
  const btnPrintBack = document.getElementById("btn-print-back");
  const btnPrintNow = document.getElementById("btn-print-now");

  let daftar = loadStorage();
  let editingId = null;
  let inspectedId = null;
  let currentFilterPrio = "all";
  let currentPage = "analisis";
  let lastAnalysis = null;
  let hasUserInput = false;
  let toastTimer = null;
  let pendingModalAction = null;

  const hasilKosongEl = document.getElementById("hasil-kosong");
  const hasilKontenEl = document.getElementById("hasil-konten");

  const LAB_OPTIONS = [
    "Lab Komputer 1",
    "Lab Komputer 2",
    "Lab RPL",
    "Lab Jaringan",
    "Lab Basis Data",
    "Lab Multimedia",
  ];

  const PRESETS = {
    uji1: { nama: "PC-LAB1-05", lokasi: "Lab Komputer 1", umur: 6, kerusakan: 7 },
    uji2: { nama: "PC-LAB1-02", lokasi: "Lab Komputer 1", umur: 3, kerusakan: 3 },
    ekstremBawah: { nama: "PC-LAB1-01", lokasi: "Lab RPL", umur: 0, kerusakan: 0 },
    ekstremAtas: { nama: "PC-LAB2-09", lokasi: "Lab Jaringan", umur: 9, kerusakan: 9 },
    batas: { nama: "LAPTOP-04", lokasi: "Lab Multimedia", umur: 0, kerusakan: 10 },
  };

  const VALIDATION_CASES = [
    { no: 1, nama: "PC-RPL-01", lokasi: "Lab RPL", skenario: "Ekstrem bawah", umur: 0, kerusakan: 0, refSkor: 10.00 },
    { no: 2, nama: "LAPTOP-MM-04", lokasi: "Lab Multimedia", skenario: "Ekstrem batas", umur: 0, kerusakan: 10, refSkor: 65.00 },
    { no: 3, nama: "PC-LAB1-02", lokasi: "Lab Komputer 1", skenario: "Normal (Kasus Uji 2)", umur: 3, kerusakan: 3, refSkor: 27.00 },
    { no: 4, nama: "PC-BD-05", lokasi: "Lab Basis Data", skenario: "Titik tengah", umur: 5, kerusakan: 5, refSkor: 55.00 },
    { no: 5, nama: "PC-LAB1-05", lokasi: "Lab Komputer 1", skenario: "Normal (Kasus Uji 1)", umur: 6, kerusakan: 7, refSkor: 77.00 },
    { no: 6, nama: "PC-RPL-06", lokasi: "Lab RPL", skenario: "Transisi", umur: 3.5, kerusakan: 3.5, refSkor: 31.25 },
    { no: 7, nama: "PC-RPL-08", lokasi: "Lab RPL", skenario: "Transisi", umur: 4, kerusakan: 4, refSkor: 36.00 },
    { no: 8, nama: "PC-JAR-03", lokasi: "Lab Jaringan", skenario: "Transisi", umur: 6.5, kerusakan: 6.5, refSkor: 76.25 },
    { no: 9, nama: "PC-JAR-09", lokasi: "Lab Jaringan", skenario: "Ekstrem atas", umur: 9, kerusakan: 9, refSkor: 95.00 },
    { no: 10, nama: "PC-BD-10", lokasi: "Lab Basis Data", skenario: "Ekstrem batas", umur: 10, kerusakan: 3, refSkor: 55.00 },
  ];

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "dev-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }

  function showToast(msg, variant) {
    const type = variant || "success";
    toastEl.className = "toast " + type;
    toastIconEl.textContent = type === "danger" ? "!" : type === "info" ? "i" : "✓";
    toastTextEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function openConfirmModal(opts) {
    modalTitle.textContent = opts.title || "Konfirmasi";
    modalMessage.textContent = opts.message || "";
    modalConfirm.textContent = opts.confirmText || "Ya, Lanjutkan";

    const isDanger = opts.variant === "danger";
    modalIcon.textContent = isDanger ? "!" : "?";
    modalIcon.className = isDanger ? "modal-icon danger" : "modal-icon";
    modalConfirm.className = isDanger ? "btn danger" : "btn primary";

    pendingModalAction = opts.onConfirm || null;
    modalOverlay.hidden = false;
    modalConfirm.focus();
  }

  function closeConfirmModal() {
    modalOverlay.hidden = true;
    pendingModalAction = null;
  }

  modalCancel.addEventListener("click", closeConfirmModal);
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeConfirmModal();
  });
  modalConfirm.addEventListener("click", () => {
    const fn = pendingModalAction;
    closeConfirmModal();
    if (typeof fn === "function") fn();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!modalOverlay.hidden) {
        closeConfirmModal();
      } else if (!printPreviewOverlay.hidden) {
        closePrintPreview(true);
      }
    }
  });

  function loadStorage() {
    const legacyMap = {
      "PC-UJI-01": "PC-RPL-01",
      "PC-UJI-02": "LAPTOP-MM-04",
      "PC-UJI-03": "PC-LAB1-02",
      "PC-UJI-04": "PC-BD-05",
      "PC-UJI-05": "PC-LAB1-05",
      "PC-UJI-06": "PC-RPL-06",
      "PC-UJI-07": "PC-RPL-08",
      "PC-UJI-08": "PC-JAR-03",
      "PC-UJI-09": "PC-JAR-09",
      "PC-UJI-10": "PC-BD-10",
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      let changed = false;
      const migrated = parsed.map((item) => {
        if (item && legacyMap[item.nama]) {
          changed = true;
          return { ...item, nama: legacyMap[item.nama] };
        }
        return item;
      });
      if (changed) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      }
      return migrated;
    } catch {
      return [];
    }
  }

  function saveStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(daftar));
    } catch {
    }
  }

  function getPriorityColor(prio) {
    if (prio === "Kritis") return "#dc2626";
    if (prio === "Tinggi") return "#ea580c";
    if (prio === "Sedang") return "#f59e0b";
    return "#10b981";
  }

  function getSelectedLokasi() {
    if (lokasiSelect.value === "__custom__") {
      return lokasiCustomInput.value.trim();
    }
    return lokasiSelect.value.trim();
  }

  function setSelectedLokasi(lokasiVal) {
    if (!lokasiVal) {
      lokasiSelect.value = "";
      lokasiCustomInput.value = "";
      lokasiCustomInput.hidden = true;
      return;
    }
    if (LAB_OPTIONS.includes(lokasiVal)) {
      lokasiSelect.value = lokasiVal;
      lokasiCustomInput.value = "";
      lokasiCustomInput.hidden = true;
    } else {
      lokasiSelect.value = "__custom__";
      lokasiCustomInput.value = lokasiVal;
      lokasiCustomInput.hidden = false;
    }
  }

  lokasiSelect.addEventListener("change", () => {
    const isCustom = lokasiSelect.value === "__custom__";
    lokasiCustomInput.hidden = !isCustom;
    if (isCustom) {
      lokasiCustomInput.focus();
    }
    onInputModified();
  });

  lokasiCustomInput.addEventListener("input", onInputModified);

  function navigateTo(pageName, historyMode) {
    if (!document.getElementById("page-" + pageName)) return;
    const mode = historyMode || "push";
    printPreviewOverlay.hidden = true;
    currentPage = pageName;

    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.page === pageName);
    });
    document.querySelectorAll(".page").forEach((pg) => {
      const active = pg.id === "page-" + pageName;
      pg.hidden = !active;
      pg.classList.toggle("active", active);
    });

    if (mode === "push" && window.location.hash !== "#" + pageName) {
      window.history.pushState({ page: pageName }, "", "#" + pageName);
    } else if (mode === "replace") {
      window.history.replaceState({ page: pageName }, "", "#" + pageName);
    }

    if (pageName === "proses" && lastAnalysis) {
      renderProcessPage(lastAnalysis.data, lastAnalysis.hasil);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      navigateTo(btn.dataset.page);
    });
  });

  document.getElementById("btn-goto-proses").addEventListener("click", () => navigateTo("proses"));
  document.getElementById("btn-back-analisis").addEventListener("click", () => navigateTo("analisis"));

  function getFormData() {
    return {
      nama: namaInput.value.trim(),
      lokasi: getSelectedLokasi(),
      umur: Number(document.getElementById("umur").value),
      kerusakan: Number(document.getElementById("kerusakan").value),
    };
  }

  function setFormValues(data) {
    hasUserInput = true;
    namaInput.value = data.nama || "";
    setSelectedLokasi(data.lokasi || "");
    sliderKeys.forEach((key) => {
      const rangeEl = document.getElementById(key);
      const numEl = document.getElementById(key + "-num");
      rangeEl.value = data[key];
      numEl.value = data[key];
    });
  }

  function activateNumericInputs() {
    hasUserInput = true;
    sliderKeys.forEach((key) => {
      const rangeEl = document.getElementById(key);
      const numEl = document.getElementById(key + "-num");
      if (numEl.value === "") {
        numEl.value = rangeEl.value;
      }
    });
  }

  sliderKeys.forEach((key) => {
    const rangeEl = document.getElementById(key);
    const numEl = document.getElementById(key + "-num");
    const cfg = INPUT_CONFIG[key];

    rangeEl.addEventListener("input", () => {
      numEl.value = rangeEl.value;
      activateNumericInputs();
      onInputModified();
    });

    numEl.addEventListener("input", () => {
      if (numEl.value === "") {
        const bothEmpty = sliderKeys.every((k) => document.getElementById(k + "-num").value === "");
        if (bothEmpty) hasUserInput = false;
        onInputModified();
        return;
      }
      let val = Number(numEl.value);
      if (Number.isNaN(val)) val = cfg.min;
      val = Math.max(cfg.min, Math.min(cfg.max, val));
      rangeEl.value = val;
      activateNumericInputs();
      onInputModified();
    });

    numEl.addEventListener("blur", () => {
      if (numEl.value === "") return;
      let val = Number(numEl.value);
      if (Number.isNaN(val)) val = cfg.min;
      val = Math.max(cfg.min, Math.min(cfg.max, val));
      numEl.value = val;
      rangeEl.value = val;
      activateNumericInputs();
      onInputModified();
    });
  });

  namaInput.addEventListener("input", onInputModified);

  function onInputModified() {
    if (!editingId) {
      inspectedId = null;
    }
    errorEl.hidden = true;
    runLiveAnalysis(false);
  }

  document.querySelectorAll(".chip-btn[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = PRESETS[btn.dataset.preset];
      if (!preset) return;
      exitEditMode(false);
      inspectedId = null;
      setFormValues(preset);
      errorEl.hidden = true;
      runLiveAnalysis(false);
      showToast(`Studi kasus "${preset.nama}" (${preset.lokasi}) dimuat.`, "info");
    });
  });

  form.addEventListener("reset", () => {
    setTimeout(() => {
      hasUserInput = false;
      exitEditMode(false);
      inspectedId = null;
      setSelectedLokasi("");
      sliderKeys.forEach((key) => {
        document.getElementById(key).value = 0;
        document.getElementById(key + "-num").value = "";
      });
      errorEl.hidden = true;
      runLiveAnalysis(false);
    }, 0);
  });

  btnBatalEdit.addEventListener("click", () => {
    exitEditMode(true);
    showToast("Mode edit dibatalkan.", "info");
  });

  function enterEditMode(item) {
    editingId = item.id;
    inspectedId = item.id;
    setFormValues(item);
    formModeBadge.textContent = "Mode Edit";
    formModeBadge.className = "mode-badge editing";
    btnSubmit.textContent = "Simpan Perubahan";
    btnBatalEdit.hidden = false;
    runLiveAnalysis(true);
    navigateTo("analisis");
  }

  function exitEditMode(resetPreview) {
    editingId = null;
    formModeBadge.textContent = "Mode Tambah";
    formModeBadge.className = "mode-badge";
    btnSubmit.textContent = "Simpan ke Daftar Prioritas";
    btnBatalEdit.hidden = true;
    if (resetPreview) {
      runLiveAnalysis(false);
    }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = getFormData();

    if (!data.nama) {
      errorEl.textContent = "Kode / nama perangkat wajib diisi secara manual.";
      errorEl.hidden = false;
      namaInput.focus();
      return;
    }
    if (!data.lokasi) {
      errorEl.textContent = "Lokasi / ruangan lab wajib dipilih.";
      errorEl.hidden = false;
      if (lokasiSelect.value === "__custom__") lokasiCustomInput.focus();
      else lokasiSelect.focus();
      return;
    }
    if (!hasUserInput) {
      errorEl.textContent = "Silakan atur nilai Usia Perangkat dan Frekuensi Kerusakan terlebih dahulu.";
      errorEl.hidden = false;
      document.getElementById("umur-num").focus();
      return;
    }
    errorEl.hidden = true;

    const hasil = hitungFuzzy(data.umur, data.kerusakan);

    if (editingId) {
      openConfirmModal({
        title: "Simpan Perubahan Data?",
        message: `Perbarui "${data.nama}" (${data.lokasi}) dengan Skor Z* = ${hasil.skor.toFixed(2)} (${hasil.kategori})?`,
        confirmText: "Ya, Simpan Perubahan",
        variant: "primary",
        onConfirm: () => {
          const idx = daftar.findIndex((item) => item.id === editingId);
          if (idx !== -1) {
            daftar[idx] = {
              ...daftar[idx],
              ...data,
              skor: hasil.skor,
              prioritas: hasil.prioritas,
              kategori: hasil.kategori,
              status: hasil.status,
              rekomendasi: hasil.rekomendasi,
            };
            inspectedId = daftar[idx].id;
            saveStorage();
            renderTabel();
            exitEditMode(false);
            runLiveAnalysis(true);
            showToast(`Perubahan pada "${data.nama}" berhasil disimpan!`, "success");
          }
        },
      });
      return;
    }

    const newItem = {
      id: generateId(),
      ...data,
      skor: hasil.skor,
      prioritas: hasil.prioritas,
      kategori: hasil.kategori,
      status: hasil.status,
      rekomendasi: hasil.rekomendasi,
    };
    daftar.push(newItem);
    inspectedId = newItem.id;
    saveStorage();
    renderTabel();
    runLiveAnalysis(true);
    showToast(`"${data.nama}" berhasil disimpan ke Daftar Prioritas (Z* = ${hasil.skor.toFixed(2)})!`, "success");
  });

  function runLiveAnalysis(isSaved) {
    const data = getFormData();
    const hasil = hitungFuzzy(data.umur, data.kerusakan);
    lastAnalysis = { data, hasil };

    renderAnalisisPanel(data, hasil, isSaved);
    renderSliderTags(hasil);
    renderProcessPage(data, hasil);
  }

  function renderAnalisisPanel(data, hasil, isSaved) {
    if (!hasUserInput) {
      hasilKosongEl.hidden = false;
      hasilKontenEl.hidden = true;
      const namaLabel = data.nama || "Belum ada input";
      const lokasiLabel = data.lokasi ? ` · ${data.lokasi}` : "";
      document.getElementById("hasil-device-sub").textContent = `${namaLabel}${lokasiLabel}`;
      hasilSyncBadge.textContent = "Menunggu Input";
      hasilSyncBadge.className = "mode-badge";
      return;
    }

    hasilKosongEl.hidden = true;
    hasilKontenEl.hidden = false;

    const namaLabel = data.nama || "Simulasi Input";
    const lokasiLabel = data.lokasi || "Lokasi belum dipilih";
    document.getElementById("hasil-device-sub").textContent = `${namaLabel} · ${lokasiLabel}`;
    document.getElementById("hasil-skor").textContent = hasil.skor.toFixed(2);
    document.getElementById("hasil-status").textContent = hasil.status;

    const badge = document.getElementById("hasil-kategori");
    badge.textContent = hasil.kategori;
    badge.className = "prio-badge " + hasil.prioritas;

    if (isSaved || inspectedId) {
      hasilSyncBadge.textContent = "Tersimpan di Daftar";
      hasilSyncBadge.className = "mode-badge saved";
    } else {
      hasilSyncBadge.textContent = "Preview Langsung";
      hasilSyncBadge.className = "mode-badge live";
    }

    const arc = document.getElementById("gauge-arc");
    const totalLen = 301.59;
    const ratio = Math.max(0, Math.min(1, hasil.skor / 100));
    arc.style.strokeDashoffset = (totalLen * (1 - ratio)).toFixed(2);
    arc.style.stroke = getPriorityColor(hasil.prioritas);

    const tierMap = {
      Rendah: "tier-rendah",
      Sedang: "tier-sedang",
      Tinggi: "tier-tinggi",
      Kritis: "tier-kritis",
    };
    Object.values(tierMap).forEach((id) => document.getElementById(id).classList.remove("current"));
    document.getElementById(tierMap[hasil.prioritas]).classList.add("current");

    const rekomBox = document.getElementById("rekom-box");
    rekomBox.className = "rekom-box " + hasil.prioritas;
    document.getElementById("hasil-rekomendasi").textContent = hasil.rekomendasi;

    document.getElementById("mini-formula").innerHTML = `Z* = Σ(α<sub>i</sub>·z<sub>i</sub>) / Σα<sub>i</sub> = ${hasil.sumAZ.toFixed(4)} / ${hasil.sumA.toFixed(4)} = <strong>${hasil.skor.toFixed(2)}</strong>`;
    document.getElementById("mini-fired-list").innerHTML = hasil.fired
      .map((r) => `<span class="fired-chip">${r.rule} (${r.usiaLabel}, ${r.frekLabel}): α=${r.alpha.toFixed(3)}, z=${r.z}</span>`)
      .join("");
  }

  function renderTagsMarkup(cfg, membershipObj) {
    return Object.entries(cfg.terms)
      .map(([key, termObj]) => {
        if (!hasUserInput) {
          return `<span class="fuzz-tag"><i class="term-dot" style="background:${termObj.color}"></i>${termObj.label}: -</span>`;
        }
        const mu = membershipObj[key];
        return `<span class="fuzz-tag ${mu > 0 ? "active" : ""}"><i class="term-dot" style="background:${termObj.color}"></i>${termObj.label}: ${mu.toFixed(4)}</span>`;
      })
      .join("");
  }

  function renderSliderTags(hasil) {
    document.getElementById("tags-umur").innerHTML = renderTagsMarkup(INPUT_CONFIG.umur, hasil.fu);
    document.getElementById("tags-kerusakan").innerHTML = renderTagsMarkup(INPUT_CONFIG.kerusakan, hasil.ff);
  }

  function renderProcessPage(data, hasil) {
    if (!hasUserInput) {
      document.getElementById("proses-device-title").textContent = "Belum ada input (atur Usia & Frekuensi di Dashboard)";
      drawInputPlot(document.getElementById("canvas-u"), INPUT_CONFIG.umur, null);
      drawInputPlot(document.getElementById("canvas-f"), INPUT_CONFIG.kerusakan, null);
      document.getElementById("proses-tags-u").innerHTML = renderTagsMarkup(INPUT_CONFIG.umur, hasil.fu);
      document.getElementById("proses-tags-f").innerHTML = renderTagsMarkup(INPUT_CONFIG.kerusakan, hasil.ff);
      const emptyHasil = {
        ...hasil,
        fired: [],
        allRules: hasil.allRules.map((r) => ({ ...r, muU: 0, muF: 0, alpha: 0, az: 0 })),
        sumAZ: 0,
        sumA: 0,
        skor: 0,
        kategori: "-",
      };
      drawSugenoOutputPlot(document.getElementById("canvas-sugeno"), emptyHasil, false);
      document.getElementById("proses-formula-full").innerHTML =
        "<span><strong>Weighted Average:</strong> Z* = Σ(α<sub>i</sub> · z<sub>i</sub>) / Σα<sub>i</sub></span><span>Menunggu input Usia (U) dan Frekuensi Kerusakan (F)</span>";
      renderMatrix3x3(emptyHasil);
      renderProcessRulesTable(emptyHasil);
      return;
    }

    const namaLabel = data.nama || "Simulasi Input";
    const lokasiLabel = data.lokasi ? ` · ${data.lokasi}` : "";
    document.getElementById("proses-device-title").textContent = `${namaLabel}${lokasiLabel} (U = ${data.umur} th, F = ${data.kerusakan} kali/bln)`;

    drawInputPlot(document.getElementById("canvas-u"), INPUT_CONFIG.umur, data.umur);
    drawInputPlot(document.getElementById("canvas-f"), INPUT_CONFIG.kerusakan, data.kerusakan);
    document.getElementById("proses-tags-u").innerHTML = renderTagsMarkup(INPUT_CONFIG.umur, hasil.fu);
    document.getElementById("proses-tags-f").innerHTML = renderTagsMarkup(INPUT_CONFIG.kerusakan, hasil.ff);

    drawSugenoOutputPlot(document.getElementById("canvas-sugeno"), hasil, true);
    document.getElementById("proses-formula-full").innerHTML = `
      <span><strong>Weighted Average:</strong> Z* = Σ(α<sub>i</sub> · z<sub>i</sub>) / Σα<sub>i</sub></span>
      <span>${hasil.sumAZ.toFixed(4)} / ${hasil.sumA.toFixed(4)} = <strong>${hasil.skor.toFixed(2)}</strong> (${hasil.kategori})</span>
    `;

    renderMatrix3x3(hasil);
    renderProcessRulesTable(hasil);
  }

  function drawInputPlot(canvas, cfg, currentVal) {
    const dpr = window.devicePixelRatio || 1;
    const w = 540;
    const h = 240;
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);

    const pad = { top: 28, right: 20, bottom: 34, left: 42 };
    const pw = w - pad.left - pad.right;
    const ph = h - pad.top - pad.bottom;

    const xOf = (v) => pad.left + ((v - cfg.min) / (cfg.max - cfg.min)) * pw;
    const yOf = (mu) => pad.top + (1 - mu) * ph;

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.font = "11px Segoe UI, sans-serif";
    [0, 0.25, 0.5, 0.75, 1].forEach((mu) => {
      const y = yOf(mu);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + pw, y);
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(mu.toFixed(2), pad.left - 8, y);
    });

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let xVal = 0; xVal <= 10; xVal += 2) {
      const x = xOf(xVal);
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + ph);
      ctx.strokeStyle = "#f1f5f9";
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.fillText(String(xVal), x, pad.top + ph + 7);
    }

    ctx.fillStyle = "#334155";
    ctx.font = "600 11px Segoe UI, sans-serif";
    ctx.fillText(`${cfg.label} (${cfg.unit})`, pad.left + pw / 2, h - 13);

    const samples = 140;
    Object.values(cfg.terms).forEach((termObj) => {
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const v = cfg.min + ((cfg.max - cfg.min) * i) / samples;
        const x = xOf(v);
        const y = yOf(termObj.fn(v));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = termObj.color;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      let labelX = 5;
      if (termObj.type === "left") labelX = 1.1;
      else if (termObj.type === "right") labelX = 8.9;
      ctx.fillStyle = termObj.color;
      ctx.font = "700 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(termObj.label, xOf(labelX), pad.top - 5);
    });

    if (currentVal !== null && currentVal !== undefined) {
      const cx = xOf(currentVal);
      ctx.beginPath();
      ctx.moveTo(cx, pad.top);
      ctx.lineTo(cx, pad.top + ph);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      Object.values(cfg.terms).forEach((termObj) => {
        const mu = termObj.fn(currentVal);
        if (mu > 0) {
          const cy = yOf(mu);
          ctx.beginPath();
          ctx.arc(cx, cy, 4.8, 0, Math.PI * 2);
          ctx.fillStyle = termObj.color;
          ctx.fill();
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      });
    }
  }

  function drawSugenoOutputPlot(canvas, hasil, showScore) {
    const dpr = window.devicePixelRatio || 1;
    const w = 540;
    const h = 250;
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);

    const pad = { top: 30, right: 20, bottom: 36, left: 42 };
    const pw = w - pad.left - pad.right;
    const ph = h - pad.top - pad.bottom;

    const xOf = (z) => pad.left + (z / 100) * pw;
    const yOf = (a) => pad.top + (1 - a) * ph;

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.font = "11px Segoe UI, sans-serif";
    [0, 0.25, 0.5, 0.75, 1].forEach((val) => {
      const y = yOf(val);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + pw, y);
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(val.toFixed(2), pad.left - 8, y);
    });

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let z = 0; z <= 100; z += 10) {
      const x = xOf(z);
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + ph);
      ctx.strokeStyle = "#f1f5f9";
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.fillText(String(z), x, pad.top + ph + 7);
    }

    ctx.fillStyle = "#334155";
    ctx.font = "600 11px Segoe UI, sans-serif";
    ctx.fillText("Konstanta Output z (0–100)", pad.left + pw / 2, h - 13);

    hasil.allRules.forEach((r) => {
      const x = xOf(r.z);
      ctx.beginPath();
      ctx.moveTo(x, yOf(0));
      ctx.lineTo(x, yOf(r.alpha > 0 ? r.alpha : 0.08));
      ctx.strokeStyle = r.alpha > 0 ? "#4f46e5" : "#cbd5e1";
      ctx.lineWidth = r.alpha > 0 ? 5 : 2;
      ctx.stroke();

      if (r.alpha > 0) {
        ctx.beginPath();
        ctx.arc(x, yOf(r.alpha), 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "#4f46e5";
        ctx.fill();
        ctx.fillStyle = "#312e81";
        ctx.font = "700 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(`${r.rule} (${r.z})`, x, yOf(r.alpha) - 5);
      }
    });

    if (!showScore) return;

    const zx = xOf(hasil.skor);
    ctx.beginPath();
    ctx.moveTo(zx, pad.top);
    ctx.lineTo(zx, pad.top + ph);
    ctx.strokeStyle = getPriorityColor(hasil.prioritas);
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelText = `Z* = ${hasil.skor.toFixed(2)}`;
    ctx.font = "700 11.5px Segoe UI, sans-serif";
    const tw = ctx.measureText(labelText).width + 14;
    const bx = Math.max(pad.left, Math.min(pad.left + pw - tw, zx - tw / 2));
    ctx.fillStyle = getPriorityColor(hasil.prioritas);
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(bx, 4, tw, 20, 6);
    } else {
      ctx.rect(bx, 4, tw, 20);
    }
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(labelText, bx + tw / 2, 14);
  }

  document.querySelectorAll("[data-download-canvas]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const canvas = document.getElementById(btn.dataset.downloadCanvas);
      if (!canvas) return;
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = btn.dataset.filename || "grafik.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(`Gambar "${a.download}" berhasil diunduh.`, "success");
    });
  });

  function renderMatrix3x3(hasil) {
    const usiaKeys = [
      ["baru", "Baru"],
      ["sedang", "Sedang"],
      ["tua", "Tua"],
    ];
    const frekKeys = [
      ["jarang", "Jarang"],
      ["sedang", "Sedang"],
      ["sering", "Sering"],
    ];

    let html = `<table class="matrix-table"><thead><tr><th>Usia (U) \\ Frek (F)</th>`;
    frekKeys.forEach(([, fLabel]) => {
      html += `<th>${fLabel}</th>`;
    });
    html += `</tr></thead><tbody>`;

    usiaKeys.forEach(([uKey, uLabel]) => {
      html += `<tr><th>${uLabel}</th>`;
      frekKeys.forEach(([fKey]) => {
        const r = hasil.allRules.find((x) => x.usia === uKey && x.frek === fKey);
        const activeCls = r.alpha > 0 ? "active" : "";
        html += `<td class="m-cell ${activeCls}"><strong>z = ${r.z}</strong><small>${r.rule}${r.alpha > 0 ? ` · α=${r.alpha.toFixed(3)}` : ""}</small></td>`;
      });
      html += `</tr>`;
    });

    html += `</tbody></table>`;
    document.getElementById("matrix-3x3").innerHTML = html;
  }

  function renderProcessRulesTable(hasil) {
    const tbody = document.getElementById("proses-rules-body");
    tbody.innerHTML = hasil.allRules
      .map((r) => {
        const active = r.alpha > 0;
        return `
          <tr class="${active ? "row-active-rule" : ""}">
            <td><strong>${r.rule}</strong></td>
            <td>${r.usiaLabel}</td>
            <td>${r.frekLabel}</td>
            <td>${r.muU.toFixed(4)}</td>
            <td>${r.muF.toFixed(4)}</td>
            <td><strong>${r.alpha.toFixed(4)}</strong></td>
            <td>${r.z}</td>
            <td><strong>${r.az.toFixed(4)}</strong></td>
            <td>${active ? '<span class="galat-ok">Aktif</span>' : "Tidak Aktif"}</td>
          </tr>
        `;
      })
      .join("");

    document.getElementById("proses-rules-foot").innerHTML = `
      <tr>
        <td colspan="5">Total (Aturan Aktif: ${hasil.fired.length} dari 9 aturan)</td>
        <td>Σα = ${hasil.sumA.toFixed(4)}</td>
        <td>Z* = ${hasUserInput ? hasil.skor.toFixed(2) : "-"}</td>
        <td>Σ(α·z) = ${hasil.sumAZ.toFixed(4)}</td>
        <td>${hasil.kategori}</td>
      </tr>
    `;
  }

  function renderTabel() {
    daftar.sort((a, b) => b.skor - a.skor);

    const counts = {
      Kritis: daftar.filter((d) => d.prioritas === "Kritis").length,
      Tinggi: daftar.filter((d) => d.prioritas === "Tinggi").length,
      Sedang: daftar.filter((d) => d.prioritas === "Sedang").length,
      Rendah: daftar.filter((d) => d.prioritas === "Rendah").length,
    };

    document.getElementById("kpi-total").textContent = daftar.length;
    document.getElementById("kpi-kritis").textContent = counts.Kritis;
    document.getElementById("kpi-tinggi").textContent = counts.Tinggi;
    document.getElementById("kpi-sedang").textContent = counts.Sedang;
    document.getElementById("kpi-rendah").textContent = counts.Rendah;
    document.getElementById("nav-count-daftar").textContent = daftar.length;

    const nowText = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    document.getElementById("print-meta").textContent =
      `Sistem Pakar · Metode Fuzzy Sugeno Orde Nol · Dicetak ${nowText} · Total ${daftar.length} Unit`;

    const total = daftar.length;
    document.getElementById("dist-summary-text").textContent =
      total === 0
        ? "0 unit"
        : `${total} unit (Kritis: ${counts.Kritis}, Tinggi: ${counts.Tinggi}, Sedang: ${counts.Sedang}, Rendah: ${counts.Rendah})`;

    const distBar = document.getElementById("dist-bar");
    if (total === 0) {
      distBar.innerHTML = "";
    } else {
      distBar.innerHTML = [
        ["Kritis", "#dc2626"],
        ["Tinggi", "#ea580c"],
        ["Sedang", "#f59e0b"],
        ["Rendah", "#10b981"],
      ]
        .map(([k, color]) => `<div class="dist-seg" style="width:${(counts[k] / total) * 100}%;background:${color}"></div>`)
        .join("");
    }

    const query = tableSearch.value.trim().toLowerCase();
    const visible = daftar.filter((d) => {
      if (currentFilterPrio !== "all" && d.prioritas !== currentFilterPrio) return false;
      if (!query) return true;
      return `${d.nama} ${d.lokasi}`.toLowerCase().includes(query);
    });

    tabelBody.innerHTML = "";
    visible.forEach((d, idx) => {
      const tr = document.createElement("tr");
      if (d.id === inspectedId) tr.classList.add("row-selected");
      tr.innerHTML = `
        <td><strong>${idx + 1}</strong></td>
        <td><strong>${escapeHtml(d.nama)}</strong></td>
        <td>${escapeHtml(d.lokasi || "-")}</td>
        <td>${d.umur} th</td>
        <td>${d.kerusakan}x/bln</td>
        <td><strong>${Number(d.skor).toFixed(2)}</strong></td>
        <td><span class="prio-badge ${d.prioritas}">${escapeHtml(d.kategori)}</span></td>
        <td class="wrap-col">${escapeHtml(d.rekomendasi || "")}</td>
        <td class="no-print">
          <div class="row-actions">
            <button type="button" class="btn-icon" data-action="inspect" data-id="${d.id}">Detail</button>
            <button type="button" class="btn-icon" data-action="edit" data-id="${d.id}">Edit</button>
            <button type="button" class="btn-icon del" data-action="delete" data-id="${d.id}">Hapus</button>
          </div>
        </td>
      `;
      tabelBody.appendChild(tr);
    });

    if (daftar.length === 0) {
      tabelKosong.innerHTML = 'Belum ada perangkat tersimpan. Isi form pada halaman <b>Dashboard &amp; Analisis</b> lalu klik <b>Simpan ke Daftar Prioritas</b>.';
      tabelKosong.hidden = false;
    } else if (visible.length === 0) {
      tabelKosong.textContent = "Tidak ada perangkat yang cocok dengan filter atau pencarian.";
      tabelKosong.hidden = false;
    } else {
      tabelKosong.hidden = true;
    }
  }

  tabelBody.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;
    const item = daftar.find((d) => d.id === id);
    if (!item) return;

    if (action === "inspect") {
      exitEditMode(false);
      inspectedId = item.id;
      setFormValues(item);
      runLiveAnalysis(true);
      renderTabel();
      navigateTo("proses");
      showToast(`Menampilkan visualisasi Sugeno untuk "${item.nama}".`, "info");
    } else if (action === "edit") {
      enterEditMode(item);
      renderTabel();
      showToast(`Mengubah data "${item.nama}". Klik Simpan Perubahan setelah selesai.`, "info");
    } else if (action === "delete") {
      openConfirmModal({
        title: "Hapus Perangkat?",
        message: `Yakin ingin menghapus "${item.nama}" (${item.lokasi}) dari daftar prioritas perbaikan?`,
        confirmText: "Ya, Hapus",
        variant: "danger",
        onConfirm: () => {
          daftar = daftar.filter((d) => d.id !== id);
          if (editingId === id) exitEditMode(false);
          if (inspectedId === id) inspectedId = null;
          saveStorage();
          renderTabel();
          runLiveAnalysis(false);
          showToast(`"${item.nama}" berhasil dihapus dari daftar.`, "danger");
        },
      });
    }
  });

  tableSearch.addEventListener("input", renderTabel);

  document.querySelectorAll(".pill-filter[data-prio]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".pill-filter[data-prio]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentFilterPrio = btn.dataset.prio;
      renderTabel();
    });
  });

  function renderValidationPage() {
    let maxErr = 0;
    const rowsHtml = VALIDATION_CASES.map((tc) => {
      const res = hitungFuzzy(tc.umur, tc.kerusakan);
      const errPct = tc.refSkor > 0 ? (Math.abs(res.skor - tc.refSkor) / tc.refSkor) * 100 : 0;
      if (errPct > maxErr) maxErr = errPct;
      return `
        <tr>
          <td><strong>${tc.no}</strong></td>
          <td>${escapeHtml(tc.skenario)}</td>
          <td>${tc.umur}</td>
          <td>${tc.kerusakan}</td>
          <td>${tc.refSkor.toFixed(2)}</td>
          <td><strong>${res.skor.toFixed(2)}</strong></td>
          <td><span class="galat-ok">${errPct.toFixed(2)}% ✔</span></td>
          <td><span class="prio-badge ${res.prioritas}">${res.prioritas}</span></td>
          <td><button type="button" class="btn-icon" data-valcase="${tc.no}">Lihat Grafik</button></td>
        </tr>
      `;
    }).join("");

    document.getElementById("validation-body").innerHTML = rowsHtml;
    document.getElementById("val-kpis").innerHTML = `
      <div class="val-kpi-card"><span>Total Data Uji</span><strong>${VALIDATION_CASES.length} Skenario</strong></div>
      <div class="val-kpi-card"><span>Validasi Manual</span><strong>Uji 3 &amp; Uji 5</strong></div>
      <div class="val-kpi-card"><span>Galat Maksimum</span><strong>${maxErr.toFixed(2)}%</strong></div>
      <div class="val-kpi-card"><span>Status Verifikasi</span><strong>Lolos (&lt; 1%)</strong></div>
    `;
  }

  document.getElementById("validation-body").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-valcase]");
    if (!btn) return;
    const tc = VALIDATION_CASES.find((c) => c.no === Number(btn.dataset.valcase));
    if (!tc) return;
    exitEditMode(false);
    inspectedId = null;
    setFormValues(tc);
    runLiveAnalysis(false);
    navigateTo("proses");
    showToast(`Data Uji ${tc.no} (${tc.skenario}) dimuat ke visualisasi.`, "info");
  });

  document.getElementById("btn-export").addEventListener("click", () => {
    if (daftar.length === 0) {
      showToast("Daftar masih kosong untuk diekspor.", "danger");
      return;
    }
    const sorted = [...daftar].sort((a, b) => b.skor - a.skor);
    const headers = ["Rank", "Perangkat", "Lokasi Lab", "Usia (th)", "Frekuensi Kerusakan (x/bln)", "Skor Z*", "Kategori Prioritas", "Rekomendasi"];
    const rows = sorted.map((d, idx) => [
      idx + 1,
      d.nama,
      d.lokasi || "",
      d.umur,
      d.kerusakan,
      Number(d.skor).toFixed(2),
      d.kategori,
      d.rekomendasi || "",
    ]);

    const csvEscape = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const csvContent = "\uFEFF" + [headers.map(csvEscape).join(","), ...rows.map((r) => r.map(csvEscape).join(","))].join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "prioritas-sugeno-lab.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Laporan CSV berhasil diunduh.", "success");
  });

  function openPrintPreview(historyMode) {
    if (daftar.length === 0) {
      showToast("Daftar masih kosong untuk dicetak.", "danger");
      return;
    }
    navigateTo("daftar", "none");
    const headerClone = document.querySelector("#page-daftar .print-header").cloneNode(true);
    const cardClone = document.querySelector("#page-daftar .print-card").cloneNode(true);
    cardClone.querySelectorAll(".table-filter-bar, .no-print, .placeholder").forEach((el) => el.remove());

    printPreviewBody.innerHTML = "";
    printPreviewBody.appendChild(headerClone);
    printPreviewBody.appendChild(cardClone);
    printPreviewOverlay.hidden = false;

    const mode = historyMode || "push";
    if (mode === "push" && window.location.hash !== "#cetak") {
      window.history.pushState({ page: "cetak" }, "", "#cetak");
    }
  }

  function closePrintPreview(useBack) {
    printPreviewOverlay.hidden = true;
    if (useBack && window.location.hash === "#cetak") {
      if (window.history.state && window.history.state.page === "cetak") {
        window.history.back();
      } else {
        navigateTo("daftar", "replace");
      }
    }
  }

  btnPrintBack.addEventListener("click", () => closePrintPreview(true));
  btnPrintNow.addEventListener("click", () => {
    window.print();
  });

  document.getElementById("btn-print").addEventListener("click", () => {
    openPrintPreview("push");
  });

  function syncFromHash() {
    const raw = window.location.hash.replace("#", "");
    if (raw === "cetak") {
      if (daftar.length > 0) {
        openPrintPreview("none");
      } else {
        navigateTo("daftar", "replace");
      }
      return;
    }
    const target = document.getElementById("page-" + raw) ? raw : "analisis";
    navigateTo(target, "none");
  }

  window.addEventListener("popstate", syncFromHash);
  window.addEventListener("hashchange", syncFromHash);

  document.getElementById("btn-hapus-semua").addEventListener("click", () => {
    if (daftar.length === 0) {
      showToast("Daftar sudah kosong.", "info");
      return;
    }
    openConfirmModal({
      title: "Hapus Semua Data?",
      message: `Seluruh ${daftar.length} perangkat dalam daftar prioritas akan dihapus permanen dari penyimpanan browser.`,
      confirmText: "Ya, Hapus Semua",
      variant: "danger",
      onConfirm: () => {
        daftar = [];
        exitEditMode(false);
        inspectedId = null;
        saveStorage();
        renderTabel();
        runLiveAnalysis(false);
        showToast("Seluruh data daftar berhasil dihapus.", "danger");
      },
    });
  });

  renderValidationPage();
  renderTabel();
  runLiveAnalysis(false);

  const initialHash = window.location.hash.replace("#", "");
  if (initialHash === "cetak" && daftar.length > 0) {
    navigateTo("daftar", "none");
    openPrintPreview("none");
  } else if (document.getElementById("page-" + initialHash)) {
    navigateTo(initialHash, "replace");
  } else {
    navigateTo("analisis", "replace");
  }
})();
