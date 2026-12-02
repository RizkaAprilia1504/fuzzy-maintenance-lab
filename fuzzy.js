(function (global) {
  "use strict";

  function bahuKiri(x, a, b) {
    if (x <= a) return 1;
    if (x >= b) return 0;
    return (b - x) / (b - a);
  }

  function segitiga(x, a, b, c) {
    if (x <= a || x >= c) return 0;
    if (x === b) return 1;
    return x < b ? (x - a) / (b - a) : (c - x) / (c - b);
  }

  function bahuKanan(x, a, b) {
    if (x <= a) return 0;
    if (x >= b) return 1;
    return (x - a) / (b - a);
  }

  const INPUT_CONFIG = {
    umur: {
      label: "Usia Perangkat",
      unit: "tahun",
      min: 0,
      max: 10,
      step: 0.5,
      terms: {
        Baru: {
          type: "left",
          params: [2, 5],
          color: "#16a34a",
          fn: (x) => bahuKiri(x, 2, 5),
        },
        Sedang: {
          type: "tri",
          params: [2, 5, 8],
          color: "#d97706",
          fn: (x) => segitiga(x, 2, 5, 8),
        },
        Tua: {
          type: "right",
          params: [5, 8],
          color: "#dc2626",
          fn: (x) => bahuKanan(x, 5, 8),
        },
      },
    },
    kerusakan: {
      label: "Frekuensi Kerusakan",
      unit: "kali/bulan",
      min: 0,
      max: 10,
      step: 0.5,
      terms: {
        Jarang: {
          type: "left",
          params: [2, 5],
          color: "#16a34a",
          fn: (x) => bahuKiri(x, 2, 5),
        },
        Sedang: {
          type: "tri",
          params: [2, 5, 8],
          color: "#d97706",
          fn: (x) => segitiga(x, 2, 5, 8),
        },
        Sering: {
          type: "right",
          params: [5, 8],
          color: "#dc2626",
          fn: (x) => bahuKanan(x, 5, 8),
        },
      },
    },
  };

  const RULE_BASE = [
    { id: "R1", umur: "Baru", kerusakan: "Jarang", z: 10, output: "Rendah (z = 10)", prioritas: "Rendah" },
    { id: "R2", umur: "Baru", kerusakan: "Sedang", z: 35, output: "Sedang (z = 35)", prioritas: "Sedang" },
    { id: "R3", umur: "Baru", kerusakan: "Sering", z: 65, output: "Tinggi (z = 65)", prioritas: "Tinggi" },
    { id: "R4", umur: "Sedang", kerusakan: "Jarang", z: 25, output: "Rendah (z = 25)", prioritas: "Rendah" },
    { id: "R5", umur: "Sedang", kerusakan: "Sedang", z: 55, output: "Sedang (z = 55)", prioritas: "Sedang" },
    { id: "R6", umur: "Sedang", kerusakan: "Sering", z: 80, output: "Kritis (z = 80)", prioritas: "Kritis" },
    { id: "R7", umur: "Tua", kerusakan: "Jarang", z: 45, output: "Sedang (z = 45)", prioritas: "Sedang" },
    { id: "R8", umur: "Tua", kerusakan: "Sedang", z: 75, output: "Tinggi (z = 75)", prioritas: "Tinggi" },
    { id: "R9", umur: "Tua", kerusakan: "Sering", z: 95, output: "Kritis (z = 95)", prioritas: "Kritis" },
  ];

  function fuzzifikasi(data) {
    const result = {};
    for (const key of Object.keys(INPUT_CONFIG)) {
      const val = Number(data[key]);
      const terms = INPUT_CONFIG[key].terms;
      const membership = {};
      for (const termName of Object.keys(terms)) {
        membership[termName] = Number(terms[termName].fn(val).toFixed(6));
      }
      result[key] = {
        value: val,
        membership,
      };
    }
    return result;
  }

  function inferensiSugeno(fuzzResult) {
    const activeRules = [];
    let sumAlphaZ = 0;
    let sumAlpha = 0;

    for (const rule of RULE_BASE) {
      const muUmur = fuzzResult.umur.membership[rule.umur];
      const muKerusakan = fuzzResult.kerusakan.membership[rule.kerusakan];

      const alpha = Math.min(muUmur, muKerusakan);
      if (alpha > 0) {
        const alphaZ = alpha * rule.z;
        sumAlphaZ += alphaZ;
        sumAlpha += alpha;

        activeRules.push({
          ...rule,
          mu: {
            umur: muUmur,
            kerusakan: muKerusakan,
          },
          alpha: Number(alpha.toFixed(4)),
          alphaZ: Number(alphaZ.toFixed(4)),
        });
      }
    }

    const zStar = sumAlpha > 0 ? Number((sumAlphaZ / sumAlpha).toFixed(2)) : 0;

    return {
      activeRules,
      sumAlpha: Number(sumAlpha.toFixed(4)),
      sumAlphaZ: Number(sumAlphaZ.toFixed(4)),
      zStar,
    };
  }

  function klasifikasiPrioritas(skor) {
    if (skor >= 80) {
      return {
        status: "Prioritas Kritis",
        prioritas: "Kritis",
        rekomendasi:
          "Tangani segera. Hentikan sementara penggunaan perangkat hingga selesai diperbaiki atau diganti.",
      };
    }
    if (skor >= 60) {
      return {
        status: "Prioritas Tinggi",
        prioritas: "Tinggi",
        rekomendasi:
          "Perbaikan diprioritaskan dalam waktu dekat agar tidak mengganggu jadwal praktikum.",
      };
    }
    if (skor >= 30) {
      return {
        status: "Prioritas Sedang",
        prioritas: "Sedang",
        rekomendasi:
          "Masukkan ke jadwal perbaikan terencana pada periode pemeliharaan berjalan.",
      };
    }
    return {
      status: "Prioritas Rendah",
      prioritas: "Rendah",
      rekomendasi:
        "Perangkat masih layak pakai. Cukup pemeliharaan rutin dan pemantauan berkala.",
    };
  }

  function hitungFuzzySugeno(rawData) {
    const data = {
      umur: Math.max(0, Math.min(10, Number(rawData.umur) || 0)),
      kerusakan: Math.max(0, Math.min(10, Number(rawData.kerusakan) || 0)),
    };

    const fuzzResult = fuzzifikasi(data);
    const inferensi = inferensiSugeno(fuzzResult);
    const { status, prioritas, rekomendasi } = klasifikasiPrioritas(inferensi.zStar);

    return {
      skor: inferensi.zStar,
      status,
      prioritas,
      rekomendasi,
      detail: {
        input: data,
        fuzzifikasi: fuzzResult,
        activeRules: inferensi.activeRules,
        totalRules: RULE_BASE.length,
        sumAlpha: inferensi.sumAlpha,
        sumAlphaZ: inferensi.sumAlphaZ,
        zStar: inferensi.zStar,
      },
    };
  }

  global.FuzzyEngine = {
    INPUT_CONFIG,
    RULE_BASE,
    hitungFuzzySugeno,
  };
})(window);