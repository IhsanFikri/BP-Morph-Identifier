# 🐍 Ball Python Morph Identifier v2.0.0

<div align="center">

![Ball Python Morph Identifier](https://img.shields.io/badge/Ball_Python-Morph_Identifier-d4a84b?style=for-the-badge&logo=python&logoColor=white)
![AI Powered](https://img.shields.io/badge/AI-ConvNeXt--Large_v4.1-34d399?style=for-the-badge)
![License](https://img.shields.io/badge/License-CC_BY--NC--ND_4.0-blue?style=for-the-badge)

**Identifikasi morph ball python Anda secara otomatis menggunakan AI — dengan filter genetik Mendelian dan clutch screening untuk 2–10 hatchling.**

Upload foto ball python, dan aplikasi akan menganalisis gambar untuk mengenali pola warna dan morph ular Anda — ditenagai model v4.1 Top-60 ConvNeXt-Large dengan kalibrasi Bayesian, dukungan multi-angle (dorsal/belly/head), dan Cross-Sibling Transformer untuk screening satu clutch sekaligus.

[Demo Langsung](https://huggingface.co/spaces/samfhy/ball-python-morph-identifier) · [Laporkan Bug](https://github.com/issues) · [Request Fitur](https://github.com/issues)

</div>

---

## ✨ Fitur Utama

| Fitur | Deskripsi |
|-------|-----------|
| 🧠 **AI-Powered v4.1** | Model Top-60 ConvNeXt-Large + Cross-Sibling Transformer dengan Platt calibration |
| 🏷️ **60 Morph** | Mengenali 60 jenis morph termasuk Pastel, Banana (Coral Glow), Piebald, Clown, dll |
| 🎯 **Multi-Label** | Bisa mendeteksi beberapa morph sekaligus dalam satu gambar |
| 🧬 **Filter Genetik Sire & Dam** | Eliminasi morph mustahil secara Mendelian + kalibrasi Bayesian posterior |
| 📸 **Multi-Angle Upload** | Foto dorsal ekstra, belly/ventral, dan head/headstamp di-pool via MultiViewPooler |
| 🐣 **Clutch Screening** | Screen 2–10 hatchling sekaligus, ranking prioritas lab shed sequencing |
| 📊 **Confidence Score** | Menampilkan persentase keyakinan + breakdown Mendelian lengkap (markdown) |
| 🖼️ **Drag & Drop** | Upload gambar dengan drag & drop, paste dari clipboard, atau pilih file |
| 🌙 **Dark Theme** | UI premium dengan dark mode, glassmorphism, dan animasi halus |
| 🔌 **Auto-Connect** | Otomatis terhubung ke HuggingFace Space API + sinkron daftar morph dari `/config` |
| 🐳 **Docker Ready** | Siap di-deploy ke container Docker |

## 📸 Screenshot

### Halaman Utama
Tampilan utama dengan area upload dan panel hasil prediksi.

### Hasil Identifikasi
Setelah upload gambar, AI menampilkan morph yang terdeteksi beserta confidence score.

---

## 🚀 Quick Start

### Opsi 1: Buka Langsung di Browser

Cukup buka file `index.html` langsung di browser — tidak perlu install apapun!

```
📂 BP-Morph-Identifier/
   └── index.html  ← Klik dua kali untuk membuka
```

> **Catatan:** Beberapa browser mungkin memblokir request API saat dibuka via `file://`. Gunakan Opsi 2 jika mengalami masalah.

### Opsi 2: Local Development Server

```bash
# Menggunakan npx (Node.js diperlukan)
npx serve .

# Atau menggunakan Python
python -m http.server 3000

# Atau menggunakan PHP
php -S localhost:3000
```

Buka **http://localhost:3000** di browser.

### Opsi 3: Docker (Recommended untuk Production)

```bash
# Build & jalankan dengan satu perintah
docker compose up -d

# Aplikasi berjalan di http://localhost:8080
```

Lihat bagian [Deploy dengan Docker](#-deploy-dengan-docker) untuk detail lebih lanjut.

---

## 📖 Cara Menggunakan

### 1. Upload Gambar

Anda bisa upload gambar ball python dengan 3 cara:
- **Drag & Drop** — Seret gambar ke area upload
- **Klik "pilih file"** — Pilih dari file manager
- **Paste (Ctrl+V)** — Paste gambar dari clipboard

Format yang didukung: **JPG, PNG, WEBP** (maks 20MB)

### 2. (Opsional) Tambah Foto Multi-Angle

Buka accordion **"Foto Tambahan"** untuk menambahkan:
- **Dorsal / badan ekstra** — foto tubuh tambahan dari sudut lain
- **Perut / ventral** — membantu morph YB, Gravel, Asphalt, Specter, Fire
- **Kepala / headstamp** — membantu Clown, Spotnose, Blade, Orange Dream

Foto akan di-pool oleh **MultiViewPooler v4.1** (perhatian view per-morph yang dipelajari).

### 3. (Opsional) Isi Morph Orang Tua — Sire & Dam

Buka accordion **"Morph Orang Tua"** lalu pilih morph visual induk jantan (Sire) dan betina (Dam) dari chip yang tersedia. Ada juga field **Het Recessive** dan **Gen Super (Homozygous)** untuk presisi genetik lebih tinggi.

Manfaat: AI mengeliminasi morph yang **mustahil secara biologi** dan menerapkan kalibrasi Bayesian — sangat membantu untuk morph subtle dan *allelic twins* (Butter/Lesser, Fire/Vanilla, Black Pastel/Cinnamon, YB/Gravel/Asphalt/Specter, Calico/Sugar).

### 4. Identifikasi Morph

Klik tombol **"Identifikasi Morph"** untuk memulai analisis. AI akan memproses gambar dan menampilkan hasilnya dalam beberapa detik.

### 5. Lihat Hasil

Hasil ditampilkan berupa:
- **Kartu morph** dengan nama, confidence score, dan progress bar berwarna (hijau = tinggi, kuning = sedang, merah = rendah)
- **"Detail Analisis & Filter Genetik"** — breakdown lengkap: guaranteed morphs dari orang tua, tabel prior Mendelian vs posterior Bayesian per kandidat, carrier resesif tersembunyi, dan morph yang mustahil

### 6. Clutch Screening (2–10 Hatchling)

Scroll ke section **"Clutch Screening"**:
1. Upload foto **minimal 2, maksimal 10** hatchling dari clutch yang sama (1 foto per bayi, idealnya pencahayaan similar)
2. Isi morph Sire & Dam (sangat meningkatkan akurasi screening +10–12 poin)
3. Klik **"Screen Clutch — Prioritas Lab"**

AI membandingkan saudara-saudara dalam satu clutch (*Cross-Sibling Residual Transformer*) untuk mengeliminasi efek pencahayaan/background bersama, lalu menampilkan:
- **Verdict clutch** (mis. "Strong visual split detected across siblings")
- **Gallery hatchling ter-ranking** — #1 = kandidat teratas untuk lab shed sequencing
- **Tabel per-hatchling** (morph tercetak, jumlah gen diekspektasikan, standout vs saudara, triage score)
- **Tabel per-gene** (prior Mendelian vs posterior terukur, spread LLR antar saudara)

### 7. Coba Contoh

Klik salah satu thumbnail di bagian **"Contoh Morph"** untuk mencoba dengan gambar contoh yang sudah disediakan.

---

## 🔑 Pengaturan API (Opsional)

### Kapan Perlu API Token?

| Situasi | Token Diperlukan? |
|---------|-------------------|
| Space public (default) | ❌ Tidak perlu |
| Space private / gated | ✅ Wajib |
| Rate limit lebih tinggi | ✅ Disarankan |

### Cara Memasukkan Token

1. Dapatkan token di [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens)
2. Klik ikon ⚙️ (gear) di navbar
3. Paste token di field **"HuggingFace API Token"**
4. Klik **"Simpan & Reconnect"**

> **Keamanan:** Token hanya disimpan di `localStorage` browser Anda. Tidak dikirim ke server manapun selain HuggingFace.

### Status Koneksi

Lihat indikator di navbar:
- 🟢 **AI Model Active** — Terhubung dan siap digunakan
- 🟡 **Connecting...** — Sedang menghubungkan
- 🔴 **Offline** — Tidak terhubung; daftar morph memakai data bawaan (v4.1 Top-60)

> **Tips:** Space ini berjalan di **ZeroGPU** dengan kuota terbatas untuk pengguna anonim. Jika muncul error *"You have exceeded your ZeroGPU runs limit"*, tambahkan HF Token gratis di menu ⚙️ Pengaturan untuk kuota yang lebih besar.

---

## 🐳 Deploy dengan Docker

### Prasyarat

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) terinstall dan running

### Docker Compose (Recommended)

```bash
# Clone atau download project
cd BP-Morph-Identifier

# Build dan jalankan
docker compose up -d

# Cek status
docker compose ps

# Lihat logs
docker compose logs -f

# Stop
docker compose down
```

Aplikasi berjalan di **http://localhost:8080**

### Docker Manual

```bash
# Build image
docker build -t bp-morph-identifier .

# Jalankan container
docker run -d \
  --name bp-morph \
  -p 8080:80 \
  --restart unless-stopped \
  bp-morph-identifier

# Cek status
docker ps

# Stop & hapus
docker stop bp-morph && docker rm bp-morph
```

### Ganti Port

Edit `docker-compose.yml`:
```yaml
ports:
  - "3000:80"  # Ganti 3000 dengan port yang diinginkan
```

Atau saat docker run:
```bash
docker run -d -p 3000:80 bp-morph-identifier
```

### Health Check

```bash
curl http://localhost:8080/health
# Response: {"status":"ok"}
```

---

## 🏗️ Struktur Project

```
BP-Morph-Identifier/
├── index.html           # Halaman utama (HTML)
├── style.css            # Styling & design system (CSS)
├── app.js               # Logic aplikasi & API integration (JS)
├── Dockerfile           # Container image (Nginx Alpine)
├── docker-compose.yml   # Docker orchestration
├── nginx.conf           # Konfigurasi Nginx (gzip, cache, security)
├── .dockerignore        # File yang diabaikan saat Docker build
└── README.md            # Dokumentasi (file ini)
```

---

## 🧬 Daftar Morph yang Didukung

Aplikasi ini dapat mengenali **60 morph** ball python (daftar disinkronkan otomatis dari `/config` Space saat koneksi):

<details>
<summary>Klik untuk melihat daftar lengkap</summary>

Acid · Albino · Asphalt · Axanthic (TSK) · Axanthic (VPI) · Bamboo · Banana (Coral Glow) · Black Head · Black Pastel · Blade · Bongo · Butter · Calico · Champagne · Chocolate · Cinnamon · Clown · Confusion · Cypress · Desert Ghost · Enchi · Fire · GHI · Genetic Stripe · Gravel · Het Red Axanthic · Hidden Gene Woma · Hurricane · Hypo · Lace · Lavender Albino · Leopard · Lesser · Mahogany · Mojave · Mystic · Normal · Orange Dream · Pastel · Phantom · Piebald · Pinstripe · Puzzle · Red Stripe · Russo · Special · Specter · Spider · Spotnose · Stranger · Sugar · Sunset · Super Enchi · Super Orange Dream · Super Pastel · Super Yellow Belly · Ultramel · Vanilla · Wookie · Yellow Belly

**Catatan taksonomi (v4.1):**
- *Coral Glow* digabung ke dalam **Banana**
- *Butter* dan *Lesser* dipertahankan sebagai kelas terpisah
- **Super Pastel, Super Enchi, Super Orange Dream,** dan **Super Yellow Belly** adalah kelas eksplisit

</details>

---

## ⚙️ Teknologi

| Layer | Teknologi |
|-------|-----------|
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES Modules) |
| **Design** | Custom CSS Design System, Glassmorphism, CSS Animations |
| **Font** | [Inter](https://fonts.google.com/specimen/Inter) (UI), [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) (Code) |
| **API Client** | [@gradio/client](https://www.npmjs.com/package/@gradio/client) via CDN + fallback Gradio Queue REST (`/gradio_api/queue/join` → SSE) |
| **Markdown** | [marked.js](https://marked.js.org/) via CDN (render breakdown Mendelian dari API) |
| **AI Model** | v4.1 Top-60 ConvNeXt-Large + ClutchDifferentialNet (Cross-Sibling Transformer, PyTorch) |
| **Backend** | [HuggingFace Spaces](https://huggingface.co/spaces/samfhy/ball-python-morph-identifier) (Gradio 6, ZeroGPU) |
| **Container** | Docker + Nginx Alpine |

---

## 🔧 Troubleshooting

| Masalah | Solusi |
|---------|--------|
| Status menunjukkan "Offline" | HF Space mungkin sedang sleep. Buka [Space langsung](https://huggingface.co/spaces/samfhy/ball-python-morph-identifier) untuk membangunkannya |
| Error "exceeded your ZeroGPU runs limit" | Kuota GPU anonim habis. Tambahkan HF Token di ⚙️ Pengaturan, atau tunggu reset kuota |
| CORS error di console | Jangan buka via `file://`. Gunakan local server atau Docker |
| Gambar tidak bisa di-upload | Pastikan format JPG/PNG/WEBP dan ukuran < 20MB |
| Clutch screening gagal | Pastikan jumlah foto hatchling antara 2–10 |
| Docker build gagal | Pastikan Docker Desktop sedang running |
| Port 8080 sudah dipakai | Ganti port di `docker-compose.yml` |
| Token ditolak | Pastikan token dimulai dengan `hf_` dan masih valid |
| Hasil tidak akurat | Pastikan foto jelas, pencahayaan baik, ular terlihat jelas; isi morph Sire & Dam untuk akurasi lebih tinggi; tambah foto belly/head untuk morph subtle |

---

## 🙏 Kredit

- **AI Model** oleh [samfhy](https://huggingface.co/samfhy) — Model v4.1 Top-60 ConvNeXt-Large + ClutchDifferentialNet, dilatih dengan dataset dari MorphMarket
- **HuggingFace Spaces** — Platform hosting untuk model AI
- **Gradio** — Framework untuk API model machine learning

---

## 📄 Lisensi

Project ini mengikuti lisensi dari model asli: [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/)

- ✅ Boleh digunakan untuk keperluan non-komersial
- ✅ Boleh di-share dengan memberikan kredit
- ❌ Tidak boleh dimodifikasi untuk distribusi komersial
- ❌ Tidak boleh digunakan untuk tujuan komersial
