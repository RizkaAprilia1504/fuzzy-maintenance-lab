(function (global) {
  "use strict";

  const bahuKiri = (x, a, b) => (x <= a ? 1 : x >= b ? 0 : (b - x) / (b - a));
  const segitiga = (x, a, b, c) =>
    x <= a || x >= c ? 0 : x <= b ? (x - a) / (b - a) : (c - x) / (c - b);
  const bahuKanan = (x, a, b) => (x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a));

  const INPUT_CONFIG = {
    umur: {
      code: "U",
      label: "Usia Perangkat",
      unit: "tahun",
      min: 0,
      max: 10,
      step: 0.5,
      terms: {
        baru: { label: "Baru", type: "left", params: [2, 5], color: "#10b981", fn: (u) => bahuKiri(u, 2, 5) },
        sedang: { label: "Sedang", type: "tri", params: [2, 5, 8], color: "#f59e0b", fn: (u) => segitiga(u, 2, 5, 8) },
        tua: { label: "Tua", type: "right", params: [5, 8], color: "#ef4444", fn: (u) => bahuKanan(u, 5, 8) },
      },
    },
    kerusakan: {
      code: "F",
      label: "Frekuensi Kerusakan",
      unit: "kali/bulan",
      min: 0,
      max: 10,
      step: 0.5,
      terms: {
        jarang: { label: "Jarang", type: "left", params: [2, 5], color: "#10b981", fn: (f) => bahuKiri(f, 2, 5) },
        sedang: { label: "Sedang", type: "tri", params: [2, 5, 8], color: "#f59e0b", fn: (f) => segitiga(f, 2, 5, 8) },
        sering: { label: "Sering", type: "right", params: [5, 8], color: "#ef4444", fn: (f) => bahuKanan(f, 5, 8) },
      },
    },
  };

  const RULES = [
    ["baru", "jarang", 10],
    ["baru", "sedang", 35],
    ["baru", "sering", 65],
    ["sedang", "jarang", 25],
    ["sedang", "sedang", 55],
    ["sedang", "sering", 80],
    ["tua", "jarang", 45],
    ["tua", "sedang", 75],
    ["tua", "sering", 95],
  ];

  const fuzzifikasiU = (u) => ({
    baru: bahuKiri(u, 2, 5),
    sedang: segitiga(u, 2, 5, 8),
    tua: bahuKanan(u, 5, 8),
  });

  const fuzzifikasiF = (f) => ({
    jarang: bahuKiri(f, 2, 5),
    sedang: segitiga(f, 2, 5, 8),
    sering: bahuKanan(f, 5, 8),
  });

  function klasifikasiPrioritas(skor) {
    if (skor < 30) {
      return {
        prioritas: "Rendah",
        kategori: "Prioritas Rendah",
        status: "Layak Pakai",
        rekomendasi: "Perangkat masih layak pakai. Cukup pemeliharaan rutin dan pemantauan berkala.",
      };
    }
    if (skor < 60) {
      return {
        prioritas: "Sedang",
        kategori: "Prioritas Sedang",
        status: "Perlu Perawatan Terencana",
        rekomendasi: "Masukkan ke jadwal perbaikan terencana pada periode pemeliharaan berjalan.",
      };
    }
    if (skor < 80) {
      return {
        prioritas: "Tinggi",
        kategori: "Prioritas Tinggi",
        status: "Segera Diperbaiki",
        rekomendasi: "Perbaikan diprioritaskan dalam waktu dekat agar tidak mengganggu jadwal praktikum.",
      };
    }
    return {
      prioritas: "Kritis",
      kategori: "Prioritas Kritis",
      status: "Tangani Segera",
      rekomendasi: "Tangani segera. Hentikan sementara penggunaan perangkat hingga selesai diperbaiki/diganti.",
    };
  }

  function hitungFuzzy(rawU, rawF) {
    const u = Math.max(0, Math.min(10, Number(rawU) || 0));
    const f = Math.max(0, Math.min(10, Number(rawF) || 0));

    const fu = fuzzifikasiU(u);
    const ff = fuzzifikasiF(f);

    let sumAZ = 0;
    let sumA = 0;
    const allRules = [];
    const fired = [];

    RULES.forEach(([usia, frek, z], idx) => {
      const muU = fu[usia];
      const muF = ff[frek];
      const alpha = Math.min(muU, muF);
      const az = alpha * z;
      const item = {
        rule: "R" + (idx + 1),
        usia,
        frek,
        usiaLabel: INPUT_CONFIG.umur.terms[usia].label,
        frekLabel: INPUT_CONFIG.kerusakan.terms[frek].label,
        muU,
        muF,
        alpha,
        z,
        az,
      };
      allRules.push(item);
      if (alpha > 0) {
        fired.push(item);
        sumAZ += az;
        sumA += alpha;
      }
    });

    const skorRaw = sumA === 0 ? 0 : sumAZ / sumA;
    const skor = Number(skorRaw.toFixed(2));
    const info = klasifikasiPrioritas(skor);

    return {
      input: { umur: u, kerusakan: f },
      fu,
      ff,
      fired,
      allRules,
      sumAZ,
      sumA,
      skor,
      skorRaw,
      ...info,
    };
  }

  global.FuzzySugeno = {
    INPUT_CONFIG,
    RULES,
    bahuKiri,
    segitiga,
    bahuKanan,
    fuzzifikasiU,
    fuzzifikasiF,
    klasifikasiPrioritas,
    hitungFuzzy,
  };
})(window);
