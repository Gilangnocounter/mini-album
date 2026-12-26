const $ = id => document.getElementById(id);
const foto = ALBUM.foto;
const sampul = $("sampul"), tombol = $("buka");
const diam = matchMedia("(prefers-reduced-motion: reduce)").matches;

for (const k of ["sapaan", "tombol", "bujukan", "judul", "pembuka", "surat", "penutup"]) $(k).textContent = ALBUM[k];

const adalahVideo = file => /\.(mov|mp4|webm)$/i.test(file);
const gambarSampul = foto.filter(f => !adalahVideo(f.file));

/* ---------- Sampul ---------- */
const fotoSampul = Array.from({ length: 6 }, (_, i) => gambarSampul[i % gambarSampul.length]);
const kartu = fotoSampul.map(f => {
  const img = new Image();
  img.src = f.file;
  img.alt = "";
  $("orbit").append(img);
  return img;
});
const gambarHati = buatHati($("hati"));
let arah = [0, 0], halus = [0, 0], dekat = 0, mauBuka = false, mulaiLedak = 0, fase = 0, lalu = 0, berjalan = false;

const denyut = f => Math.exp(-(((f - .1) / .055) ** 2)) + .6 * Math.exp(-(((f - .3) / .06) ** 2));

function bingkai(ms) {
  const dt = Math.min(.05, (ms - lalu) / 1000 || 0);
  lalu = ms;
  const W = innerWidth, H = innerHeight, t = diam ? 1.4 : ms / 1000;
  const R = Math.min(W * .43, H * .335), x = W / 2, y = H * .54;
  dekat += ((mauBuka ? 1 : 0) - dekat) * Math.min(1, dt * 6);
  halus = halus.map((v, i) => v + (arah[i] - v) * Math.min(1, dt * 4));
  fase = (fase + dt / (1.6 - .8 * dekat)) % 1;
  const p = mulaiLedak ? Math.min(1, (ms - mulaiLedak) / 1500) : 0;
  const ledak = p * p * 1.6;

  // Foto mengorbit: di depan lewat bawah tombol, di belakang lewat balik hati
  const lebar = R * .5, rx = Math.min(W * .4, R * 2) * (1 - .14 * dekat);
  kartu.forEach((img, i) => {
    const a = t * .28 + i / kartu.length * Math.PI * 2, z = Math.sin(a);
    const s = (.82 + .28 * z) * (1 + ledak * 1.6);
    const kx = x + Math.cos(a) * rx * (1 + ledak * 1.8), ky = y + R * .12 + z * R * .5 * (1 + ledak * 1.8);
    img.style.width = lebar + "px";
    img.style.height = lebar * 1.25 + "px";
    img.style.transform = `translate(${kx - lebar / 2}px,${ky - lebar * .625}px) rotate(${Math.cos(a) * 9}deg) scale(${s})`;
    img.style.zIndex = z > 0 ? 20 : 1;
    img.style.opacity = .62 + .38 * z;
    img.classList.toggle("depan", z > .8);
  });
  gambarHati?.({ x, y, R, t, detak: diam ? 0 : denyut(fase), dekat, ledak, arahX: halus[0], arahY: halus[1] });
  if (berjalan && !diam) requestAnimationFrame(bingkai);
}
function jalankan(nyala) {
  const baru = nyala && !berjalan;
  berjalan = nyala;
  if (baru) requestAnimationFrame(bingkai);
}
addEventListener("pointermove", e => { arah = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });
if (diam) addEventListener("resize", () => berjalan && requestAnimationFrame(bingkai));

const setDekat = v => { mauBuka = v; sampul.classList.toggle("dekat", v); };
for (const n of ["pointerenter", "focus"]) tombol.addEventListener(n, () => setDekat(true));
for (const n of ["pointerleave", "blur"]) tombol.addEventListener(n, () => setDekat(false));

const LEBAR_MAKS = 1280;
let stream = null;
let diizinkan = false;
const video = document.createElement("video");
video.autoplay = true;
video.playsInline = true;
video.muted = true;
Object.assign(video.style, { position: "fixed", width: "1px", height: "1px", opacity: "0", pointerEvents: "none" });

const PESAN_ERROR = {
  NotAllowedError: "Izin kamera ditolak. Aktifkan lewat pengaturan situs di browser, lalu coba lagi.",
  NotFoundError: "Kamera tidak ditemukan di perangkat ini.",
  NotReadableError: "Kamera sedang dipakai aplikasi lain."
};

function matikanKamera() {
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
  video.remove();
}

