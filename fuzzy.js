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
        Baru: { type: "left", params: [2, 4], color: "#16a34a", fn: (x) => bahuKiri(x, 2, 4) },
        Sedang: { type: "tri", params: [2, 5, 8], color: "#d97706", fn: (x) => segitiga(x, 2, 5, 8) },
        Tua: { type: "right", params: [6, 8], color: "#dc2626", fn: (x) => bahuKanan(x, 6, 8) },
      },
    },
    kerusakan: {
      label: "Frekuensi Kerusakan",
      unit: "kali/bulan",
      min: 0,
      max: 10,
      step: 0.5,
      terms: {
        Jarang: { type: "left", params: [1, 3], color: "#16a34a", fn: (x) => bahuKiri(x, 1, 3) },
        Sedang: { type: "tri", params: [1, 4, 7], color: "#d97706", fn: (x) => segitiga(x, 1, 4, 7) },
        Sering: { type: "right", params: [5, 7], color: "#dc2626", fn: (x) => bahuKanan(x, 5, 7) },
      },
    },
    kondisi: {
      label: "Kondisi Fisik & Hardware",
      unit: "poin",
      min: 0,
      max: 100,
      step: 1,
      terms: {
        Buruk: { type: "left", params: [30, 50], color: "#dc2626", fn: (x) => bahuKiri(x, 30, 50) },
        Cukup: { type: "tri", params: [35, 60, 85], color: "#d97706", fn: (x) => segitiga(x, 35, 60, 85) },
        Baik: { type: "right", params: [65, 85], color: "#16a34a", fn: (x) => bahuKanan(x, 65, 85) },
      },
    },
    penggunaan: {
      label: "Intensitas Penggunaan",
      unit: "jam/hari",
      min: 0,
      max: 12,
      step: 0.5,
      terms: {
        Rendah: { type: "left", params: [3, 5], color: "#16a34a", fn: (x) => bahuKiri(x, 3, 5) },
        Sedang: { type: "tri", params: [3, 6, 9], color: "#d97706", fn: (x) => segitiga(x, 3, 6, 9) },
        Tinggi: { type: "right", params: [7, 9], color: "#dc2626", fn: (x) => bahuKanan(x, 7, 9) },
      },
    },
  };

  const OUTPUT_CONFIG = {
    label: "Skor Kelayakan",
    min: 0,
    max: 100,
    terms: {
      "Tidak Layak": { type: "left", params: [25, 45], color: "#dc2626", fn: (z) => bahuKiri(z, 25, 45) },
      "Kurang Layak": { type: "tri", params: [25, 50, 75], color: "#d97706", fn: (z) => segitiga(z, 25, 50, 75) },
      Layak: { type: "right", params: [55, 75], color: "#16a34a", fn: (z) => bahuKanan(z, 55, 75) },
    },
  };

  const RULE_BASE = (function buildRules() {
    const umurList = [
      ["Baru", 0],
      ["Sedang", 1],
      ["Tua", 2],
    ];
    const kerusakanList = [
      ["Jarang", 0],
      ["Sedang", 1],
      ["Sering", 2],
    ];
    const kondisiList = [
      ["Baik", 0],
      ["Cukup", 1],
      ["Buruk", 2],
    ];
    const penggunaanList = [
      ["Rendah", 0],
      ["Sedang", 1],
      ["Tinggi", 2],
    ];

    const rules = [];
    let idx = 1;

    for (const [uLabel, wu] of umurList) {
      for (const [kLabel, wk] of kerusakanList) {
        for (const [cLabel, wc] of kondisiList) {
          for (const [pLabel, wp] of penggunaanList) {
            const risk = wu * 2 + wk * 3 + wc * 3 + wp * 1;
            let output = "Layak";
            let prioritas = "Rendah";

            if (risk >= 12) {
              output = "Tidak Layak";
              prioritas = "Tinggi";
            } else if (risk >= 6) {
              output = "Kurang Layak";
              prioritas = "Sedang";
            }

            rules.push({
              id: "R" + String(idx).padStart(2, "0"),
              umur: uLabel,
              kerusakan: kLabel,
              kondisi: cLabel,
              penggunaan: pLabel,
              risk,
              output,
              prioritas,
            });
            idx++;
          }
        }
      }
    }
    return rules;
  })();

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

  function inferensiDanAgregasi(fuzzResult) {
    const activeRules = [];
    const agregasi = {
      "Tidak Layak": 0,
      "Kurang Layak": 0,
      Layak: 0,
    };

    for (const rule of RULE_BASE) {
      const muUmur = fuzzResult.umur.membership[rule.umur];
      const muKerusakan = fuzzResult.kerusakan.membership[rule.kerusakan];
      const muKondisi = fuzzResult.kondisi.membership[rule.kondisi];
      const muPenggunaan = fuzzResult.penggunaan.membership[rule.penggunaan];

      const alpha = Math.min(muUmur, muKerusakan, muKondisi, muPenggunaan);
      if (alpha > 0) {
        activeRules.push({
          ...rule,
          mu: {
            umur: muUmur,
            kerusakan: muKerusakan,
            kondisi: muKondisi,
            penggunaan: muPenggunaan,
          },
          alpha,
        });
        if (alpha > agregasi[rule.output]) {
          agregasi[rule.output] = alpha;
        }
      }
    }

    activeRules.sort((a, b) => b.alpha - a.alpha);
    return { activeRules, agregasi };
  }

  function defuzzifikasiCentroid(agregasi) {
    let numerator = 0;
    let denominator = 0;
    const points = [];

    for (let z = OUTPUT_CONFIG.min; z <= OUTPUT_CONFIG.max; z += 1) {
      const muTL = Math.min(agregasi["Tidak Layak"], OUTPUT_CONFIG.terms["Tidak Layak"].fn(z));
      const muKL = Math.min(agregasi["Kurang Layak"], OUTPUT_CONFIG.terms["Kurang Layak"].fn(z));
      const muLY = Math.min(agregasi["Layak"], OUTPUT_CONFIG.terms["Layak"].fn(z));
      const muAgg = Math.max(muTL, muKL, muLY);

      numerator += z * muAgg;
      denominator += muAgg;

      points.push({
        z,
        muTL,
        muKL,
        muLY,
        muAgg,
      });
    }

    const zStar = denominator > 0 ? Number((numerator / denominator).toFixed(2)) : 50;
    return {
      numerator: Number(numerator.toFixed(4)),
      denominator: Number(denominator.toFixed(4)),
      zStar,
      points,
    };
  }

  function klasifikasiSkor(skor, data) {
    if (skor < 40) {
      return {
        status: "Tidak Layak",
        prioritas: "Tinggi",
        rekomendasi:
          data.kondisi < 45
            ? "Segera hentikan pemakaian praktikum; lakukan perbaikan komponen berat / penggantian hardware."
            : "Unit sering bermasalah; jadwalkan troubleshooting menyeluruh sebelum dipakai kembali.",
      };
    }
    if (skor < 70) {
      return {
        status: "Kurang Layak",
        prioritas: "Sedang",
        rekomendasi:
          data.kerusakan >= 3
            ? "Jadwalkan maintenance berkala minggu ini (cek OS, driver, cooling, dan stabilitas hardware)."
            : "Masih dapat dipakai terbatas; lakukan pembersihan, optimasi sistem, dan pemantauan rutin.",
      };
    }
    return {
      status: "Layak",
      prioritas: "Rendah",
      rekomendasi:
        "Perangkat dalam kondisi baik dan siap dipakai praktikum; cukup perawatan preventif rutin.",
    };
  }

  function hitungFuzzyMamdani(rawData) {
    const data = {
      umur: Math.max(0, Math.min(10, Number(rawData.umur) || 0)),
      kerusakan: Math.max(0, Math.min(10, Number(rawData.kerusakan) || 0)),
      kondisi: Math.max(0, Math.min(100, Number(rawData.kondisi) || 0)),
      penggunaan: Math.max(0, Math.min(12, Number(rawData.penggunaan) || 0)),
    };

    const fuzzResult = fuzzifikasi(data);
    const { activeRules, agregasi } = inferensiDanAgregasi(fuzzResult);
    const centroid = defuzzifikasiCentroid(agregasi);
    const { status, prioritas, rekomendasi } = klasifikasiSkor(centroid.zStar, data);

    return {
      skor: centroid.zStar,
      status,
      prioritas,
      rekomendasi,
      detail: {
        input: data,
        fuzzifikasi: fuzzResult,
        activeRules,
        totalRules: RULE_BASE.length,
        agregasi,
        centroid,
      },
    };
  }

  global.FuzzyEngine = {
    INPUT_CONFIG,
    OUTPUT_CONFIG,
    RULE_BASE,
    hitungFuzzyMamdani,
  };
})(window);
