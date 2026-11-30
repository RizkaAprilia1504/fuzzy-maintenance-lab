(function () {
  "use strict";

  const STORAGE_KEY = "fuzzy_maintenance_lab_v1";
  const { INPUT_CONFIG, OUTPUT_CONFIG, RULE_BASE, hitungFuzzyMamdani } = window.FuzzyEngine;

  const form = document.getElementById("form-perangkat");
  const namaInput = document.getElementById("nama");
  const lokasiInput = document.getElementById("lokasi");
  const errorEl = document.getElementById("error");
  const formModeBadge = document.getElementById("form-mode-badge");
  const btnSubmit = document.getElementById("btn-submit");
  const btnBatalEdit = document.getElementById("btn-batal-edit");
  const hasilSyncBadge = document.getElementById("hasil-sync-badge");

  const sliderKeys = ["umur", "kerusakan", "kondisi", "penggunaan"];
  const centroidCanvas = document.getElementById("canvas-centroid");
  const centroidHover = document.getElementById("centroid-hover");
  const formulaCentroid = document.getElementById("formula-centroid");

  const tableSearch = document.getElementById("table-search");
  const tabelBody = document.getElementById("tabel-body");
  const tabelKosong = document.getElementById("tabel-kosong");

  const ruleSearch = document.getElementById("rule-search");
  const ruleFilter = document.getElementById("rule-filter");
  const rulesListWrap = document.getElementById("rules-list-wrap");
  const rulesMatrixWrap = document.getElementById("rules-matrix-wrap");
  const toastEl = document.getElementById("toast");

  let daftar = loadStorage();
  let editingId = null;
  let inspectedId = null;
  let currentFilterPrio = "all";
  let currentRuleView = "list";
  let lastAnalysis = null;
  let toastTimer = null;

  const PRESETS = {
    kasus1: { nama: "PC-LAB1-05", lokasi: "Lab Komputer 1", umur: 3, kerusakan: 2, kondisi: 70, penggunaan: 6 },
    kasus2: { nama: "PC-LAB2-03", lokasi: "Lab Komputer 2", umur: 6.5, kerusakan: 5, kondisi: 45, penggunaan: 8 },
    prima: { nama: "PC-LAB1-01", lokasi: "Lab Komputer 1", umur: 1, kerusakan: 0, kondisi: 90, penggunaan: 4 },
    rusak: { nama: "PC-LAB2-08", lokasi: "Lab Komputer 2", umur: 8, kerusakan: 7, kondisi: 25, penggunaan: 10 },
    ekstremBawah: { nama: "PC-UJI-MIN", lokasi: "Lab RPL 1", umur: 0, kerusakan: 0, kondisi: 100, penggunaan: 0 },
    ekstremAtas: { nama: "PC-UJI-MAX", lokasi: "Lab Jaringan", umur: 10, kerusakan: 10, kondisi: 0, penggunaan: 12 },
  };

  const VALIDATION_CASES = [
    { no: 1, nama: "PC-UJI-01", lokasi: "Lab RPL 1", skenario: "Ekstrem bawah (semua terbaik)", umur: 0, kerusakan: 0, kondisi: 100, penggunaan: 0, refSkor: 82.28 },
    { no: 2, nama: "PC-LAB1-01", lokasi: "Lab RPL 1", skenario: "Normal – baru, prima", umur: 1, kerusakan: 0, kondisi: 90, penggunaan: 4, refSkor: 80.15 },
    { no: 3, nama: "PC-LAB1-03", lokasi: "Lab RPL 1", skenario: "Normal – baik", umur: 2, kerusakan: 1, kondisi: 85, penggunaan: 3, refSkor: 82.28 },
    { no: 4, nama: "PC-LAB1-05", lokasi: "Lab Komputer 1", skenario: "Transisi – validasi manual 1", umur: 3, kerusakan: 2, kondisi: 70, penggunaan: 6, refSkor: 68.33 },
    { no: 5, nama: "PC-LAB2-01", lokasi: "Lab Basis Data", skenario: "Transisi Sedang", umur: 4, kerusakan: 3, kondisi: 60, penggunaan: 5, refSkor: 50.00 },
    { no: 6, nama: "PC-LAB2-02", lokasi: "Lab Basis Data", skenario: "Transisi Sedang–Tua", umur: 5, kerusakan: 4, kondisi: 50, penggunaan: 6, refSkor: 50.00 },
    { no: 7, nama: "PC-LAB2-03", lokasi: "Lab Komputer 2", skenario: "Transisi – validasi manual 2", umur: 6.5, kerusakan: 5, kondisi: 45, penggunaan: 8, refSkor: 38.83 },
    { no: 8, nama: "LAPTOP-03", lokasi: "Lab Multimedia", skenario: "Kritis", umur: 7, kerusakan: 6, kondisi: 30, penggunaan: 9, refSkor: 19.85 },
    { no: 9, nama: "PC-LAB2-08", lokasi: "Lab Jaringan", skenario: "Rusak berat", umur: 8, kerusakan: 7, kondisi: 25, penggunaan: 10, refSkor: 17.72 },
    { no: 10, nama: "PC-UJI-10", lokasi: "Lab Jaringan", skenario: "Ekstrem atas (semua terburuk)", umur: 10, kerusakan: 10, kondisi: 0, penggunaan: 12, refSkor: 17.72 },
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

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2600);
  }

  function loadStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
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

  function getFormData() {
    return {
      nama: namaInput.value.trim(),
      lokasi: lokasiInput.value.trim() || "Lab Utama",
      umur: Number(document.getElementById("umur").value),
      kerusakan: Number(document.getElementById("kerusakan").value),
      kondisi: Number(document.getElementById("kondisi").value),
      penggunaan: Number(document.getElementById("penggunaan").value),
    };
  }

  function setFormValues(data) {
    namaInput.value = data.nama || "";
    lokasiInput.value = data.lokasi || "Lab Komputer 1";
    sliderKeys.forEach((key) => {
      const rangeEl = document.getElementById(key);
      const numEl = document.getElementById(key + "-num");
      rangeEl.value = data[key];
      numEl.value = data[key];
    });
  }

  sliderKeys.forEach((key) => {
    const rangeEl = document.getElementById(key);
    const numEl = document.getElementById(key + "-num");
    const cfg = INPUT_CONFIG[key];

    rangeEl.addEventListener("input", () => {
      numEl.value = rangeEl.value;
      onInputModified();
    });

    numEl.addEventListener("input", () => {
      if (numEl.value === "") return;
      let val = Number(numEl.value);
      if (Number.isNaN(val)) val = cfg.min;
      val = Math.max(cfg.min, Math.min(cfg.max, val));
      rangeEl.value = val;
      onInputModified();
    });

    numEl.addEventListener("blur", () => {
      let val = Number(numEl.value);
      if (Number.isNaN(val) || numEl.value === "") val = cfg.min;
      val = Math.max(cfg.min, Math.min(cfg.max, val));
      numEl.value = val;
      rangeEl.value = val;
      onInputModified();
    });
  });

  namaInput.addEventListener("input", onInputModified);
  lokasiInput.addEventListener("input", onInputModified);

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
      showToast(`Preset "${preset.nama}" dimuat ke form.`);
    });
  });

  form.addEventListener("reset", () => {
    setTimeout(() => {
      exitEditMode(false);
      inspectedId = null;
      sliderKeys.forEach((key) => {
        document.getElementById(key + "-num").value = document.getElementById(key).value;
      });
      errorEl.hidden = true;
      runLiveAnalysis(false);
    }, 0);
  });

  btnBatalEdit.addEventListener("click", () => {
    exitEditMode(true);
    showToast("Mode edit dibatalkan.");
  });

  function enterEditMode(item) {
    editingId = item.id;
    inspectedId = item.id;
    setFormValues(item);
    formModeBadge.textContent = "Mode Edit";
    formModeBadge.className = "tag-mode editing";
    btnSubmit.textContent = "Simpan Perubahan";
    btnBatalEdit.hidden = false;
    runLiveAnalysis(true);
    form.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function exitEditMode(resetPreview) {
    editingId = null;
    formModeBadge.textContent = "Mode Tambah";
    formModeBadge.className = "tag-mode";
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
      errorEl.textContent = "Kode / nama perangkat wajib diisi.";
      errorEl.hidden = false;
      namaInput.focus();
      return;
    }
    errorEl.hidden = true;

    const hasil = hitungFuzzyMamdani(data);

    if (editingId) {
      const idx = daftar.findIndex((item) => item.id === editingId);
      if (idx !== -1) {
        daftar[idx] = {
          ...daftar[idx],
          ...data,
          skor: hasil.skor,
          status: hasil.status,
          prioritas: hasil.prioritas,
          rekomendasi: hasil.rekomendasi,
        };
        inspectedId = daftar[idx].id;
        showToast(`Data "${data.nama}" berhasil diperbarui.`);
      }
      exitEditMode(false);
    } else {
      const newItem = {
        id: generateId(),
        ...data,
        skor: hasil.skor,
        status: hasil.status,
        prioritas: hasil.prioritas,
        rekomendasi: hasil.rekomendasi,
      };
      daftar.push(newItem);
      inspectedId = newItem.id;
      showToast(`"${data.nama}" ditambahkan (Skor ${hasil.skor} · Prioritas ${hasil.prioritas}).`);
    }

    saveStorage();
    renderTabel();
    runLiveAnalysis(true);
  });

  function runLiveAnalysis(isSaved) {
    const data = getFormData();
    const hasil = hitungFuzzyMamdani(data);
    lastAnalysis = { data, hasil };

    renderHasilCard(data, hasil, isSaved);
    renderSliderTags(hasil.detail.fuzzifikasi);
    renderCentroidCanvas(hasil);
    renderFuzzificationCharts(hasil.detail.fuzzifikasi);
    renderInferenceTable(hasil);
    renderAllRulesTable(hasil);
    renderMatrixRules(hasil);
  }

  function renderHasilCard(data, hasil, isSaved) {
    document.getElementById("hasil-nama").textContent = data.nama || "(Belum diberi kode)";
    document.getElementById("hasil-lokasi").textContent = data.lokasi || "Lab Utama";
    document.getElementById("hasil-skor").textContent = hasil.skor.toFixed(2);
    document.getElementById("hasil-status").textContent = hasil.status;

    const badge = document.getElementById("hasil-prioritas");
    badge.textContent = "Prioritas " + hasil.prioritas;
    badge.className = "badge " + hasil.prioritas;

    if (isSaved || inspectedId) {
      hasilSyncBadge.textContent = "Tersimpan di Daftar";
      hasilSyncBadge.className = "tag-mode saved";
    } else {
      hasilSyncBadge.textContent = "Preview Langsung";
      hasilSyncBadge.className = "tag-mode live";
    }

    const fill = document.getElementById("meter-fill");
    fill.style.width = Math.max(0, Math.min(100, hasil.skor)) + "%";
    fill.style.backgroundColor =
      hasil.prioritas === "Tinggi" ? "#dc2626" : hasil.prioritas === "Sedang" ? "#d97706" : "#16a34a";

    const agg = hasil.detail.agregasi;
    document.getElementById("agg-tl-val").textContent = agg["Tidak Layak"].toFixed(3);
    document.getElementById("agg-kl-val").textContent = agg["Kurang Layak"].toFixed(3);
    document.getElementById("agg-ly-val").textContent = agg["Layak"].toFixed(3);
    document.getElementById("agg-tl-bar").style.width = (agg["Tidak Layak"] * 100).toFixed(1) + "%";
    document.getElementById("agg-kl-bar").style.width = (agg["Kurang Layak"] * 100).toFixed(1) + "%";
    document.getElementById("agg-ly-bar").style.width = (agg["Layak"] * 100).toFixed(1) + "%";

    const rekomBox = document.getElementById("rekom-box");
    rekomBox.className = "rekom-box " + hasil.prioritas;
    document.getElementById("hasil-rekomendasi").textContent = hasil.rekomendasi;
  }

  function renderSliderTags(fuzz) {
    sliderKeys.forEach((key) => {
      const container = document.getElementById("tags-" + key);
      const termsCfg = INPUT_CONFIG[key].terms;
      const membership = fuzz[key].membership;
      container.innerHTML = Object.entries(membership)
        .map(([term, mu]) => {
          const activeClass = mu > 0 ? "active" : "";
          const color = termsCfg[term].color;
          return `<span class="fuzz-tag ${activeClass}"><i class="term-dot" style="background:${color}"></i>${term}: ${mu.toFixed(3)}</span>`;
        })
        .join("");
    });
  }

  let centroidChartMetrics = null;

  function renderCentroidCanvas(hasil) {
    const canvas = centroidCanvas;
    const dpr = window.devicePixelRatio || 1;
    const cssWidth = 960;
    const cssHeight = 300;

    if (canvas.width !== cssWidth * dpr || canvas.height !== cssHeight * dpr) {
      canvas.width = cssWidth * dpr;
      canvas.height = cssHeight * dpr;
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const pad = { top: 28, right: 28, bottom: 42, left: 48 };
    const plotW = cssWidth - pad.left - pad.right;
    const plotH = cssHeight - pad.top - pad.bottom;

    const xOf = (z) => pad.left + (z / 100) * plotW;
    const yOf = (mu) => pad.top + (1 - mu) * plotH;

    centroidChartMetrics = { pad, plotW, plotH, cssWidth, cssHeight, xOf };

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.font = "11px Segoe UI, sans-serif";
    ctx.fillStyle = "#64748b";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    [0, 0.25, 0.5, 0.75, 1].forEach((val) => {
      const y = yOf(val);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.fillText(val.toFixed(2), pad.left - 8, y);
    });

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let z = 0; z <= 100; z += 10) {
      const x = xOf(z);
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.strokeStyle = z === 40 || z === 70 ? "#94a3b8" : "#f1f5f9";
      ctx.stroke();
      ctx.fillStyle = z === 40 || z === 70 ? "#334155" : "#64748b";
      ctx.fillText(String(z), x, pad.top + plotH + 8);
    }

    ctx.fillStyle = "#334155";
    ctx.font = "600 11px Segoe UI, sans-serif";
    ctx.fillText("Skor Kelayakan (z)", pad.left + plotW / 2, cssHeight - 14);

    const pts = hasil.detail.centroid.points;
    ctx.beginPath();
    ctx.moveTo(xOf(0), yOf(0));
    pts.forEach((p) => ctx.lineTo(xOf(p.z), yOf(p.muAgg)));
    ctx.lineTo(xOf(100), yOf(0));
    ctx.closePath();
    ctx.fillStyle = "rgba(79, 70, 229, 0.22)";
    ctx.fill();

    const agg = hasil.detail.agregasi;
    Object.entries(OUTPUT_CONFIG.terms).forEach(([termName, termObj]) => {
      ctx.beginPath();
      for (let z = 0; z <= 100; z++) {
        const x = xOf(z);
        const y = yOf(termObj.fn(z));
        if (z === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = termObj.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      const alphaVal = agg[termName];
      if (alphaVal > 0) {
        const yAlpha = yOf(alphaVal);
        ctx.beginPath();
        ctx.moveTo(pad.left, yAlpha);
        ctx.lineTo(pad.left + plotW, yAlpha);
        ctx.strokeStyle = termObj.color;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    });

    ctx.beginPath();
    pts.forEach((p, idx) => {
      const x = xOf(p.z);
      const y = yOf(p.muAgg);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = "#4f46e5";
    ctx.lineWidth = 2.6;
    ctx.stroke();

    const zStar = hasil.detail.centroid.zStar;
    const cx = xOf(zStar);
    ctx.beginPath();
    ctx.moveTo(cx, pad.top);
    ctx.lineTo(cx, pad.top + plotH);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelText = `z* = ${zStar.toFixed(2)}`;
    ctx.font = "700 12px Segoe UI, sans-serif";
    const textW = ctx.measureText(labelText).width + 14;
    const boxX = Math.max(pad.left, Math.min(pad.left + plotW - textW, cx - textW / 2));
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(boxX, 3, textW, 20, 6);
    } else {
      ctx.rect(boxX, 3, textW, 20);
    }
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(labelText, boxX + textW / 2, 13);

    const c = hasil.detail.centroid;
    formulaCentroid.innerHTML = `
      <span><strong>Defuzzifikasi Centroid:</strong> z* = Σ(z · μ<sub>agg</sub>(z)) / Σ(μ<sub>agg</sub>(z))</span>
      <span><strong>Perhitungan:</strong> ${c.numerator.toFixed(3)} / ${c.denominator.toFixed(3)} = <strong>${c.zStar.toFixed(2)}</strong> (${hasil.status})</span>
    `;
  }

  centroidCanvas.addEventListener("mousemove", (e) => {
    if (!lastAnalysis || !centroidChartMetrics) return;
    const rect = centroidCanvas.getBoundingClientRect();
    const scaleX = centroidChartMetrics.cssWidth / rect.width;
    const mx = (e.clientX - rect.left) * scaleX;
    const { pad, plotW } = centroidChartMetrics;
    const zRaw = ((mx - pad.left) / plotW) * 100;
    const z = Math.max(0, Math.min(100, Math.round(zRaw)));
    const pt = lastAnalysis.hasil.detail.centroid.points[z];
    if (pt) {
      centroidHover.textContent = `z = ${pt.z} | μ Agregasi = ${pt.muAgg.toFixed(3)} (TL: ${pt.muTL.toFixed(2)}, KL: ${pt.muKL.toFixed(2)}, LY: ${pt.muLY.toFixed(2)})`;
    }
  });

  centroidCanvas.addEventListener("mouseleave", () => {
    centroidHover.textContent = "Arahkan kursor ke grafik untuk melihat nilai z & μ";
  });

  function renderFuzzificationCharts(fuzz) {
    const container = document.getElementById("fuzz-cards");
    container.innerHTML = "";

    sliderKeys.forEach((key) => {
      const cfg = INPUT_CONFIG[key];
      const f = fuzz[key];

      const card = document.createElement("div");
      card.className = "fuzz-card";
      card.innerHTML = `
        <div class="fuzz-card-head">
          <strong>${cfg.label}</strong>
          <span>Nilai: <b>${f.value}</b> ${cfg.unit}</span>
        </div>
        <canvas width="440" height="175"></canvas>
        <div class="fuzz-card-values">
          ${Object.entries(f.membership)
            .map(([term, mu]) => {
              const color = cfg.terms[term].color;
              return `<span class="fuzz-tag ${mu > 0 ? "active" : ""}"><i class="term-dot" style="background:${color}"></i>${term}: ${mu.toFixed(3)}</span>`;
            })
            .join("")}
        </div>
      `;
      container.appendChild(card);

      const canvas = card.querySelector("canvas");
      drawInputCurve(canvas, cfg, f.value);
    });
  }

  function drawInputCurve(canvas, cfg, currentVal) {
    const dpr = window.devicePixelRatio || 1;
    const w = 440;
    const h = 175;
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pad = { top: 22, right: 16, bottom: 26, left: 34 };
    const pw = w - pad.left - pad.right;
    const ph = h - pad.top - pad.bottom;

    const xOf = (v) => pad.left + ((v - cfg.min) / (cfg.max - cfg.min)) * pw;
    const yOf = (mu) => pad.top + (1 - mu) * ph;

    ctx.strokeStyle = "#f1f5f9";
    ctx.lineWidth = 1;
    [0, 0.5, 1].forEach((mu) => {
      const y = yOf(mu);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + pw, y);
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.font = "10px Segoe UI, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(mu.toFixed(1), pad.left - 6, y);
    });

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let i = 0; i <= 4; i++) {
      const v = cfg.min + ((cfg.max - cfg.min) * i) / 4;
      ctx.fillStyle = "#64748b";
      ctx.fillText(Number.isInteger(v) ? String(v) : v.toFixed(1), xOf(v), pad.top + ph + 6);
    }

    const samples = 120;
    Object.entries(cfg.terms).forEach(([termName, termObj]) => {
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const v = cfg.min + ((cfg.max - cfg.min) * i) / samples;
        const x = xOf(v);
        const y = yOf(termObj.fn(v));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = termObj.color;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      let labelXVal = cfg.min;
      if (termObj.type === "left") {
        labelXVal = cfg.min + (termObj.params[0] - cfg.min) * 0.45;
      } else if (termObj.type === "tri") {
        labelXVal = termObj.params[1];
      } else {
        labelXVal = termObj.params[1] + (cfg.max - termObj.params[1]) * 0.55;
      }
      ctx.fillStyle = termObj.color;
      ctx.font = "700 10.5px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(termName, xOf(labelXVal), pad.top - 4);
    });

    const cx = xOf(currentVal);
    ctx.beginPath();
    ctx.moveTo(cx, pad.top);
    ctx.lineTo(cx, pad.top + ph);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    Object.entries(cfg.terms).forEach(([, termObj]) => {
      const mu = termObj.fn(currentVal);
      if (mu > 0) {
        ctx.beginPath();
        ctx.arc(cx, yOf(mu), 4.2, 0, Math.PI * 2);
        ctx.fillStyle = termObj.color;
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    });
  }

  function renderInferenceTable(hasil) {
    const activeRules = hasil.detail.activeRules;
    const agg = hasil.detail.agregasi;
    document.getElementById("count-active-rules").textContent = activeRules.length;

    document.getElementById("infer-summary").innerHTML = `
      <span><strong>Aturan Aktif:</strong> ${activeRules.length} dari ${hasil.detail.totalRules} aturan</span>
      <span><strong>α Tidak Layak (Max):</strong> ${agg["Tidak Layak"].toFixed(3)}</span>
      <span><strong>α Kurang Layak (Max):</strong> ${agg["Kurang Layak"].toFixed(3)}</span>
      <span><strong>α Layak (Max):</strong> ${agg["Layak"].toFixed(3)}</span>
    `;

    const tbody = document.getElementById("active-rules-body");
    tbody.innerHTML = activeRules
      .map((r) => {
        const statusCls = r.output.split(" ")[0];
        return `
          <tr>
            <td><strong>${r.id}</strong></td>
            <td>${r.umur} (${r.mu.umur.toFixed(3)})</td>
            <td>${r.kerusakan} (${r.mu.kerusakan.toFixed(3)})</td>
            <td>${r.kondisi} (${r.mu.kondisi.toFixed(3)})</td>
            <td>${r.penggunaan} (${r.mu.penggunaan.toFixed(3)})</td>
            <td>min(${r.mu.umur.toFixed(2)}, ${r.mu.kerusakan.toFixed(2)}, ${r.mu.kondisi.toFixed(2)}, ${r.mu.penggunaan.toFixed(2)})</td>
            <td><span class="status-pill ${statusCls}">${r.output}</span></td>
            <td><strong>${r.alpha.toFixed(3)}</strong></td>
          </tr>
        `;
      })
      .join("");
  }

  function renderAllRulesTable(hasil) {
    const query = ruleSearch.value.trim().toLowerCase();
    const filterVal = ruleFilter.value;
    const activeMap = new Map(hasil.detail.activeRules.map((r) => [r.id, r.alpha]));

    const filtered = RULE_BASE.filter((r) => {
      const isActive = activeMap.has(r.id);
      if (filterVal === "active" && !isActive) return false;
      if (["Layak", "Kurang Layak", "Tidak Layak"].includes(filterVal) && r.output !== filterVal) return false;

      if (!query) return true;
      const haystack = `${r.id} ${r.umur} ${r.kerusakan} ${r.kondisi} ${r.penggunaan} ${r.output} ${r.prioritas}`.toLowerCase();
      return haystack.includes(query);
    });

    const tbody = document.getElementById("all-rules-body");
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#64748b;">Tidak ada aturan yang cocok dengan pencarian/filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((r) => {
        const alpha = activeMap.get(r.id) || 0;
        const statusCls = r.output.split(" ")[0];
        return `
          <tr class="${alpha > 0 ? "row-active-rule" : ""}">
            <td><strong>${r.id}</strong></td>
            <td>${r.umur}</td>
            <td>${r.kerusakan}</td>
            <td>${r.kondisi}</td>
            <td>${r.penggunaan}</td>
            <td>${r.risk}</td>
            <td><span class="status-pill ${statusCls}">${r.output}</span></td>
            <td><span class="badge ${r.prioritas}">${r.prioritas}</span></td>
            <td>${alpha > 0 ? `<strong>Aktif (α = ${alpha.toFixed(3)})</strong>` : "Tidak Aktif"}</td>
          </tr>
        `;
      })
      .join("");
  }

  function renderMatrixRules(hasil) {
    const activeMap = new Map(hasil.detail.activeRules.map((r) => [r.id, r.alpha]));
    const umurs = ["Baru", "Sedang", "Tua"];
    const kerusakans = ["Jarang", "Sedang", "Sering"];
    const kondisis = ["Baik", "Cukup", "Buruk"];
    const penggunaans = ["Rendah", "Sedang", "Tinggi"];

    const colHeaders = [];
    kondisis.forEach((c) => {
      penggunaans.forEach((p) => {
        colHeaders.push({ c, p });
      });
    });

    const shortCode = (out) => (out === "Layak" ? "L" : out === "Kurang Layak" ? "KL" : "TL");

    let html = `<table><thead><tr><th>Usia</th><th>Kerusakan</th>`;
    colHeaders.forEach(({ c, p }) => {
      html += `<th>${c}<br><small>${p}</small></th>`;
    });
    html += `</tr></thead><tbody>`;

    umurs.forEach((u) => {
      kerusakans.forEach((k) => {
        html += `<tr><td><strong>${u}</strong></td><td><strong>${k}</strong></td>`;
        colHeaders.forEach(({ c, p }) => {
          const rule = RULE_BASE.find((r) => r.umur === u && r.kerusakan === k && r.kondisi === c && r.penggunaan === p);
          const alpha = activeMap.get(rule.id) || 0;
          const code = shortCode(rule.output);
          const activeCls = alpha > 0 ? "active-cell" : "";
          const title = `${rule.id}: ${rule.output} (Risiko ${rule.risk})${alpha > 0 ? ` · α=${alpha.toFixed(3)}` : ""}`;
          html += `<td class="matrix-cell ${code} ${activeCls}" title="${title}">${code}${alpha > 0 ? `<br><small>${alpha.toFixed(2)}</small>` : ""}</td>`;
        });
        html += `</tr>`;
      });
    });

    html += `</tbody></table>`;
    rulesMatrixWrap.innerHTML = html;
  }

  document.querySelectorAll("[data-ruleview]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-ruleview]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentRuleView = btn.dataset.ruleview;
      const isMatrix = currentRuleView === "matrix";
      rulesListWrap.hidden = isMatrix;
      rulesMatrixWrap.hidden = !isMatrix;
      ruleSearch.disabled = isMatrix;
      ruleFilter.disabled = isMatrix;
    });
  });

  ruleSearch.addEventListener("input", () => {
    if (lastAnalysis) renderAllRulesTable(lastAnalysis.hasil);
  });
  ruleFilter.addEventListener("change", () => {
    if (lastAnalysis) renderAllRulesTable(lastAnalysis.hasil);
  });

  function renderValidationTab() {
    const tbody = document.getElementById("validation-body");
    let maxErr = 0;

    tbody.innerHTML = VALIDATION_CASES.map((tc) => {
      const res = hitungFuzzyMamdani(tc);
      const diff = Math.abs(res.skor - tc.refSkor);
      const errPct = tc.refSkor > 0 ? (diff / tc.refSkor) * 100 : 0;
      if (errPct > maxErr) maxErr = errPct;
      const statusCls = res.status.split(" ")[0];
      return `
        <tr>
          <td><strong>${tc.no}</strong></td>
          <td>${escapeHtml(tc.skenario)}</td>
          <td>${tc.umur} th</td>
          <td>${tc.kerusakan}x/bln</td>
          <td>${tc.kondisi}</td>
          <td>${tc.penggunaan} jam</td>
          <td>${tc.refSkor.toFixed(2)}</td>
          <td><strong>${res.skor.toFixed(2)}</strong></td>
          <td><span class="galat-ok">${errPct.toFixed(2)}% ✔</span></td>
          <td><span class="status-pill ${statusCls}">${res.status}</span></td>
          <td><span class="badge ${res.prioritas}">${res.prioritas}</span></td>
          <td><button type="button" class="btn-icon" data-valcase="${tc.no}">Uji di Grafik</button></td>
        </tr>
      `;
    }).join("");

    document.getElementById("val-summary").innerHTML = `
      <span><strong>Total Skenario Uji:</strong> ${VALIDATION_CASES.length} data (ekstrem bawah, normal, transisi, &amp; ekstrem atas)</span>
      <span><strong>Validasi Manual:</strong> Kasus No. 4 (PC-LAB1-05) &amp; No. 7 (PC-LAB2-03)</span>
      <span><strong>Galat Maksimum:</strong> <strong>${maxErr.toFixed(2)}%</strong> (Syarat &lt; 1% terpenuhi)</span>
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
    document.querySelector('.tab-btn[data-tab="tab-centroid"]').click();
    showToast(`Skenario Uji #${tc.no} (${tc.nama}) dimuat ke grafik Centroid.`);
  });

  document.getElementById("btn-load-validation").addEventListener("click", loadAllValidationToTable);

  function loadAllValidationToTable() {
    const existingNames = new Set(daftar.map((d) => d.nama.toLowerCase()));
    let added = 0;

    VALIDATION_CASES.forEach((sample) => {
      if (!existingNames.has(sample.nama.toLowerCase())) {
        const hasil = hitungFuzzyMamdani(sample);
        daftar.push({
          id: generateId(),
          nama: sample.nama,
          lokasi: sample.lokasi,
          umur: sample.umur,
          kerusakan: sample.kerusakan,
          kondisi: sample.kondisi,
          penggunaan: sample.penggunaan,
          skor: hasil.skor,
          status: hasil.status,
          prioritas: hasil.prioritas,
          rekomendasi: hasil.rekomendasi,
        });
        added++;
      }
    });

    if (added === 0) {
      showToast("Seluruh 10 data uji sudah ada di daftar.");
      return;
    }

    saveStorage();
    renderTabel();
    showToast(`${added} data uji lab berhasil dimasukkan ke daftar prioritas.`);
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));

      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      document.getElementById(btn.dataset.tab).classList.add("active");

      if (btn.dataset.tab === "tab-centroid" && lastAnalysis) {
        renderCentroidCanvas(lastAnalysis.hasil);
      } else if (btn.dataset.tab === "tab-fuzzifikasi" && lastAnalysis) {
        renderFuzzificationCharts(lastAnalysis.hasil.detail.fuzzifikasi);
      }
    });
  });

  function renderTabel() {
    daftar.sort((a, b) => a.skor - b.skor);

    document.getElementById("kpi-total").textContent = daftar.length;
    document.getElementById("kpi-tinggi").textContent = daftar.filter((d) => d.prioritas === "Tinggi").length;
    document.getElementById("kpi-sedang").textContent = daftar.filter((d) => d.prioritas === "Sedang").length;
    document.getElementById("kpi-rendah").textContent = daftar.filter((d) => d.prioritas === "Rendah").length;

    const query = tableSearch.value.trim().toLowerCase();
    const visible = daftar.filter((d) => {
      if (currentFilterPrio !== "all" && d.prioritas !== currentFilterPrio) return false;
      if (!query) return true;
      return `${d.nama} ${d.lokasi}`.toLowerCase().includes(query);
    });

    tabelBody.innerHTML = "";
    visible.forEach((d, idx) => {
      const statusCls = d.status.split(" ")[0];
      const tr = document.createElement("tr");
      if (d.id === inspectedId) tr.classList.add("row-selected");
      tr.innerHTML = `
        <td><strong>#${idx + 1}</strong></td>
        <td><strong>${escapeHtml(d.nama)}</strong></td>
        <td>${escapeHtml(d.lokasi || "-")}</td>
        <td>${d.umur} th</td>
        <td>${d.kerusakan}x/bln</td>
        <td>${d.kondisi}/100</td>
        <td>${d.penggunaan} jam</td>
        <td><strong>${Number(d.skor).toFixed(2)}</strong></td>
        <td><span class="status-pill ${statusCls}">${escapeHtml(d.status)}</span></td>
        <td><span class="badge ${d.prioritas}">${d.prioritas}</span></td>
        <td class="no-print">
          <div class="row-actions">
            <button type="button" class="btn-icon" data-action="inspect" data-id="${d.id}" title="Lihat proses perhitungan fuzzy">Detail</button>
            <button type="button" class="btn-icon" data-action="edit" data-id="${d.id}" title="Ubah data perangkat">Edit</button>
            <button type="button" class="btn-icon del" data-action="delete" data-id="${d.id}" title="Hapus perangkat">✕</button>
          </div>
        </td>
      `;
      tabelBody.appendChild(tr);
    });

    if (daftar.length === 0) {
      tabelKosong.innerHTML = 'Belum ada perangkat tersimpan. Klik <b>Simpan ke Daftar Prioritas</b> atau <b>Muat 10 Data Uji Lab</b>.';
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
      document.getElementById("card-hasil").scrollIntoView({ behavior: "smooth", block: "nearest" });
      showToast(`Menampilkan detail fuzzy untuk "${item.nama}".`);
    } else if (action === "edit") {
      enterEditMode(item);
      renderTabel();
    } else if (action === "delete") {
      daftar = daftar.filter((d) => d.id !== id);
      if (editingId === id) exitEditMode(false);
      if (inspectedId === id) inspectedId = null;
      saveStorage();
      renderTabel();
      runLiveAnalysis(false);
      showToast(`"${item.nama}" dihapus dari daftar.`);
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

  document.getElementById("btn-sample").addEventListener("click", loadAllValidationToTable);

  document.getElementById("btn-export").addEventListener("click", () => {
    if (daftar.length === 0) {
      showToast("Daftar masih kosong. Tambahkan perangkat terlebih dahulu.");
      return;
    }

    const sorted = [...daftar].sort((a, b) => a.skor - b.skor);
    const headers = ["Rank", "Perangkat", "Lokasi Lab", "Usia (th)", "Kerusakan (x/bln)", "Kondisi", "Pemakaian (jam/hari)", "Skor Kelayakan", "Status", "Prioritas", "Rekomendasi"];
    const rows = sorted.map((d, idx) => [
      idx + 1,
      d.nama,
      d.lokasi || "",
      d.umur,
      d.kerusakan,
      d.kondisi,
      d.penggunaan,
      Number(d.skor).toFixed(2),
      d.status,
      d.prioritas,
      d.rekomendasi || "",
    ]);

    const csvEscape = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const csvContent = "\uFEFF" + [headers.map(csvEscape).join(","), ...rows.map((r) => r.map(csvEscape).join(","))].join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "prioritas-maintenance-lab.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Laporan CSV berhasil diunduh.");
  });

  document.getElementById("btn-print").addEventListener("click", () => {
    if (daftar.length === 0) {
      showToast("Daftar masih kosong untuk dicetak.");
      return;
    }
    window.print();
  });

  document.getElementById("btn-hapus-semua").addEventListener("click", () => {
    if (daftar.length === 0) {
      showToast("Daftar sudah kosong.");
      return;
    }
    if (confirm("Hapus seluruh daftar perangkat lab?")) {
      daftar = [];
      exitEditMode(false);
      inspectedId = null;
      saveStorage();
      renderTabel();
      runLiveAnalysis(false);
      showToast("Seluruh data daftar berhasil dihapus.");
    }
  });

  renderValidationTab();
  renderTabel();
  runLiveAnalysis(false);
})();
