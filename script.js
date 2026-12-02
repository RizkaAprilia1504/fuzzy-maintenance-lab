(function () {
  "use strict";

  const STORAGE_KEY = "fuzzy_maintenance_lab_sugeno_v1";
  const { INPUT_CONFIG, RULE_BASE, hitungFuzzySugeno } = window.FuzzyEngine;

  const form = document.getElementById("form-perangkat");
  const namaInput = document.getElementById("nama");
  const lokasiInput = document.getElementById("lokasi");
  const errorEl = document.getElementById("error");
  const formModeBadge = document.getElementById("form-mode-badge");
  const btnSubmit = document.getElementById("btn-submit");
  const btnBatalEdit = document.getElementById("btn-batal-edit");
  const hasilSyncBadge = document.getElementById("hasil-sync-badge");

  const sliderKeys = ["umur", "kerusakan"];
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
    kasus1: { nama: "PC-LAB1-05", lokasi: "Lab Komputer 1", umur: 6, kerusakan: 7 },
    kasus2: { nama: "PC-LAB2-03", lokasi: "Lab Komputer 2", umur: 3, kerusakan: 3 },
    prima: { nama: "PC-LAB1-01", lokasi: "Lab Komputer 1", umur: 1, kerusakan: 1 },
    rusak: { nama: "PC-LAB2-08", lokasi: "Lab Komputer 2", umur: 8, kerusakan: 8 },
    ekstremBawah: { nama: "PC-UJI-MIN", lokasi: "Lab RPL 1", umur: 0, kerusakan: 0 },
    ekstremAtas: { nama: "PC-UJI-MAX", lokasi: "Lab Jaringan", umur: 9, kerusakan: 9 },
  };

  const VALIDATION_CASES = [
    { no: 1, nama: "PC-UJI-01", lokasi: "Lab RPL 1", skenario: "Ekstrem bawah", umur: 0, kerusakan: 0, refSkor: 10.0 },
    { no: 2, nama: "PC-UJI-02", lokasi: "Lab RPL 1", skenario: "Ekstrem batas", umur: 0, kerusakan: 10, refSkor: 65.0 },
    { no: 3, nama: "PC-UJI-03", lokasi: "Lab Komputer 2", skenario: "Normal (Kasus Uji 2)", umur: 3, kerusakan: 3, refSkor: 27.0 },
    { no: 4, nama: "PC-UJI-04", lokasi: "Lab Basis Data", skenario: "Titik tengah", umur: 5, kerusakan: 5, refSkor: 55.0 },
    { no: 5, nama: "PC-UJI-05", lokasi: "Lab Komputer 1", skenario: "Normal (Kasus Uji 1)", umur: 6, kerusakan: 7, refSkor: 77.0 },
    { no: 6, nama: "PC-UJI-06", lokasi: "Lab Basis Data", skenario: "Transisi", umur: 3.5, kerusakan: 3.5, refSkor: 31.25 },
    { no: 7, nama: "PC-UJI-07", lokasi: "Lab Multimedia", skenario: "Transisi", umur: 4, kerusakan: 4, refSkor: 34.0 },
    { no: 8, nama: "PC-UJI-08", lokasi: "Lab Jaringan", skenario: "Transisi", umur: 6.5, kerusakan: 6.5, refSkor: 76.25 },
    { no: 9, nama: "PC-UJI-09", lokasi: "Lab Jaringan", skenario: "Ekstrem atas", umur: 9, kerusakan: 9, refSkor: 95.0 },
    { no: 10, nama: "PC-UJI-10", lokasi: "Lab RPL 1", skenario: "Ekstrem batas", umur: 10, kerusakan: 3, refSkor: 55.0 },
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
    if (!toastEl) return;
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
      // Abaikan jika storage penuh atau diblokir
    }
  }

  function getFormData() {
    const umurEl = document.getElementById("umur");
    const kerusakanEl = document.getElementById("kerusakan");
    return {
      nama: namaInput ? namaInput.value.trim() : "",
      lokasi: lokasiInput && lokasiInput.value.trim() ? lokasiInput.value.trim() : "Lab Komputer 1",
      umur: umurEl ? Number(umurEl.value) : 0,
      kerusakan: kerusakanEl ? Number(kerusakanEl.value) : 0,
    };
  }

  function setFormValues(data) {
    if (namaInput) namaInput.value = data.nama || "";
    if (lokasiInput) lokasiInput.value = data.lokasi || "Lab Komputer 1";
    sliderKeys.forEach((key) => {
      const rangeEl = document.getElementById(key);
      const numEl = document.getElementById(key + "-num");
      const val = data[key] ?? INPUT_CONFIG[key].min;
      if (rangeEl) rangeEl.value = val;
      if (numEl) numEl.value = val;
    });
  }

  sliderKeys.forEach((key) => {
    const rangeEl = document.getElementById(key);
    const numEl = document.getElementById(key + "-num");
    const cfg = INPUT_CONFIG[key];

    if (rangeEl) {
      rangeEl.addEventListener("input", () => {
        if (numEl) numEl.value = rangeEl.value;
        onInputModified();
      });
    }

    if (numEl) {
      numEl.addEventListener("input", () => {
        if (numEl.value === "") return;
        let val = Number(numEl.value);
        if (Number.isNaN(val)) val = cfg.min;
        val = Math.max(cfg.min, Math.min(cfg.max, val));
        if (rangeEl) rangeEl.value = val;
        onInputModified();
      });

      numEl.addEventListener("blur", () => {
        let val = Number(numEl.value);
        if (Number.isNaN(val) || numEl.value === "") val = cfg.min;
        val = Math.max(cfg.min, Math.min(cfg.max, val));
        numEl.value = val;
        if (rangeEl) rangeEl.value = val;
        onInputModified();
      });
    }
  });

  if (namaInput) namaInput.addEventListener("input", onInputModified);
  if (lokasiInput) lokasiInput.addEventListener("input", onInputModified);

  function onInputModified() {
    if (!editingId) {
      inspectedId = null;
    }
    if (errorEl) errorEl.hidden = true;
    runLiveAnalysis(false);
  }

  document.querySelectorAll(".chip-btn[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = PRESETS[btn.dataset.preset];
      if (!preset) return;
      exitEditMode(false);
      inspectedId = null;
      setFormValues(preset);
      if (errorEl) errorEl.hidden = true;
      runLiveAnalysis(false);
      showToast(`Preset "${preset.nama}" dimuat ke form.`);
    });
  });

  if (form) {
    form.addEventListener("reset", () => {
      setTimeout(() => {
        exitEditMode(false);
        inspectedId = null;
        sliderKeys.forEach((key) => {
          const rangeEl = document.getElementById(key);
          const numEl = document.getElementById(key + "-num");
          if (rangeEl && numEl) numEl.value = rangeEl.value;
        });
        if (errorEl) errorEl.hidden = true;
        runLiveAnalysis(false);
      }, 0);
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = getFormData();
      if (!data.nama) {
        if (errorEl) {
          errorEl.textContent = "Kode / nama perangkat wajib diisi.";
          errorEl.hidden = false;
        }
        if (namaInput) namaInput.focus();
        return;
      }
      if (errorEl) errorEl.hidden = true;

      const hasil = hitungFuzzySugeno(data);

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
        showToast(`"${data.nama}" ditambahkan (Skor Z* ${hasil.skor.toFixed(2)} · ${hasil.status}).`);
      }

      saveStorage();
      renderTabel();
      runLiveAnalysis(true);
    });
  }

  if (btnBatalEdit) {
    btnBatalEdit.addEventListener("click", () => {
      exitEditMode(true);
      showToast("Mode edit dibatalkan.");
    });
  }

  function enterEditMode(item) {
    editingId = item.id;
    inspectedId = item.id;
    setFormValues(item);
    if (formModeBadge) {
      formModeBadge.textContent = "Mode Edit";
      formModeBadge.className = "tag-mode editing";
    }
    if (btnSubmit) btnSubmit.textContent = "Simpan Perubahan";
    if (btnBatalEdit) btnBatalEdit.hidden = false;
    runLiveAnalysis(true);
    if (form) form.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function exitEditMode(resetPreview) {
    editingId = null;
    if (formModeBadge) {
      formModeBadge.textContent = "Mode Tambah";
      formModeBadge.className = "tag-mode";
    }
    if (btnSubmit) btnSubmit.textContent = "Simpan ke Daftar Prioritas";
    if (btnBatalEdit) btnBatalEdit.hidden = true;
    if (resetPreview) {
      runLiveAnalysis(false);
    }
  }

  function prioritasColor(prio) {
    if (prio === "Kritis" || prio === "Tinggi") return "#dc2626";
    if (prio === "Sedang") return "#d97706";
    return "#16a34a";
  }

  function runLiveAnalysis(isSaved) {
    const data = getFormData();
    const hasil = hitungFuzzySugeno(data);
    lastAnalysis = { data, hasil };

    renderHasilCard(data, hasil, isSaved);
    renderSliderTags(hasil.detail.fuzzifikasi);
    renderSugenoOutputChart(hasil);
    renderFuzzificationCharts(hasil.detail.fuzzifikasi);
    renderInferenceTable(hasil);
    renderAllRulesTable(hasil);
    renderMatrixRules(hasil);
  }

  function renderHasilCard(data, hasil, isSaved) {
    const elNama = document.getElementById("hasil-nama");
    const elLokasi = document.getElementById("hasil-lokasi");
    const elSkor = document.getElementById("hasil-skor");
    const elStatus = document.getElementById("hasil-status");
    const badge = document.getElementById("hasil-prioritas");
    const fill = document.getElementById("meter-fill");
    const rekomBox = document.getElementById("rekom-box");
    const elRekom = document.getElementById("hasil-rekomendasi");

    if (elNama) elNama.textContent = data.nama || "(Belum diberi kode)";
    if (elLokasi) elLokasi.textContent = data.lokasi || "Lab Komputer 1";
    if (elSkor) elSkor.textContent = hasil.skor.toFixed(2);
    if (elStatus) elStatus.textContent = hasil.status;

    if (badge) {
      badge.textContent = hasil.status;
      badge.className = "badge " + hasil.prioritas;
    }

    if (hasilSyncBadge) {
      if (isSaved || inspectedId) {
        hasilSyncBadge.textContent = "Tersimpan di Daftar";
        hasilSyncBadge.className = "tag-mode saved";
      } else {
        hasilSyncBadge.textContent = "Preview Langsung";
        hasilSyncBadge.className = "tag-mode live";
      }
    }

    if (fill) {
      fill.style.width = Math.max(0, Math.min(100, hasil.skor)) + "%";
      fill.style.backgroundColor = prioritasColor(hasil.prioritas);
    }

    if (rekomBox) rekomBox.className = "rekom-box " + hasil.prioritas;
    if (elRekom) elRekom.textContent = hasil.rekomendasi;
  }

  function renderSliderTags(fuzz) {
    sliderKeys.forEach((key) => {
      const container = document.getElementById("tags-" + key);
      if (!container) return;
      const termsCfg = INPUT_CONFIG[key].terms;
      const membership = fuzz[key].membership;
      container.innerHTML = Object.entries(membership)
        .map(([term, mu]) => {
          const activeClass = mu > 0 ? "active" : "";
          const color = termsCfg[term].color;
          return `<span class="fuzz-tag ${activeClass}"><i class="term-dot" style="background:${color}"></i>${term}: ${mu.toFixed(4)}</span>`;
        })
        .join("");
    });
  }

  function renderSugenoOutputChart(hasil) {
    if (!centroidCanvas) return;
    const canvas = centroidCanvas;
    const dpr = window.devicePixelRatio || 1;
    const cssWidth = 960;
    const cssHeight = 260;

    if (canvas.width !== cssWidth * dpr || canvas.height !== cssHeight * dpr) {
      canvas.width = cssWidth * dpr;
      canvas.height = cssHeight * dpr;
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const pad = { top: 30, right: 32, bottom: 44, left: 52 };
    const plotW = cssWidth - pad.left - pad.right;
    const plotH = cssHeight - pad.top - pad.bottom;

    const xOf = (z) => pad.left + (z / 100) * plotW;
    const yOf = (alpha) => pad.top + (1 - alpha) * plotH;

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
      ctx.strokeStyle = "#f1f5f9";
      ctx.stroke();
      ctx.fillStyle = "#475569";
      ctx.fillText(String(z), x, pad.top + plotH + 8);
    }

    ctx.fillStyle = "#334155";
    ctx.font = "600 11px Segoe UI, sans-serif";
    ctx.fillText("Skor Prioritas Perbaikan (z)", pad.left + plotW / 2, cssHeight - 14);

    RULE_BASE.forEach((r) => {
      const rx = xOf(r.z);
      ctx.beginPath();
      ctx.moveTo(rx, yOf(0));
      ctx.lineTo(rx, yOf(0.12));
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    hasil.detail.activeRules.forEach((act) => {
      const ax = xOf(act.z);
      const ay = yOf(act.alpha);
      const col = prioritasColor(act.prioritas);

      ctx.beginPath();
      ctx.moveTo(ax, yOf(0));
      ctx.lineTo(ax, ay);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ax, ay, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.font = "600 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${act.id} (z=${act.z}, α=${act.alpha.toFixed(2)})`, ax, Math.max(pad.top + 8, ay - 11));
    });

    // Garis vertikal skor akhir Z* Sugeno
    const zStar = hasil.detail.zStar;
    const cx = xOf(zStar);
    ctx.beginPath();
    ctx.moveTo(cx, pad.top);
    ctx.lineTo(cx, pad.top + plotH);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelText = `Z* = ${zStar.toFixed(2)}`;
    ctx.font = "700 12px Segoe UI, sans-serif";
    const textW = ctx.measureText(labelText).width + 14;
    const boxX = Math.max(pad.left, Math.min(pad.left + plotW - textW, cx - textW / 2));
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(boxX, 3, textW, 20);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(labelText, boxX + textW / 2, 13);

    if (centroidHover) {
      centroidHover.textContent = `Aturan aktif: ${hasil.detail.activeRules.length} dari ${hasil.detail.totalRules} rule · Σ(α·z) = ${hasil.detail.sumAlphaZ.toFixed(4)} · Σα = ${hasil.detail.sumAlpha.toFixed(4)}`;
    }

    if (formulaCentroid) {
      const d = hasil.detail;
      formulaCentroid.innerHTML = `
        <span><strong>Defuzzifikasi Sugeno (Weighted Average):</strong> Z* = Σ(α<sub>i</sub> · z<sub>i</sub>) / Σ(α<sub>i</sub>)</span>
        <span><strong>Perhitungan:</strong> ${d.sumAlphaZ.toFixed(4)} / ${d.sumAlpha.toFixed(4)} = <strong>${d.zStar.toFixed(2)}</strong> (${hasil.status})</span>
      `;
    }
  }

  function renderFuzzificationCharts(fuzz) {
    const container = document.getElementById("fuzz-cards");
    if (!container) return;
    container.innerHTML = "";

    sliderKeys.forEach((key) => {
      const cfg = INPUT_CONFIG[key];
      const f = fuzz[key];

      const card = document.createElement("div");
      card.className = "fuzz-card";
      card.innerHTML = `
        <div class="fuzz-card-head">
          <strong>${escapeHtml(cfg.label)}</strong>
          <span>Nilai: <b>${f.value}</b> ${escapeHtml(cfg.unit)}</span>
        </div>
        <canvas width="440" height="175"></canvas>
        <div class="fuzz-card-values">
          ${Object.entries(f.membership)
            .map(([term, mu]) => {
              const color = cfg.terms[term].color;
              return `<span class="fuzz-tag ${mu > 0 ? "active" : ""}"><i class="term-dot" style="background:${color}"></i>${escapeHtml(term)}: ${mu.toFixed(4)}</span>`;
            })
            .join("")}
        </div>
      `;
      container.appendChild(card);

      const canvas = card.querySelector("canvas");
      const ctx = canvas.getContext("2d");
      const w = canvas.width;
      const h = canvas.height;
      const pad = { top: 14, right: 16, bottom: 26, left: 34 };
      const pw = w - pad.left - pad.right;
      const ph = h - pad.top - pad.bottom;

      const xOf = (val) => pad.left + ((val - cfg.min) / (cfg.max - cfg.min)) * pw;
      const yOf = (mu) => pad.top + (1 - mu) * ph;

      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      [0, 0.5, 1].forEach((m) => {
        const y = yOf(m);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + pw, y);
        ctx.stroke();
        ctx.fillStyle = "#64748b";
        ctx.font = "10px Segoe UI, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(String(m), pad.left - 5, y + 3);
      });

      Object.values(cfg.terms).forEach((termObj) => {
        ctx.beginPath();
        const steps = 100;
        for (let i = 0; i <= steps; i++) {
          const xVal = cfg.min + (i / steps) * (cfg.max - cfg.min);
          const px = xOf(xVal);
          const py = yOf(termObj.fn(xVal));
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = termObj.color;
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      const vx = xOf(f.value);
      ctx.beginPath();
      ctx.moveTo(vx, pad.top);
      ctx.lineTo(vx, pad.top + ph);
      ctx.strokeStyle = "#0f172a";
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    });
  }

  function renderInferenceTable(hasil) {
    const tbody = document.getElementById("active-rules-body");
    const countEl = document.getElementById("count-active-rules");
    const summaryEl = document.getElementById("infer-summary");

    const active = hasil.detail.activeRules;
    if (countEl) countEl.textContent = String(active.length);

    if (summaryEl) {
      summaryEl.innerHTML = `Aturan aktif: <strong>${active.length}</strong> · Σα = <strong>${hasil.detail.sumAlpha.toFixed(4)}</strong> · Σ(α·z) = <strong>${hasil.detail.sumAlphaZ.toFixed(4)}</strong> · Z* = <strong>${hasil.detail.zStar.toFixed(2)}</strong>`;
    }

    if (!tbody) return;
    if (active.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;">Tidak ada aturan aktif (α = 0).</td></tr>`;
      return;
    }

    tbody.innerHTML = active
      .map(
        (r) => `
      <tr>
        <td><strong>${escapeHtml(r.id)}</strong></td>
        <td>${escapeHtml(r.umur)} (${r.mu.umur.toFixed(4)})</td>
        <td>${escapeHtml(r.kerusakan)} (${r.mu.kerusakan.toFixed(4)})</td>
        <td>min(${r.mu.umur.toFixed(4)}, ${r.mu.kerusakan.toFixed(4)})</td>
        <td>z = ${r.z} (${escapeHtml(r.prioritas)})</td>
        <td>${r.alpha.toFixed(4)}</td>
        <td>${r.alphaZ.toFixed(4)}</td>
        <td>Aktif</td>
      </tr>
    `
      )
      .join("");
  }

  function renderAllRulesTable(hasil) {
    const tbody = document.getElementById("all-rules-body");
    if (!tbody) return;

    const q = ruleSearch ? ruleSearch.value.trim().toLowerCase() : "";
    const flt = ruleFilter ? ruleFilter.value : "all";
    const activeMap = new Map(hasil.detail.activeRules.map((r) => [r.id, r]));

    const filtered = RULE_BASE.filter((r) => {
      const isAct = activeMap.has(r.id);
      if (flt === "active" && !isAct) return false;
      if (flt !== "all" && flt !== "active" && r.prioritas !== flt) return false;
      if (q) {
        const hay = `${r.id} ${r.umur} ${r.kerusakan} ${r.prioritas} ${r.z}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    tbody.innerHTML = filtered
      .map((r) => {
        const act = activeMap.get(r.id);
        return `
        <tr class="${act ? "active-row" : ""}">
          <td><strong>${escapeHtml(r.id)}</strong></td>
          <td>${escapeHtml(r.umur)}</td>
          <td>${escapeHtml(r.kerusakan)}</td>
          <td>z = ${r.z}</td>
          <td>${escapeHtml(r.prioritas)}</td>
          <td>${act ? `α = ${act.alpha.toFixed(4)}` : "Tidak aktif"}</td>
        </tr>
      `;
      })
      .join("");
  }

  function renderMatrixRules(hasil) {
    if (!rulesMatrixWrap) return;
    const umurTerms = ["Baru", "Sedang", "Tua"];
    const frekTerms = ["Jarang", "Sedang", "Sering"];
    const activeMap = new Map(hasil.detail.activeRules.map((r) => [r.id, r]));

    let html = `<table class="matrix-table"><thead><tr><th>Usia \\ Kerusakan</th>`;
    frekTerms.forEach((f) => {
      html += `<th>${f}</th>`;
    });
    html += `</tr></thead><tbody>`;

    umurTerms.forEach((u) => {
      html += `<tr><th>${u}</th>`;
      frekTerms.forEach((f) => {
        const rule = RULE_BASE.find((r) => r.umur === u && r.kerusakan === f);
        const act = rule && activeMap.has(rule.id);
        html += `<td class="${act ? "active-cell" : ""}">${rule ? `${rule.id}: z=${rule.z} (${rule.prioritas})` : "-"}</td>`;
      });
      html += `</tr>`;
    });

    html += `</tbody></table>`;
    rulesMatrixWrap.innerHTML = html;
  }

  function renderTabel() {
    if (!tabelBody) return;
    const sorted = [...daftar].sort((a, b) => b.skor - a.skor);
    const q = tableSearch ? tableSearch.value.trim().toLowerCase() : "";

    const filtered = sorted.filter((item) => {
      if (currentFilterPrio !== "all" && item.prioritas !== currentFilterPrio) return false;
      if (q) {
        const hay = `${item.nama} ${item.lokasi} ${item.status} ${item.prioritas}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (tabelKosong) tabelKosong.hidden = daftar.length > 0;

    tabelBody.innerHTML = filtered
      .map((item, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${escapeHtml(item.nama)}</strong></td>
        <td>${escapeHtml(item.lokasi)}</td>
        <td>${item.umur} thn</td>
        <td>${item.kerusakan}x/bln</td>
        <td><strong>${item.skor.toFixed(2)}</strong></td>
        <td>${escapeHtml(item.status)}</td>
        <td><span class="badge ${escapeHtml(item.prioritas)}">${escapeHtml(item.prioritas)}</span></td>
        <td class="no-print">
          <button type="button" class="btn small" data-edit="${escapeHtml(item.id)}">Edit</button>
          <button type="button" class="btn small danger-outline" data-del="${escapeHtml(item.id)}">Hapus</button>
        </td>
      </tr>
    `)
      .join("");

    tabelBody.querySelectorAll("[data-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = daftar.find((x) => x.id === btn.dataset.edit);
        if (found) enterEditMode(found);
      });
    });

    tabelBody.querySelectorAll("[data-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        daftar = daftar.filter((x) => x.id !== btn.dataset.del);
        saveStorage();
        renderTabel();
        showToast("Data perangkat dihapus.");
      });
    });
  }

  function renderValidationTable() {
    const tbody = document.getElementById("validation-body");
    const summaryEl = document.getElementById("val-summary");
    if (!tbody) return;

    let maxGalat = 0;
    const rowsHtml = VALIDATION_CASES.map((c) => {
      const res = hitungFuzzySugeno({ umur: c.umur, kerusakan: c.kerusakan });
      const progSkor = res.skor;
      const galat = c.refSkor === 0 ? 0 : (Math.abs(c.refSkor - progSkor) / c.refSkor) * 100;
      if (galat > maxGalat) maxGalat = galat;

      return `
        <tr>
          <td>${c.no}</td>
          <td>${escapeHtml(c.skenario)}</td>
          <td>${c.umur}</td>
          <td>${c.kerusakan}</td>
          <td>${c.refSkor.toFixed(2)}</td>
          <td>${progSkor.toFixed(2)}</td>
          <td>${galat.toFixed(2)}%</td>
          <td>${escapeHtml(res.status)}</td>
          <td><button type="button" class="btn small" data-val-idx="${c.no - 1}">Uji</button></td>
        </tr>
      `;
    }).join("");

    tbody.innerHTML = rowsHtml;
    if (summaryEl) {
      summaryEl.innerHTML = `Total 10 data uji Sugeno · Galat maksimum: <strong>${maxGalat.toFixed(2)}%</strong> (Target &lt; 1%)`;
    }

    tbody.querySelectorAll("[data-val-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const c = VALIDATION_CASES[Number(btn.dataset.valIdx)];
        if (!c) return;
        setFormValues({ nama: c.nama, lokasi: c.lokasi, umur: c.umur, kerusakan: c.kerusakan });
        runLiveAnalysis(false);
        showToast(`Data uji #${c.no} (${c.nama}) dimuat ke analisis.`);
      });
    });
  }

  document.querySelectorAll(".tab-btn[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn[data-tab]").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      const panel = document.getElementById(btn.dataset.tab);
      if (panel) panel.classList.add("active");
    });
  });

  document.querySelectorAll("[data-ruleview]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-ruleview]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentRuleView = btn.dataset.ruleview;
      if (rulesListWrap) rulesListWrap.hidden = currentRuleView !== "list";
      if (rulesMatrixWrap) rulesMatrixWrap.hidden = currentRuleView !== "matrix";
    });
  });

  document.querySelectorAll("[data-prio]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-prio]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentFilterPrio = btn.dataset.prio;
      renderTabel();
    });
  });

  if (tableSearch) tableSearch.addEventListener("input", renderTabel);
  if (ruleSearch) ruleSearch.addEventListener("input", () => lastAnalysis && renderAllRulesTable(lastAnalysis.hasil));
  if (ruleFilter) ruleFilter.addEventListener("change", () => lastAnalysis && renderAllRulesTable(lastAnalysis.hasil));

  const btnLoadVal = document.getElementById("btn-load-validation");
  if (btnLoadVal) {
    btnLoadVal.addEventListener("click", () => {
      VALIDATION_CASES.forEach((c) => {
        const res = hitungFuzzySugeno({ umur: c.umur, kerusakan: c.kerusakan });
        daftar.push({
          id: generateId(),
          nama: c.nama,
          lokasi: c.lokasi,
          umur: c.umur,
          kerusakan: c.kerusakan,
          skor: res.skor,
          status: res.status,
          prioritas: res.prioritas,
          rekomendasi: res.rekomendasi,
        });
      });
      saveStorage();
      renderTabel();
      showToast("10 data uji Sugeno dimasukkan ke daftar prioritas.");
    });
  }

  const btnHapusSemua = document.getElementById("btn-hapus-semua");
  if (btnHapusSemua) {
    btnHapusSemua.addEventListener("click", () => {
      daftar = [];
      saveStorage();
      renderTabel();
      showToast("Semua data daftar prioritas dihapus.");
    });
  }

  const btnPrint = document.getElementById("btn-print");
  if (btnPrint) btnPrint.addEventListener("click", () => window.print());

  const btnExport = document.getElementById("btn-export");
  if (btnExport) {
    btnExport.addEventListener("click", () => {
      const header = ["Rank", "Perangkat", "Lab", "Usia (thn)", "Kerusakan (x/bln)", "Skor Z*", "Status", "Prioritas"];
      const sorted = [...daftar].sort((a, b) => b.skor - a.skor);
      const lines = [
        header.join(","),
        ...sorted.map((it, idx) =>
          [idx + 1, `"${it.nama}"`, `"${it.lokasi}"`, it.umur, it.kerusakan, it.skor.toFixed(2), `"${it.status}"`, `"${it.prioritas}"`].join(",")
        ),
      ];
      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "prioritas_perbaikan_lab_sugeno.csv";
      a.click();
      URL.revokeObjectURL(url);
    });
  }
  setFormValues(PRESETS.kasus1);
  runLiveAnalysis(false);
  renderTabel();
  renderValidationTable();
})();