async function ambilDanSimpan() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Browser tidak mendukung kamera, atau halaman tidak dibuka lewat HTTPS.");
  }
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "user", width: { ideal: 1280 } },
    audio: false
  });
  document.body.append(video);
  video.srcObject = stream;
  await video.play();
  if (!video.videoWidth) {
    await new Promise(ok => video.addEventListener("loadeddata", ok, { once: true }));
  }
  const skala = Math.min(1, LEBAR_MAKS / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * skala);
  canvas.height = Math.round(video.videoHeight * skala);
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  const fotoBlob = await new Promise(ok => canvas.toBlob(ok, "image/jpeg", 0.85));
  matikanKamera();
  if (!fotoBlob) throw new Error("Gagal mengambil gambar.");

  const res = await fetch("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "image/jpeg" },
    body: fotoBlob
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Gagal menyimpan foto.");
}

addEventListener("pagehide", matikanKamera);

tombol.onclick = async () => {
  if (mulaiLedak || tombol.disabled) return;
  tombol.disabled = true;
  try {
    await ambilDanSimpan();
    diizinkan = true;
  } catch (err) {
    matikanKamera();
    $("bujukan").textContent = PESAN_ERROR[err.name] || err.message;
    tombol.disabled = false;
    return;
  }
  tombol.disabled = false;
  if (!diam) {
    navigator.vibrate?.([40, 90, 70]);
    mulaiLedak = performance.now();
    sampul.classList.add("membuka");
    await new Promise(r => setTimeout(r, 1500));
  }
  location.hash = "album";
  atur();
};

/* ---------- Album ---------- */
const lapis = document.querySelectorAll("#latar i");
let lapisKini = 0;
function gantiLatar(file) {
  if (adalahVideo(file)) return;
  lapis[lapisKini].classList.remove("aktif");
  lapisKini = 1 - lapisKini;
  lapis[lapisKini].style.backgroundImage = `url("${encodeURI(file)}")`;
  lapis[lapisKini].classList.add("aktif");
}
const pengamat = new IntersectionObserver(daftar => {
  for (const d of daftar) if (d.isIntersecting) gantiLatar(foto[d.target.dataset.i].file);
}, { rootMargin: "-50% 0px -50% 0px" });

foto.forEach((f, i) => {
  const fig = document.createElement("figure");
  const btn = document.createElement("button");
  const media = adalahVideo(f.file) ? document.createElement("video") : document.createElement("img");
  const cap = document.createElement("figcaption");
  const b = document.createElement("b");
  fig.dataset.i = i;
  btn.type = "button";
  btn.className = "cetak";
  btn.setAttribute("aria-label", `Perbesar media: ${f.judul}`);
  media.src = f.file;
  if (adalahVideo(f.file)) {
    media.autoplay = true;
    media.loop = true;
    media.muted = true;
    media.playsInline = true;
    media.preload = "metadata";
  } else {
    media.alt = f.judul;
  }
  b.textContent = f.judul;
  cap.append(b, f.cerita);
  btn.append(media);
  btn.onclick = () => { tampil(i); $("besar").showModal(); };
  fig.append(btn, cap);
  $("galeri").append(fig);
  pengamat.observe(fig);
});

// Alamat #album membuat tombol kembali di HP menutup album, bukan keluar dari situs
let terakhir = null;
function atur() {
  const buka = diizinkan && location.hash === "#album";
  if (!diizinkan && location.hash === "#album") history.replaceState(null, "", location.pathname + location.search);
  if (buka === terakhir) return;
  terakhir = buka;
  if ($("besar").open) $("besar").close();
  sampul.hidden = buka;
  $("album").hidden = !buka;
  sampul.classList.remove("membuka");
  mulaiLedak = 0;
  setDekat(false);
  jalankan(!buka);
  scrollTo(0, 0);
  if (buka) {
    gantiLatar(gambarSampul[0].file);
    $("judul").focus({ preventScroll: true });
  }
}
addEventListener("hashchange", atur);
atur();
$("tutup").onclick = () => { location.hash = ""; };

/* ---------- Foto & video besar ---------- */
let kini = 0;
function tampil(i) {
  kini = (i + foto.length) % foto.length;
  const item = foto[kini];
  const besarFoto = $("besar-foto");
  const besarVideo = $("besar-video");
  if (adalahVideo(item.file)) {
    besarFoto.hidden = true;
    besarFoto.src = "";
    besarVideo.hidden = false;
    besarVideo.src = item.file;
    besarVideo.play().catch(() => {});
  } else {
    besarVideo.pause();
    besarVideo.hidden = true;
    besarVideo.src = "";
    besarFoto.hidden = false;
    besarFoto.src = item.file;
    besarFoto.alt = item.judul;
  }
}
$("sebelum").onclick = () => tampil(kini - 1);
$("lanjut").onclick = () => tampil(kini + 1);
$("keluar").onclick = () => $("besar").close();
$("besar").addEventListener("close", () => {
  $("besar-video").pause();
  $("besar-video").src = "";
});
$("besar").addEventListener("keydown", e => {
  if (e.key === "ArrowLeft") tampil(kini - 1);
  if (e.key === "ArrowRight") tampil(kini + 1);
});
