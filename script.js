// ===== Referensi elemen =====
const form = document.getElementById("form-perangkat");
const errorEl = document.getElementById("error");
const tabelBody = document.getElementById("tabel-body");
const tabelKosong = document.getElementById("tabel-kosong");

const sliders = ["umur", "kerusakan", "kondisi", "penggunaan"];
let daftar = []; // data disimpan sementara di memori (nanti bisa diganti backend)

// ===== Tampilkan nilai slider secara live =====
sliders.forEach((id) => {
  const input = document.getElementById(id);
  const label = document.getElementById(id + "-val");
  input.addEventListener("input", () => (label.textContent = input.value));
});

form.addEventListener("reset", () => {
  // kembalikan label ke nilai default setelah reset
  setTimeout(() => {
    sliders.forEach((id) => {
      document.getElementById(id + "-val").textContent = document.getElementById(id).value;
    });
    errorEl.hidden = true;
  }, 0);
});

// ===== TODO (tim): GANTI FUNGSI INI DENGAN METODE FUZZY =====
// Input : { umur, kerusakan, kondisi, penggunaan }
// Output: { skor (0-100), status, prioritas: "Rendah" | "Sedang" | "Tinggi" }
function hitungFuzzy(data) {
  // RUMUS SEMENTARA (dummy) agar tampilan bisa dites.
  const risiko =
    (data.umur / 10) * 0.25 +
    (data.kerusakan / 10) * 0.3 +
    ((100 - data.kondisi) / 100) * 0.3 +
    (data.penggunaan / 12) * 0.15;

  const skor = Math.round((1 - risiko) * 100); // skor kelayakan

  let status, prioritas;
  if (skor >= 70) { status = "Layak"; prioritas = "Rendah"; }
  else if (skor >= 40) { status = "Kurang Layak"; prioritas = "Sedang"; }
  else { status = "Tidak Layak"; prioritas = "Tinggi"; }

  return { skor, status, prioritas };
}

// ===== Submit form =====
form.addEventListener("submit", (e) => {
  e.preventDefault();

  const nama = document.getElementById("nama").value.trim();
  if (!nama) {
    errorEl.textContent = "Kode / nama perangkat wajib diisi.";
    errorEl.hidden = false;
    return;
  }
  errorEl.hidden = true;

  const data = {
    nama,
    umur: Number(document.getElementById("umur").value),
    kerusakan: Number(document.getElementById("kerusakan").value),
    kondisi: Number(document.getElementById("kondisi").value),
    penggunaan: Number(document.getElementById("penggunaan").value),
  };

  const hasil = hitungFuzzy(data);
  tampilkanHasil(nama, hasil);

  daftar.push({ ...data, ...hasil });
  renderTabel();
});

// ===== Tampilkan hasil =====
function tampilkanHasil(nama, hasil) {
  document.getElementById("hasil-kosong").hidden = true;
  document.getElementById("hasil").hidden = false;

  document.getElementById("hasil-nama").textContent = nama;
  document.getElementById("hasil-skor").textContent = hasil.skor;
  document.getElementById("hasil-status").textContent = hasil.status;
  document.getElementById("meter-fill").style.width = hasil.skor + "%";

  const badge = document.getElementById("hasil-prioritas");
  badge.textContent = hasil.prioritas;
  badge.className = "badge " + hasil.prioritas;
}

// ===== Render tabel (urut: prioritas tertinggi / skor terendah dulu) =====
function renderTabel() {
  daftar.sort((a, b) => a.skor - b.skor);
  tabelBody.innerHTML = "";

  daftar.forEach((d, i) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${escapeHtml(d.nama)}</td>
      <td>${d.umur} th</td>
      <td>${d.kerusakan}x/bln</td>
      <td>${d.kondisi}</td>
      <td>${d.penggunaan} jam</td>
      <td>${d.skor}</td>
      <td><span class="badge ${d.prioritas}">${d.prioritas}</span></td>
      <td><button class="btn-del" title="Hapus" data-i="${i}">✕</button></td>`;
    tabelBody.appendChild(tr);
  });

  tabelKosong.hidden = daftar.length > 0;
}

tabelBody.addEventListener("click", (e) => {
  const btn = e.target.closest(".btn-del");
  if (!btn) return;
  daftar.splice(Number(btn.dataset.i), 1);
  renderTabel();
});

document.getElementById("btn-hapus-semua").addEventListener("click", () => {
  if (daftar.length && confirm("Hapus semua data?")) {
    daftar = [];
    renderTabel();
  }
});

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

renderTabel();
