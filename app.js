/* ============================================================
   Ball Python Morph Identifier — Application Logic
   Menggunakan @gradio/client untuk koneksi ke HuggingFace Space

   Sinkron dengan Space v4.1 (samfhy/ball-python-morph-identifier):
     - Endpoint `/predict_single`  (fn_index 1) → [Label, Markdown]
     - Endpoint `/predict_clutch`  (fn_index 2) → [Markdown, Gallery, Dataframe, Dataframe]
     - 60 morph label + filter genetik Sire/Dam (Mendelian + Bayes)
     - Multi-angle upload (dorsal ekstra / belly / head) via MultiViewPooler
     - Clutch Screening 2–10 hatchlings (Cross-Sibling Transformer)
   ============================================================ */

// ---- Configuration ----
// Default values (bisa di-override via Settings Modal → disimpan di localStorage)
const DEFAULT_HF_SPACE = 'samfhy/ball-python-morph-identifier';

// Dynamic getters — ambil dari localStorage jika ada
function getHfSpace() {
    return localStorage.getItem('bp_hf_space') || DEFAULT_HF_SPACE;
}

function getApiUrl() {
    const space = getHfSpace();
    // Konversi format "user/space" ke URL HuggingFace
    return `https://${space.replace('/', '-')}.hf.space`;
}

function getHfToken() {
    return localStorage.getItem('bp_hf_token') || null;
}

// Gradio client instance (akan di-init saat connect)
let gradioClient = null;

// ---- Data Morph Fallback (v4.1 Top-60) ----
// Daftar label lengkap termasuk "Normal" (fallback jika /config gagal diakses)
const FALLBACK_MORPH_LABELS = [
    'Acid', 'Albino', 'Asphalt', 'Axanthic (TSK)', 'Axanthic (VPI)', 'Bamboo',
    'Banana', 'Black Head', 'Black Pastel', 'Blade', 'Bongo', 'Butter', 'Calico',
    'Champagne', 'Chocolate', 'Cinnamon', 'Clown', 'Confusion', 'Cypress',
    'Desert Ghost', 'Enchi', 'Fire', 'GHI', 'Genetic Stripe', 'Gravel',
    'Het Red Axanthic', 'Hidden Gene Woma', 'Hurricane', 'Hypo', 'Lace',
    'Lavender Albino', 'Leopard', 'Lesser', 'Mahogany', 'Mojave', 'Mystic',
    'Normal', 'Orange Dream', 'Pastel', 'Phantom', 'Piebald', 'Pinstripe',
    'Puzzle', 'Red Stripe', 'Russo', 'Special', 'Specter', 'Spider', 'Spotnose',
    'Stranger', 'Sugar', 'Sunset', 'Super Enchi', 'Super Orange Dream',
    'Super Pastel', 'Super Yellow Belly', 'Ultramel', 'Vanilla', 'Wookie',
    'Yellow Belly'
];

// Morph resesif (untuk dropdown "Het Recessives") — sesuai src/mendelian.py di Space
const FALLBACK_RECESSIVE_MORPHS = [
    'Albino', 'Axanthic (TSK)', 'Axanthic (VPI)', 'Clown', 'Desert Ghost',
    'Genetic Stripe', 'Hypo', 'Lavender Albino', 'Piebald', 'Puzzle',
    'Sunset', 'Ultramel'
];

// Morph incomplete-dominant yang eligible jadi "Super" (homozygous)
const FALLBACK_SUPER_ELIGIBLE = [
    'Acid', 'Asphalt', 'Bamboo', 'Banana', 'Black Head', 'Black Pastel', 'Blade',
    'Bongo', 'Butter', 'Calico', 'Chocolate', 'Cinnamon', 'Confusion', 'Cypress',
    'Enchi', 'Fire', 'GHI', 'Gravel', 'Het Red Axanthic', 'Hurricane', 'Lace',
    'Leopard', 'Lesser', 'Mahogany', 'Mojave', 'Mystic', 'Orange Dream', 'Phantom',
    'Red Stripe', 'Russo', 'Special', 'Specter', 'Spotnose', 'Stranger', 'Sugar',
    'Vanilla', 'Wookie', 'Yellow Belly'
];

// Alias tampilan (nilai canonical yang dikirim ke API tetap di kiri→kanan terbalik)
const DISPLAY_ALIASES = {
    'Banana': 'Banana (Coral Glow)'
};

function displayLabel(value) {
    return DISPLAY_ALIASES[value] || value;
}

// Daftar pilihan aktif — dioverride dari /config Space saat connect berhasil
let currentChoices = {
    visual: FALLBACK_MORPH_LABELS.filter(m => m !== 'Normal').map(m => [displayLabel(m), m]),
    het: FALLBACK_RECESSIVE_MORPHS.map(m => [m, m]),
    super: FALLBACK_SUPER_ELIGIBLE.map(m => [displayLabel(m), m])
};

let MORPH_LABELS = [...FALLBACK_MORPH_LABELS].sort();

// Morph color mapping for visual enrichment
const MORPH_COLORS = {
    'Pastel': '#f0d078',
    'Banana': '#fbbf24',
    'Albino': '#fef3c7',
    'Clown': '#c084fc',
    'Piebald': '#e2e8f0',
    'Normal': '#78716c',
    'Enchi': '#d97706',
    'Fire': '#ef4444',
    'Mojave': '#6b7280',
    'GHI': '#1f2937',
    'Black Pastel': '#374151',
    'Cinnamon': '#92400e',
    'Chocolate': '#78350f',
    'Axanthic (VPI)': '#9ca3af',
    'Lavender Albino': '#c4b5fd',
    'Spotnose': '#a3e635',
    'Acid': '#facc15',
    'Specter': '#475569',
    'Bamboo': '#86efac',
    'default': '#d4a84b'
};

// Example images data
const EXAMPLES = [
    {
        url: 'images/enchi_albino_clown.png',
        label: 'Enchi, Albino, Clown',
        morphs: ['Enchi', 'Albino', 'Clown']
    },
    {
        url: 'images/hypo_banana_pastel_enchi.png',
        label: 'Hypo, Banana, Pastel, Enchi',
        morphs: ['Hypo', 'Banana', 'Pastel', 'Enchi']
    },
    {
        url: 'images/mojave_ghi.png',
        label: 'Mojave, GHI',
        morphs: ['Mojave', 'GHI']
    },
    {
        url: 'images/yb_pastel_gravel.png',
        label: 'YB, Pastel, Gravel',
        morphs: ['Yellow Belly', 'Pastel', 'Gravel']
    },
    {
        url: 'images/ivory.png',
        label: 'Super Yellow Belly',
        morphs: ['Yellow Belly']
    }
];


// ---- Application State ----
// Multi-angle uploads (foto tambahan per kategori)
let extraFiles = [];   // dorsal / body ekstra
let bellyFiles = [];   // belly / ventral
let headFiles = [];    // head / headstamp

// Clutch screening files (2–10 hatchlings)
let clutchFiles = [];

// State filter genetik per konteks (identifikasi tunggal vs clutch)
function newParentsState() {
    return {
        sireVisual: [], sireHets: [], sireSupers: [],
        damVisual: [], damHets: [], damSupers: []
    };
}
const parentsSingle = newParentsState();
const parentsClutch = newParentsState();


// ---- DOM Elements ----
const uploadZone = document.getElementById('upload-zone');
const fileInput = document.getElementById('file-input');
const uploadContent = document.getElementById('upload-content');
const previewContainer = document.getElementById('preview-container');
const previewImage = document.getElementById('preview-image');
const removeBtn = document.getElementById('remove-btn');
const identifyBtn = document.getElementById('identify-btn');
const browseTrigger = document.getElementById('browse-trigger');
const pasteTrigger = document.getElementById('paste-trigger');
const tabModeUpload = document.getElementById('tab-mode-upload');
const tabModePaste = document.getElementById('tab-mode-paste');
const modeUploadContent = document.getElementById('mode-upload-content');
const modePasteContent = document.getElementById('mode-paste-content');
const pasteBox = document.getElementById('paste-box');
const examplesGrid = document.getElementById('examples-grid');
const examplesSection = document.getElementById('examples-section');
const examplesToggle = document.getElementById('examples-toggle');
const toggleText = document.getElementById('toggle-text');
const resultsEmpty = document.getElementById('results-empty');
const resultsLoading = document.getElementById('results-loading');
const resultsDisplay = document.getElementById('results-display');
const resultsSummary = document.getElementById('results-summary');
const resultsList = document.getElementById('results-list');
const morphGrid = document.getElementById('morph-grid');
const navbar = document.getElementById('navbar');

let currentImageData = null; // File object atau Blob


// ---- Initialize ----
document.addEventListener('DOMContentLoaded', () => {
    initParticles();
    initExamples();
    initMorphGrid();
    initEventListeners();
    initScrollObserver();
    initSettingsModal();     // Settings modal logic
    initExtraAngles();       // Upload multi-angle (belly/head/ekstra)
    initParentSelectors();   // Chip selector Sire & Dam
    initClutchSection();     // Clutch screening 2–10 hatchlings
    initQrisPopup();         // Popup support QRIS (VPS & domain)
    connectToHuggingFace();  // Auto-connect ke HF Space
});


// ============================================================
// QRIS Support Popup (VPS & Domain)
// ============================================================

const QRIS_SESSION_KEY = 'bp_qris_seen';

function initQrisPopup() {
    const modal = document.getElementById('qris-modal');
    const fab = document.getElementById('qris-fab');
    const closeBtn = document.getElementById('qris-close');
    if (!modal || !fab) return;

    const open = () => {
        modal.style.display = 'flex';
        sessionStorage.setItem(QRIS_SESSION_KEY, '1');
    };
    const close = () => {
        modal.style.display = 'none';
    };

    fab.addEventListener('click', open);
    if (closeBtn) closeBtn.addEventListener('click', close);

    // Tutup via klik overlay
    modal.addEventListener('click', (e) => {
        if (e.target === modal) close();
    });

    // Tutup via tombol Escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.style.display === 'flex') close();
    });

    // Muncul otomatis di awal kunjungan (sekali per sesi browser)
    if (!sessionStorage.getItem(QRIS_SESSION_KEY)) {
        setTimeout(open, 700);
    }
}


// ============================================================
// HuggingFace Gradio API Connection
// ============================================================

/**
 * Connect ke HuggingFace Space menggunakan @gradio/client
 * Library ini handle CORS, upload, dan session management otomatis
 */
async function connectToHuggingFace() {
    updateConnectionStatus('connecting');

    const hfSpace = getHfSpace();
    const hfToken = getHfToken();

    console.log(`🔗 Connecting to: ${hfSpace}${hfToken ? ' (with token)' : ' (no token)'}`);

    try {
        // Coba pakai @gradio/client jika tersedia
        try {
            const module = await import('https://cdn.jsdelivr.net/npm/@gradio/client/+esm');
            const { Client } = module;

            // Connect dengan atau tanpa token
            const connectOptions = {};
            if (hfToken) {
                connectOptions.hf_token = hfToken;
            }

            gradioClient = await Client.connect(hfSpace, connectOptions);
            console.log('✅ Connected to HuggingFace Space via @gradio/client');
            updateConnectionStatus('connected');
            showToast('✅', `Terhubung ke ${hfSpace}${hfToken ? ' (authenticated)' : ''}`);

            // Muat konfigurasi Space (daftar morph & pilihan dropdown terbaru)
            await loadSpaceConfig();
            return;
        } catch (e) {
            console.warn('Gradio client import failed, falling back to REST API:', e);
        }

        // Fallback: Test koneksi via REST API
        const response = await fetch(`${getApiUrl()}/config`, {
            method: 'GET',
            headers: authHeaders(),
            signal: AbortSignal.timeout(10000)
        });

        if (response.ok) {
            console.log('✅ Connected to HuggingFace Space via REST API');
            updateConnectionStatus('connected');
            showToast('✅', `Terhubung ke ${hfSpace} via REST API`);
            await loadSpaceConfig();
        } else {
            throw new Error(`HTTP ${response.status}`);
        }
    } catch (error) {
        console.warn('⚠️ Could not connect to HuggingFace:', error);
        updateConnectionStatus('offline');
        showToast('⚠️', 'Mode offline — gunakan daftar morph bawaan');
    }
}

function authHeaders() {
    const hfToken = getHfToken();
    return hfToken ? { 'Authorization': `Bearer ${hfToken}` } : {};
}


/**
 * Muat /config dari Space untuk mengambil:
 *  - daftar morph terbaru (60 label v4.1)
 *  - choices dropdown Sire/Dam (visual, het recessive, super)
 * Agar UI selalu sinkron dengan model di Space tanpa deploy ulang.
 */
async function loadSpaceConfig() {
    try {
        const response = await fetch(`${getApiUrl()}/config`, {
            headers: authHeaders(),
            signal: AbortSignal.timeout(15000)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const cfg = await response.json();

        const components = cfg.components || [];
        const findDropdownChoices = (matchFn) => {
            for (const c of components) {
                if (c.type === 'dropdown' && matchFn(String((c.props || {}).label || ''))) {
                    return normalizeChoices(c.props.choices);
                }
            }
            return null;
        };

        const visual = findDropdownChoices(l => l.includes('Sire') && l.includes('Visual'));
        const het = findDropdownChoices(l => l.includes('Het Recessives'));
        const sup = findDropdownChoices(l => l.includes('Homozygous'));

        if (visual && visual.length) {
            currentChoices.visual = visual;
            // Daftar label lengkap = semua choice visual + "Normal"
            const values = [...new Set(visual.map(pair => pair[1]))];
            MORPH_LABELS = [...new Set([...values, 'Normal'])].sort();
        }
        if (het && het.length) currentChoices.het = het;
        if (sup && sup.length) currentChoices.super = sup;

        console.log(`📋 Config Space dimuat: ${MORPH_LABELS.length} morph label`);
        refreshMorphCatalog();
        renderAllParentSelectors();
    } catch (e) {
        console.warn('⚠️ Gagal memuat /config Space, memakai daftar fallback:', e);
    }
}

function normalizeChoices(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.map(c => {
        if (Array.isArray(c)) return [String(c[0]), String(c[1] !== undefined ? c[1] : c[0])];
        return [String(c), String(c)];
    });
}


/**
 * Update status indikator koneksi di navbar
 */
function updateConnectionStatus(status) {
    const statusDot = document.querySelector('.status-dot');
    const statusText = document.querySelector('.nav-status span');
    const navStatus = document.querySelector('.nav-status');

    if (!statusDot || !statusText) return;

    switch (status) {
        case 'connecting':
            statusDot.style.background = '#fbbf24';
            statusText.textContent = 'Connecting...';
            navStatus.style.borderColor = 'rgba(251, 191, 36, 0.2)';
            navStatus.style.background = 'rgba(251, 191, 36, 0.1)';
            statusText.style.color = '#fbbf24';
            statusDot.style.animation = 'statusPulse 0.8s ease-in-out infinite';
            break;
        case 'connected':
            statusDot.style.background = '#34d399';
            statusText.textContent = 'AI Model Active';
            navStatus.style.borderColor = 'rgba(52, 211, 153, 0.2)';
            navStatus.style.background = 'rgba(52, 211, 153, 0.15)';
            statusText.style.color = '#34d399';
            statusDot.style.animation = 'statusPulse 2s ease-in-out infinite';
            break;
        case 'offline':
            statusDot.style.background = '#f87171';
            statusText.textContent = 'Offline (Demo)';
            navStatus.style.borderColor = 'rgba(248, 113, 113, 0.2)';
            navStatus.style.background = 'rgba(248, 113, 113, 0.1)';
            statusText.style.color = '#f87171';
            statusDot.style.animation = 'none';
            break;
    }
}


// ============================================================
// API Layer — Gradio Queue Protocol (v4.1 Space)
// ============================================================

const FN_INDEX_PREDICT_SINGLE = 1;
const FN_INDEX_PREDICT_CLUTCH = 2;

/**
 * Bangun array input untuk /predict_single, sesuai urutan komponen di Space:
 * [img, extra_files, sire_visual, sire_hets, sire_supers,
 *  dam_visual, dam_hets, dam_supers, belly_files, head_files]
 */
function buildSinglePayload(imgFile) {
    return [
        imgFile,
        extraFiles.length ? extraFiles.map(f => f.file) : null,
        parentsSingle.sireVisual.length ? [...parentsSingle.sireVisual] : null,
        parentsSingle.sireHets.length ? [...parentsSingle.sireHets] : null,
        parentsSingle.sireSupers.length ? [...parentsSingle.sireSupers] : null,
        parentsSingle.damVisual.length ? [...parentsSingle.damVisual] : null,
        parentsSingle.damHets.length ? [...parentsSingle.damHets] : null,
        parentsSingle.damSupers.length ? [...parentsSingle.damSupers] : null,
        bellyFiles.length ? bellyFiles.map(f => f.file) : null,
        headFiles.length ? headFiles.map(f => f.file) : null
    ];
}

/**
 * Bangun array input untuk /predict_clutch:
 * [clutch_files, sire_visual, sire_hets, sire_supers, dam_visual, dam_hets, dam_supers]
 */
function buildClutchPayload() {
    const p = parentsClutch;
    return [
        clutchFiles.map(f => f.file),
        p.sireVisual.length ? [...p.sireVisual] : null,
        p.sireHets.length ? [...p.sireHets] : null,
        p.sireSupers.length ? [...p.sireSupers] : null,
        p.damVisual.length ? [...p.damVisual] : null,
        p.damHets.length ? [...p.damHets] : null,
        p.damSupers.length ? [...p.damSupers] : null
    ];
}

/**
 * Jalankan prediksi via @gradio/client (strategi utama)
 */
async function predictViaClient(apiName, dataArr) {
    const result = await gradioClient.predict(apiName, dataArr);
    return result.data;
}

/**
 * Upload file ke Space via REST → kembalikan path server
 */
async function restUploadFile(file) {
    const apiUrl = getApiUrl();
    const formData = new FormData();
    formData.append('files', file, file.name || 'image.png');

    const response = await fetch(`${apiUrl}/gradio_api/upload`, {
        method: 'POST',
        headers: authHeaders(),
        body: formData
    });

    if (!response.ok) {
        throw new Error(`Upload failed: ${response.status}`);
    }

    const uploadResult = await response.json();
    return uploadResult[0];
}

function toFileData(path, name) {
    return {
        path,
        orig_name: name || 'image.png',
        meta: { _type: 'gradio.FileData' }
    };
}

/**
 * Jalankan prediksi via REST API dengan protokol queue Gradio 5/6:
 * POST /gradio_api/queue/join → GET /gradio_api/queue/data (SSE stream)
 */
async function restQueueCall(fnIndex, dataArr, timeoutMs = 300000) {
    const apiUrl = getApiUrl();
    const sessionHash = generateSessionHash();

    // Step 1: join queue
    const joinResponse = await fetch(`${apiUrl}/gradio_api/queue/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
            data: dataArr,
            fn_index: fnIndex,
            session_hash: sessionHash
        })
    });

    if (!joinResponse.ok) {
        const detail = await joinResponse.text().catch(() => '');
        throw new Error(`Queue join failed: ${joinResponse.status} ${detail.slice(0, 160)}`);
    }

    // Step 2: baca SSE stream sampai process_completed
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const streamResponse = await fetch(
            `${apiUrl}/gradio_api/queue/data?session_hash=${encodeURIComponent(sessionHash)}`,
            { headers: authHeaders(), signal: controller.signal }
        );

        if (!streamResponse.ok || !streamResponse.body) {
            throw new Error(`Queue data stream failed: ${streamResponse.status}`);
        }

        const reader = streamResponse.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            let newlineIdx;
            while ((newlineIdx = buffer.indexOf('\n')) >= 0) {
                const line = buffer.slice(0, newlineIdx).trim();
                buffer = buffer.slice(newlineIdx + 1);

                if (!line.startsWith('data:')) continue;

                let msg;
                try {
                    msg = JSON.parse(line.slice(5).trim());
                } catch {
                    continue; // bagian stream belum lengkap / bukan JSON
                }

                if (msg.msg === 'process_completed') {
                    if (msg.success === false) {
                        // Detail error bisa ada di output.error, message, atau title
                        const detail = msg.output?.error || msg.message || msg.title || 'Prediksi gagal di server';
                        throw new Error(String(detail));
                    }
                    return msg.output?.data;
                }
                if (msg.msg === 'unexpected_error' || msg.msg === 'generate_error') {
                    throw new Error(msg.message || msg.error || 'Terjadi error pada server AI');
                }
                if (msg.msg === 'queue_full') {
                    throw new Error('Server sedang penuh (queue full), coba lagi sebentar');
                }
            }
        }
        throw new Error('Koneksi ke server terputus sebelum hasil diterima');
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Ubah File objects menjadi array FileData untuk payload REST
 */
async function toRestFileArray(files) {
    if (!files || !files.length) return null;
    const out = [];
    for (const f of files) {
        const path = await restUploadFile(f.file);
        out.push(toFileData(path, f.file.name));
    }
    return out;
}

function generateSessionHash() {
    return Math.random().toString(36).substring(2, 12) + Date.now().toString(36);
}


// ============================================================
// Identify Morphs — Main Flow (Single Snake)
// ============================================================

async function identifyMorphs() {
    if (!currentImageData && !previewImage.src) {
        showToast('⚠️', 'Upload gambar terlebih dahulu');
        return;
    }

    showState('loading');
    identifyBtn.disabled = true;

    try {
        let imageFile = currentImageData;

        // Jika tidak ada file data, coba ambil dari preview src
        if (!imageFile && previewImage.src) {
            try {
                const response = await fetch(previewImage.src);
                const blob = await response.blob();
                imageFile = new File([blob], 'image.png', { type: blob.type || 'image/png' });
            } catch {
                throw new Error('Tidak bisa memproses gambar');
            }
        }

        let data;

        // Strategi 1: @gradio/client (paling reliable)
        if (gradioClient) {
            try {
                console.log('🔄 Calling /predict_single via @gradio/client...');
                data = await predictViaClient('/predict_single', buildSinglePayload(imageFile));
            } catch (e) {
                console.warn('⚠️ Gradio client predict gagal, fallback ke REST queue:', e);
                data = await identifyViaRest(imageFile);
            }
        } else {
            // Strategi 2: REST API langsung (queue protocol)
            data = await identifyViaRest(imageFile);
        }

        const parsed = parsePredictResponse(data);

        // Jika tidak ada morph di atas threshold → tampilkan state kosong + catatan dari API
        if (!parsed.probs || Object.keys(parsed.probs).length === 0) {
            showState('empty');
            setEmptyNote(parsed.markdown);
            showToast('ℹ️', 'Tidak ada morph yang terdeteksi pada gambar ini');
            return;
        }

        clearEmptyNote();
        displayResults(parsed.probs);
        renderResultsMarkdown(parsed.markdown);
        showState('results');
        showToast('✅', 'Identifikasi berhasil!');

    } catch (error) {
        console.error('Identification error:', error);
        const msg = formatApiError(error);
        showState('empty');
        setEmptyNote(null, `Gagal mengidentifikasi: ${msg}`);
        showToast('⚠️', `Gagal mengidentifikasi: ${msg}`);
    } finally {
        identifyBtn.disabled = false;
    }
}

/**
 * Format pesan error API — tambah hint HF Token untuk error kuota ZeroGPU
 */
function formatApiError(error) {
    const msg = error.message || 'API tidak tersedia';
    if (/zerogpu|quota/i.test(msg)) {
        return `${msg} (tambahkan HF Token di Pengaturan ⚙️ untuk kuota lebih besar)`;
    }
    return msg;
}

async function identifyViaRest(imageFile) {
    console.log('🔄 Calling /predict_single via REST queue...');
    const filePath = await restUploadFile(imageFile);
    const dataArr = buildSinglePayload(null);
    dataArr[0] = toFileData(filePath, imageFile.name || 'image.png');
    // Upload foto tambahan (jika ada)
    dataArr[1] = await toRestFileArray(extraFiles);
    dataArr[8] = await toRestFileArray(bellyFiles);
    dataArr[9] = await toRestFileArray(headFiles);
    return restQueueCall(FN_INDEX_PREDICT_SINGLE, dataArr);
}


/**
 * Parse response /predict_single → { probs: {morph: conf}, markdown: string }
 * data[0] bisa berupa:
 *  - Format gr.Label: { label, confidences: [{label, confidence}] }
 *  - Plain dict: { morph: confidence }
 */
function parsePredictResponse(data) {
    if (!data || data.length === 0) throw new Error('No data returned from API');

    const raw = data[0];
    const markdown = typeof data[1] === 'string' ? data[1] : '';
    const probs = {};

    if (raw && Array.isArray(raw.confidences)) {
        raw.confidences.forEach(item => {
            probs[item.label] = item.confidence;
        });
    } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        // Format 2: { morph: confidence } langsung
        for (const [k, v] of Object.entries(raw)) {
            if (typeof v === 'number') probs[k] = v;
        }
    }

    return { probs, markdown };
}


// ============================================================
// Results Markdown Rendering (marked.js dari CDN)
// ============================================================

let markedModule; // undefined = belum dicoba, false = gagal, object = siap

async function getMarked() {
    if (markedModule !== undefined) return markedModule;
    try {
        const mod = await import('https://cdn.jsdelivr.net/npm/marked@12.0.2/+esm');
        markedModule = mod.marked || mod.default;
    } catch (e) {
        console.warn('marked.js gagal dimuat, markdown dirender sebagai teks biasa:', e);
        markedModule = false;
    }
    return markedModule;
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

async function renderMarkdownInto(el, md) {
    if (!el) return;
    if (!md) {
        el.innerHTML = '';
        return;
    }
    const marked = await getMarked();
    if (marked && typeof marked.parse === 'function') {
        el.innerHTML = marked.parse(md);
    } else {
        el.innerHTML = `<pre class="md-fallback">${escapeHtml(md)}</pre>`;
    }
}

/** Tampilkan breakdown markdown di panel hasil (accordion "Detail Analisis") */
async function renderResultsMarkdown(md) {
    const detailsWrap = document.getElementById('results-details');
    const mdEl = document.getElementById('results-details-body');
    if (!detailsWrap || !mdEl) return;

    if (!md || !md.trim()) {
        detailsWrap.style.display = 'none';
        return;
    }

    await renderMarkdownInto(mdEl, md);
    detailsWrap.style.display = 'block';

    // Selalu mulai dalam keadaan terbuka saat hasil baru muncul
    const body = document.getElementById('results-details-body');
    const toggle = document.getElementById('details-toggle');
    if (body) body.classList.remove('collapsed');
    if (toggle) {
        toggle.setAttribute('aria-expanded', 'true');
        const chevron = toggle.querySelector('.toggle-chevron');
        if (chevron) chevron.style.transform = '';
    }
}

/** Catatan tambahan di empty state (mis. "tidak ada morph ≥50%") */
async function setEmptyNote(md, plainText) {
    const noteEl = document.getElementById('results-empty-note');
    if (!noteEl) return;
    if (plainText) {
        noteEl.innerHTML = `<p class="empty-note-text">${escapeHtml(plainText)}</p>`;
        noteEl.style.display = 'block';
        return;
    }
    if (md && md.trim()) {
        const marked = await getMarked();
        // Hanya ambil paragraf pertama/catatatan singkat (buang tabel panjang)
        const firstBlock = md.split('\n\n')[0];
        noteEl.innerHTML = marked
            ? marked.parse(firstBlock)
            : `<p class="empty-note-text">${escapeHtml(firstBlock)}</p>`;
        noteEl.style.display = 'block';
    } else {
        noteEl.style.display = 'none';
    }
}

function clearEmptyNote() {
    const noteEl = document.getElementById('results-empty-note');
    if (noteEl) {
        noteEl.innerHTML = '';
        noteEl.style.display = 'none';
    }
}


// ============================================================
// Parent (Sire & Dam) Chip Selectors
// ============================================================

const SELECTOR_DEFS = [
    // [mountId, stateObj, key, label]
    ['sel-s-v', parentsSingle, 'sireVisual', 'Sire (Jantan) — Morph Visual'],
    ['sel-s-h', parentsSingle, 'sireHets', 'Sire — Het Recessive'],
    ['sel-d-v', parentsSingle, 'damVisual', 'Dam (Betina) — Morph Visual'],
    ['sel-d-h', parentsSingle, 'damHets', 'Dam — Het Recessive'],
    ['sel-s-s', parentsSingle, 'sireSupers', 'Sire — Gen Super (Homozygous)'],
    ['sel-d-s', parentsSingle, 'damSupers', 'Dam — Gen Super (Homozygous)'],
    ['sel-c-sv', parentsClutch, 'sireVisual', 'Sire (Jantan) — Morph Visual'],
    ['sel-c-sh', parentsClutch, 'sireHets', 'Sire — Het Recessive'],
    ['sel-c-dv', parentsClutch, 'damVisual', 'Dam (Betina) — Morph Visual'],
    ['sel-c-dh', parentsClutch, 'damHets', 'Dam — Het Recessive'],
    ['sel-c-ss', parentsClutch, 'sireSupers', 'Sire — Gen Super (Homozygous)'],
    ['sel-c-ds', parentsClutch, 'damSupers', 'Dam — Gen Super (Homozygous)']
];

function kindForStateKey(key) {
    if (key.endsWith('Visual')) return 'visual';
    if (key.endsWith('Hets')) return 'het';
    return 'super';
}

function initParentSelectors() {
    renderAllParentSelectors();
}

function renderAllParentSelectors() {
    for (const [mountId, stateObj, key, label] of SELECTOR_DEFS) {
        const mount = document.getElementById(mountId);
        if (!mount) continue;
        buildChipSelector(mount, { stateObj, key, label, kind: kindForStateKey(key) });
    }
}

function buildChipSelector(mount, { stateObj, key, label, kind }) {
    mount.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'chip-select';

    // Header: label + jumlah terpilih + reset
    const head = document.createElement('div');
    head.className = 'chip-select-head';

    const labelEl = document.createElement('span');
    labelEl.className = 'chip-select-label';
    labelEl.textContent = label;

    const countEl = document.createElement('span');
    countEl.className = 'chip-count';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'chip-reset';
    resetBtn.textContent = 'Reset';
    resetBtn.addEventListener('click', () => {
        stateObj[key] = [];
        updateSelectorUI();
    });

    head.append(labelEl, countEl, resetBtn);

    // Search filter
    const search = document.createElement('input');
    search.type = 'text';
    search.className = 'chip-search';
    search.placeholder = 'Cari morph...';

    // Container chip (scrollable)
    const chipsWrap = document.createElement('div');
    chipsWrap.className = 'chips-scroll';

    wrap.append(head, search, chipsWrap);
    mount.appendChild(wrap);

    const choices = currentChoices[kind] || [];
    const chipButtons = [];

    for (const [display, value] of choices) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'morph-chip';
        chip.textContent = display;
        chip.dataset.value = value;
        chip.addEventListener('click', () => {
            const arr = stateObj[key];
            const idx = arr.indexOf(value);
            if (idx >= 0) arr.splice(idx, 1);
            else arr.push(value);
            updateSelectorUI();
        });
        chipsWrap.appendChild(chip);
        chipButtons.push({ el: chip, value, display: display.toLowerCase() });
    }

    search.addEventListener('input', () => {
        const q = search.value.trim().toLowerCase();
        for (const cb of chipButtons) {
            cb.el.style.display = (!q || cb.display.includes(q)) ? '' : 'none';
        }
    });

    function updateSelectorUI() {
        const selected = stateObj[key];
        countEl.textContent = selected.length ? `${selected.length} dipilih` : '';
        resetBtn.style.visibility = selected.length ? 'visible' : 'hidden';
        for (const cb of chipButtons) {
            cb.el.classList.toggle('selected', selected.includes(cb.value));
        }
    }

    updateSelectorUI();
}


// ============================================================
// Extra Angles Upload (dorsal ekstra / belly / head)
// ============================================================

const EXTRA_ANGLE_DEFS = [
    { key: 'extra', inputId: 'input-extra-files', addBtnId: 'add-extra-btn', stripId: 'strip-extra', getArr: () => extraFiles, max: 10 },
    { key: 'belly', inputId: 'input-belly-files', addBtnId: 'add-belly-btn', stripId: 'strip-belly', getArr: () => bellyFiles, max: 10 },
    { key: 'head', inputId: 'input-head-files', addBtnId: 'add-head-btn', stripId: 'strip-head', getArr: () => headFiles, max: 10 }
];

function initExtraAngles() {
    for (const def of EXTRA_ANGLE_DEFS) {
        const input = document.getElementById(def.inputId);
        const addBtn = document.getElementById(def.addBtnId);
        if (!input || !addBtn) continue;

        addBtn.addEventListener('click', () => input.click());

        input.addEventListener('change', () => {
            addFilesToGroup(def, Array.from(input.files || []));
            input.value = '';
        });
    }
}

function addFilesToGroup(def, files) {
    const arr = def.getArr();
    for (const file of files) {
        if (!file.type.startsWith('image/')) {
            showToast('⚠️', `"${file.name}" bukan file gambar`);
            continue;
        }
        if (arr.length >= def.max) {
            showToast('⚠️', `Maksimal ${def.max} foto per kategori`);
            break;
        }
        arr.push({ file, url: URL.createObjectURL(file) });
    }
    renderThumbStrip(def);
}

function renderThumbStrip(def) {
    const strip = document.getElementById(def.stripId);
    if (!strip) return;
    const arr = def.getArr();
    strip.innerHTML = '';

    for (let i = 0; i < arr.length; i++) {
        const item = document.createElement('div');
        item.className = 'thumb-item';

        const img = document.createElement('img');
        img.src = arr[i].url;
        img.alt = arr[i].file.name;
        img.loading = 'lazy';

        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'thumb-remove';
        rm.title = 'Hapus foto';
        rm.innerHTML = '&times;';
        rm.addEventListener('click', () => {
            URL.revokeObjectURL(arr[i].url);
            arr.splice(i, 1);
            renderThumbStrip(def);
        });

        item.append(img, rm);
        strip.appendChild(item);
    }

    const counter = document.getElementById(`count-${def.key}`);
    if (counter) {
        counter.textContent = arr.length ? `${arr.length} foto` : '';
    }
}


// ============================================================
// Clutch Screening Section (2–10 Hatchlings)
// ============================================================

const CLUTCH_MIN = 2;
const CLUTCH_MAX = 10;

function initClutchSection() {
    const zone = document.getElementById('clutch-zone');
    const input = document.getElementById('clutch-files-input');
    const addBtn = document.getElementById('clutch-add-btn');
    const screenBtn = document.getElementById('clutch-screen-btn');

    if (zone && input) {
        zone.addEventListener('click', () => input.click());
        zone.addEventListener('dragover', (e) => {
            e.preventDefault();
            zone.classList.add('drag-over');
        });
        zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.classList.remove('drag-over');
            addClutchFiles(Array.from(e.dataTransfer.files || []));
        });
    }

    if (addBtn && input) {
        addBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            input.click();
        });
    }

    if (input) {
        input.addEventListener('change', () => {
            addClutchFiles(Array.from(input.files || []));
            input.value = '';
        });
    }

    if (screenBtn) {
        screenBtn.addEventListener('click', screenClutch);
    }

    renderClutchThumbs();
}

function addClutchFiles(files) {
    let added = 0;
    for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        if (clutchFiles.length >= CLUTCH_MAX) {
            showToast('⚠️', `Maksimal ${CLUTCH_MAX} hatchling per clutch`);
            break;
        }
        clutchFiles.push({ file, url: URL.createObjectURL(file) });
        added++;
    }
    if (added) renderClutchThumbs();
}

function renderClutchThumbs() {
    const grid = document.getElementById('clutch-thumbs');
    const countEl = document.getElementById('clutch-count');
    const screenBtn = document.getElementById('clutch-screen-btn');

    if (countEl) {
        countEl.textContent = clutchFiles.length
            ? `${clutchFiles.length}/${CLUTCH_MAX} foto${clutchFiles.length < CLUTCH_MIN ? ` (minimal ${CLUTCH_MIN})` : ''}`
            : `0/${CLUTCH_MAX} foto (minimal ${CLUTCH_MIN})`;
        countEl.classList.toggle('is-valid', clutchFiles.length >= CLUTCH_MIN);
    }

    if (screenBtn) {
        screenBtn.disabled = clutchFiles.length < CLUTCH_MIN;
    }

    if (!grid) return;
    grid.innerHTML = '';

    clutchFiles.forEach((item, i) => {
        const cell = document.createElement('div');
        cell.className = 'clutch-thumb';

        const badge = document.createElement('span');
        badge.className = 'clutch-thumb-badge';
        badge.textContent = `#${i + 1}`;

        const img = document.createElement('img');
        img.src = item.url;
        img.alt = item.file.name;
        img.loading = 'lazy';

        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'thumb-remove';
        rm.title = 'Hapus hatchling';
        rm.innerHTML = '&times;';
        rm.addEventListener('click', () => {
            URL.revokeObjectURL(item.url);
            clutchFiles.splice(i, 1);
            renderClutchThumbs();
        });

        cell.append(badge, img, rm);
        grid.appendChild(cell);
    });
}


async function screenClutch() {
    if (clutchFiles.length < CLUTCH_MIN) {
        showToast('⚠️', `Upload minimal ${CLUTCH_MIN} foto hatchling`);
        return;
    }

    showClutchState('loading');
    const screenBtn = document.getElementById('clutch-screen-btn');
    if (screenBtn) screenBtn.disabled = true;

    try {
        let data;

        if (gradioClient) {
            try {
                console.log('🔄 Calling /predict_clutch via @gradio/client...');
                data = await predictViaClient('/predict_clutch', buildClutchPayload());
            } catch (e) {
                console.warn('⚠️ Gradio client predict gagal, fallback ke REST queue:', e);
                data = await screenClutchViaRest();
            }
        } else {
            data = await screenClutchViaRest();
        }

        renderClutchResults(data);
        showClutchState('results');
        showToast('✅', 'Clutch screening selesai!');

    } catch (error) {
        console.error('Clutch error:', error);
        const msg = formatApiError(error);
        showClutchState('empty');
        setClutchEmptyNote(`Gagal screening: ${msg}`);
        showToast('⚠️', `Gagal screening clutch: ${msg}`);
    } finally {
        if (screenBtn) screenBtn.disabled = clutchFiles.length < CLUTCH_MIN;
    }
}

async function screenClutchViaRest() {
    console.log('🔄 Calling /predict_clutch via REST queue...');
    const fileDataArr = await toRestFileArray(clutchFiles);
    const dataArr = buildClutchPayload();
    dataArr[0] = fileDataArr;
    return restQueueCall(FN_INDEX_PREDICT_CLUTCH, dataArr);
}


function showClutchState(state) {
    const emptyEl = document.getElementById('clutch-results-empty');
    const loadingEl = document.getElementById('clutch-results-loading');
    const displayEl = document.getElementById('clutch-results-display');

    if (emptyEl) emptyEl.style.display = state === 'empty' ? 'flex' : 'none';
    if (loadingEl) loadingEl.style.display = state === 'loading' ? 'flex' : 'none';
    if (displayEl) displayEl.style.display = state === 'results' ? 'block' : 'none';
}

function setClutchEmptyNote(text) {
    const noteEl = document.getElementById('clutch-empty-note');
    if (!noteEl) return;
    noteEl.textContent = text || '';
    noteEl.style.display = text ? 'block' : 'none';
}


/**
 * Render hasil clutch: [markdown verdict, gallery, dataframe babies, dataframe genes]
 */
async function renderClutchResults(data) {
    if (!data || data.length < 4) throw new Error('Format response clutch tidak dikenali');

    setClutchEmptyNote(null);

    // 1. Verdict markdown
    const verdictEl = document.getElementById('clutch-verdict-md');
    await renderMarkdownInto(verdictEl, typeof data[0] === 'string' ? data[0] : '');

    // 2. Gallery hatchlings
    renderClutchGallery(data[1]);

    // 3 & 4. Tabel per-hatchling dan per-gene
    renderDataTable(document.getElementById('clutch-babies-table'), data[2]);
    renderDataTable(document.getElementById('clutch-genes-table'), data[3]);
}

function renderClutchGallery(gallery) {
    const grid = document.getElementById('clutch-gallery');
    if (!grid) return;
    grid.innerHTML = '';

    if (!Array.isArray(gallery) || gallery.length === 0) return;

    for (const item of gallery) {
        const imageUrl = item?.image?.url || item?.image?.path || '';
        const caption = typeof item?.caption === 'string' ? item.caption : '';

        // Format caption dari Space: "#1 (TOP LAB PICK) | nama | morphs | Score 10.08"
        const parts = caption.split('|').map(s => s.trim());
        const rankMatch = (parts[0] || '').match(/#(\d+)/);
        const rank = rankMatch ? rankMatch[1] : '?';
        const isTopPick = /TOP LAB PICK/i.test(parts[0] || '');
        const babyName = parts[1] || '';
        const morphsTxt = parts[2] || '';
        const scoreTxt = parts[3] || '';

        const card = document.createElement('div');
        card.className = 'gallery-card' + (isTopPick ? ' top-pick' : '');

        const rankBadge = document.createElement('div');
        rankBadge.className = 'gallery-rank';
        rankBadge.textContent = `#${rank}`;
        if (isTopPick) rankBadge.classList.add('is-top');

        const img = document.createElement('img');
        img.src = imageUrl;
        img.alt = babyName || 'Hatchling';
        img.loading = 'lazy';

        const info = document.createElement('div');
        info.className = 'gallery-info';

        if (babyName) {
            const nameEl = document.createElement('span');
            nameEl.className = 'gallery-name';
            nameEl.textContent = babyName;
            info.appendChild(nameEl);
        }
        if (morphsTxt && morphsTxt !== '—') {
            const morphsEl = document.createElement('span');
            morphsEl.className = 'gallery-morphs';
            morphsEl.textContent = morphsTxt;
            info.appendChild(morphsEl);
        }
        if (scoreTxt) {
            const scoreEl = document.createElement('span');
            scoreEl.className = 'gallery-score';
            scoreEl.textContent = scoreTxt.replace(/^Score\s*/i, '');
            info.appendChild(scoreEl);
        }

        card.append(rankBadge, img, info);
        grid.appendChild(card);
    }
}

/**
 * Render Gradio Dataframe ({headers: [...], data: [[...]]}) ke <table>
 */
function renderDataTable(tableEl, df) {
    if (!tableEl) return;
    tableEl.innerHTML = '';

    const headers = Array.isArray(df?.headers) ? df.headers : [];
    const rows = Array.isArray(df?.data) ? df.data : [];

    if (!headers.length || !rows.length) {
        const wrap = tableEl.closest('.table-block');
        if (wrap) wrap.style.display = 'none';
        return;
    }

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    for (const h of headers) {
        const th = document.createElement('th');
        th.textContent = String(h);
        headRow.appendChild(th);
    }
    thead.appendChild(headRow);

    const tbody = document.createElement('tbody');
    for (const row of rows) {
        const tr = document.createElement('tr');
        for (let c = 0; c < headers.length; c++) {
            const td = document.createElement('td');
            const val = row[c];
            td.textContent = val === null || val === undefined ? '—' : String(val);
            tr.appendChild(td);
        }
        tbody.appendChild(tr);
    }

    tableEl.append(thead, tbody);

    const wrap = tableEl.closest('.table-block');
    if (wrap) wrap.style.display = '';
}


// ============================================================
// Particle System
// ============================================================

function initParticles() {
    const canvas = document.getElementById('particles-canvas');
    const ctx = canvas.getContext('2d');
    let particles = [];
    const PARTICLE_COUNT = 40;

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }

    function createParticle() {
        return {
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 1.5 + 0.5,
            speedX: (Math.random() - 0.5) * 0.3,
            speedY: (Math.random() - 0.5) * 0.3,
            opacity: Math.random() * 0.3 + 0.1,
            hue: Math.random() > 0.5 ? 43 : 160
        };
    }

    function init() {
        resize();
        particles = Array.from({ length: PARTICLE_COUNT }, createParticle);
    }

    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => {
            p.x += p.speedX;
            p.y += p.speedY;
            if (p.x < 0 || p.x > canvas.width) p.speedX *= -1;
            if (p.y < 0 || p.y > canvas.height) p.speedY *= -1;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${p.hue}, 60%, 60%, ${p.opacity})`;
            ctx.fill();
        });
        requestAnimationFrame(animate);
    }

    init();
    animate();
    window.addEventListener('resize', resize);
}


// ============================================================
// Examples
// ============================================================

function initExamples() {
    examplesGrid.innerHTML = '';
    EXAMPLES.forEach((example, i) => {
        const card = document.createElement('div');
        card.className = 'example-card';
        card.style.animationDelay = `${i * 0.1}s`;
        card.innerHTML = `
            <img src="${example.url}" alt="${example.label}" loading="lazy" onerror="this.style.display='none'">
            <div class="example-overlay">
                <span class="example-label">${example.label}</span>
            </div>
        `;
        card.addEventListener('click', () => loadExample(example));
        examplesGrid.appendChild(card);
    });

    if (examplesToggle && examplesSection) {
        examplesToggle.addEventListener('click', () => {
            const isCollapsed = examplesSection.classList.toggle('is-collapsed');
            if (toggleText) {
                toggleText.textContent = isCollapsed ? 'Tampilkan' : 'Sembunyikan';
            }
            examplesToggle.setAttribute('aria-expanded', (!isCollapsed).toString());
        });

        // Sembunyikan secara otomatis di tampilan mobile (<= 900px) agar area upload dan hasil langsung terlihat
        if (window.innerWidth <= 900) {
            examplesSection.classList.add('is-collapsed');
            if (toggleText) toggleText.textContent = 'Tampilkan';
            examplesToggle.setAttribute('aria-expanded', 'false');
        }
    }
}


// ============================================================
// Morph Grid / Catalog
// ============================================================

function initMorphGrid() {
    refreshMorphCatalog();
}

function refreshMorphCatalog() {
    if (!morphGrid) return;
    morphGrid.innerHTML = '';
    [...MORPH_LABELS].sort().forEach((morph, i) => {
        const tag = document.createElement('span');
        tag.className = 'morph-tag';
        tag.textContent = displayLabel(morph);
        tag.style.animationDelay = `${i * 0.02}s`;
        morphGrid.appendChild(tag);
    });

    // Update judul section "N Morph yang Dapat Dikenali"
    const countEl = document.getElementById('morph-count-num');
    if (countEl) countEl.textContent = `${MORPH_LABELS.length} Morph`;
}


// ============================================================
// Event Listeners
// ============================================================

function initEventListeners() {
    // Mode Sub-Tabs (File vs Tempel)
    if (tabModeUpload && tabModePaste) {
        tabModeUpload.addEventListener('click', () => {
            tabModeUpload.classList.add('active');
            tabModePaste.classList.remove('active');
            modeUploadContent.style.display = 'block';
            modePasteContent.style.display = 'none';
        });

        tabModePaste.addEventListener('click', () => {
            tabModePaste.classList.add('active');
            tabModeUpload.classList.remove('active');
            modeUploadContent.style.display = 'none';
            modePasteContent.style.display = 'block';
        });
    }

    browseTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        fileInput.click();
    });

    if (pasteTrigger) {
        pasteTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            handleClipboardPaste();
        });
    }

    // Direct paste handler di box khusus tempel (Mobile long-press / keyboard)
    if (pasteBox) {
        pasteBox.addEventListener('paste', (e) => {
            const items = e.clipboardData?.items;
            if (items) {
                for (const item of items) {
                    if (item.type.startsWith('image/')) {
                        e.preventDefault();
                        const file = item.getAsFile();
                        if (file) {
                            handleFileUpload(file);
                            showToast('📋', 'Gambar berhasil ditempel!');
                        }
                        break;
                    }
                }
            }
        });
    }

    uploadZone.addEventListener('click', () => {
        if (!uploadZone.classList.contains('has-image')) {
            fileInput.click();
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
            handleFileUpload(e.target.files[0]);
        }
    });

    // Drag & Drop
    uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadZone.classList.add('drag-over');
    });

    uploadZone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        uploadZone.classList.remove('drag-over');
    });

    uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadZone.classList.remove('drag-over');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    });

    removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        clearImage();
    });

    identifyBtn.addEventListener('click', identifyMorphs);

    // Toggle detail markdown di panel hasil
    const detailsToggle = document.getElementById('details-toggle');
    if (detailsToggle) {
        detailsToggle.addEventListener('click', () => {
            const body = document.getElementById('results-details-body');
            const isCollapsed = body.classList.toggle('collapsed');
            detailsToggle.setAttribute('aria-expanded', (!isCollapsed).toString());
            const chevron = detailsToggle.querySelector('.toggle-chevron');
            if (chevron) chevron.style.transform = isCollapsed ? 'rotate(-90deg)' : '';
        });
    }

    // Toggle accordion "Foto Tambahan", "Orang Tua", & sub-accordion Super
    for (const accId of ['extra-angles-acc', 'parents-acc', 'supers-acc', 'supers-clutch-acc']) {
        const header = document.querySelector(`#${accId} .acc-header`);
        if (!header) continue;
        header.addEventListener('click', () => {
            const acc = document.getElementById(accId);
            const isCollapsed = acc.classList.toggle('is-collapsed');
            header.setAttribute('aria-expanded', (!isCollapsed).toString());
        });
    }

    // Paste gambar dari clipboard (Keyboard / Event shortcut global)
    document.addEventListener('paste', (e) => {
        const items = e.clipboardData?.items;
        if (items) {
            for (const item of items) {
                if (item.type.startsWith('image/')) {
                    const file = item.getAsFile();
                    if (file) handleFileUpload(file);
                    break;
                }
            }
        }
    });
}


/**
 * Handle Paste dari Clipboard (Mobile & Desktop)
 */
async function handleClipboardPaste() {
    try {
        if (navigator.clipboard && navigator.clipboard.read) {
            const clipboardItems = await navigator.clipboard.read();
            let foundImage = false;

            for (const item of clipboardItems) {
                const imageType = item.types.find(type => type.startsWith('image/'));
                if (imageType) {
                    const blob = await item.getType(imageType);
                    const file = new File([blob], 'pasted-image.png', { type: imageType });
                    handleFileUpload(file);
                    showToast('📋', 'Gambar berhasil ditempel dari clipboard!');
                    foundImage = true;
                    break;
                }
            }

            if (!foundImage) {
                showToast('⚠️', 'Tidak ada gambar di clipboard Anda. Salin gambar terlebih dahulu.');
            }
        } else {
            showToast('ℹ️', 'Fitur tempel otomatis membutuhkan izin Clipboard pada browser ini.');
        }
    } catch (err) {
        console.warn('Clipboard read error:', err);
        if (err.name === 'NotAllowedError') {
            showToast('⚠️', 'Izin akses clipboard ditolak oleh browser.');
        } else {
            showToast('ℹ️', 'Salin gambar ke clipboard dulu, lalu klik Tempel Gambar.');
        }
    }
}


// ============================================================
// Scroll Observer
// ============================================================

function initScrollObserver() {
    window.addEventListener('scroll', () => {
        if (window.scrollY > 20) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });
}


// ============================================================
// File Upload Handler (gambar utama)
// ============================================================

function handleFileUpload(file) {
    if (!file.type.startsWith('image/')) {
        showToast('⚠️', 'Mohon upload file gambar (JPG, PNG, WEBP)');
        return;
    }

    if (file.size > 20 * 1024 * 1024) {
        showToast('⚠️', 'Ukuran file terlalu besar (maks 20MB)');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        showPreview(e.target.result);
        currentImageData = file;
    };
    reader.readAsDataURL(file);
}


// ============================================================
// Load Example
// ============================================================

async function loadExample(example) {
    try {
        showPreview(example.url);

        // Fetch gambar sebagai blob untuk di-submit ke API
        const response = await fetch(example.url);
        if (response.ok) {
            const blob = await response.blob();
            currentImageData = new File([blob], 'example.png', { type: blob.type });
        } else {
            currentImageData = null;
        }

        showToast('🐍', `Contoh dimuat: ${example.label}`);
    } catch (error) {
        console.warn('Could not fetch example image as blob:', error);
        currentImageData = null;
        showToast('ℹ️', 'Contoh dimuat - klik Identifikasi untuk mencoba');
    }
}


// ============================================================
// Preview Management
// ============================================================

function showPreview(src) {
    if (tabModeUpload) {
        tabModeUpload.classList.add('active');
        if (tabModePaste) tabModePaste.classList.remove('active');
        if (modeUploadContent) modeUploadContent.style.display = 'block';
        if (modePasteContent) modePasteContent.style.display = 'none';
    }
    previewImage.src = src;
    uploadContent.style.display = 'none';
    previewContainer.style.display = 'block';
    uploadZone.classList.add('has-image');
    identifyBtn.disabled = false;
    showState('empty');
    clearEmptyNote();
}

function clearImage() {
    previewImage.src = '';
    uploadContent.style.display = 'flex';
    previewContainer.style.display = 'none';
    uploadZone.classList.remove('has-image');
    identifyBtn.disabled = true;
    currentImageData = null;
    fileInput.value = '';
    showState('empty');
    clearEmptyNote();
}


// ============================================================
// State Management
// ============================================================

function showState(state) {
    resultsEmpty.style.display = state === 'empty' ? 'flex' : 'none';
    resultsLoading.style.display = state === 'loading' ? 'flex' : 'none';
    resultsDisplay.style.display = state === 'results' ? 'block' : 'none';

    // Reset detail markdown saat pindah state
    if (state !== 'results') {
        const detailsWrap = document.getElementById('results-details');
        if (detailsWrap) detailsWrap.style.display = 'none';
    }
}


// ============================================================
// Display Results
// ============================================================

function displayResults(predictions) {
    // Guard: jika predictions kosong, tampilkan state kosong
    if (!predictions || Object.keys(predictions).length === 0) {
        showState('empty');
        return;
    }

    const sorted = Object.entries(predictions)
        .sort(([, a], [, b]) => b - a);

    // Summary banner
    resultsSummary.innerHTML = `
        <div class="summary-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <span class="summary-text">
            Terdeteksi <strong>${sorted.length} morph</strong> pada ball python ini
        </span>
    `;

    // Result cards
    resultsList.innerHTML = '';
    sorted.forEach(([morph, confidence], index) => {
        const percent = (confidence * 100).toFixed(1);
        const level = percent >= 70 ? 'high' : percent >= 40 ? 'medium' : 'low';

        const card = document.createElement('div');
        card.className = `result-card confidence-${level}`;
        card.style.animationDelay = `${index * 0.08}s`;

        card.innerHTML = `
            <div class="result-card-top">
                <div>
                    <span class="morph-rank">#${index + 1}</span>
                    <span class="morph-name">${displayLabel(morph)}</span>
                </div>
                <span class="morph-confidence">${percent}%</span>
            </div>
            <div class="progress-track">
                <div class="progress-fill" style="width: 0%"></div>
            </div>
        `;

        resultsList.appendChild(card);

        // Animate progress bar
        requestAnimationFrame(() => {
            setTimeout(() => {
                card.querySelector('.progress-fill').style.width = `${percent}%`;
            }, 100 + index * 80);
        });
    });
}


// ============================================================
// Toast Notifications
// ============================================================

function showToast(icon, message) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <span>${message}</span>
    `;

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('toast-out');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}


// ============================================================
// Smooth Scroll Navigation
// ============================================================

document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
        const href = link.getAttribute('href');
        if (href.startsWith('#')) {
            e.preventDefault();
            const target = document.querySelector(href);
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        }
    });
});


// ============================================================
// Settings Modal
// ============================================================

function initSettingsModal() {
    const settingsBtn = document.getElementById('settings-btn');
    const modal = document.getElementById('settings-modal');
    const modalClose = document.getElementById('modal-close');
    const tokenInput = document.getElementById('hf-token');
    const spaceInput = document.getElementById('hf-space');
    const toggleToken = document.getElementById('toggle-token');
    const btnSave = document.getElementById('btn-save-settings');
    const btnClear = document.getElementById('btn-clear-token');

    if (!settingsBtn || !modal) return;

    // Load saved values
    const savedToken = getHfToken();
    const savedSpace = localStorage.getItem('bp_hf_space');
    if (savedToken) tokenInput.value = savedToken;
    if (savedSpace) spaceInput.value = savedSpace;

    // Open modal
    settingsBtn.addEventListener('click', () => {
        modal.style.display = 'flex';
        // Refresh values
        tokenInput.value = getHfToken() || '';
        spaceInput.value = getHfSpace();
    });

    // Close modal
    modalClose.addEventListener('click', () => {
        modal.style.display = 'none';
    });

    // Close on overlay click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.style.display === 'flex') {
            modal.style.display = 'none';
        }
    });

    // Toggle token visibility
    toggleToken.addEventListener('click', () => {
        const eyeOpen = toggleToken.querySelector('.eye-open');
        const eyeClosed = toggleToken.querySelector('.eye-closed');

        if (tokenInput.type === 'password') {
            tokenInput.type = 'text';
            eyeOpen.style.display = 'none';
            eyeClosed.style.display = 'block';
        } else {
            tokenInput.type = 'password';
            eyeOpen.style.display = 'block';
            eyeClosed.style.display = 'none';
        }
    });

    // Save settings & reconnect
    btnSave.addEventListener('click', async () => {
        const token = tokenInput.value.trim();
        const space = spaceInput.value.trim();

        // Validasi token format (opsional)
        if (token && !token.startsWith('hf_')) {
            showToast('⚠️', 'Token harus dimulai dengan "hf_"');
            return;
        }

        // Validasi space format
        if (!space || !space.includes('/')) {
            showToast('⚠️', 'Format Space: username/space-name');
            return;
        }

        // Simpan ke localStorage
        if (token) {
            localStorage.setItem('bp_hf_token', token);
        } else {
            localStorage.removeItem('bp_hf_token');
        }

        if (space !== DEFAULT_HF_SPACE) {
            localStorage.setItem('bp_hf_space', space);
        } else {
            localStorage.removeItem('bp_hf_space');
        }

        // Tutup modal
        modal.style.display = 'none';

        // Reset client & reconnect
        gradioClient = null;
        showToast('🔄', 'Menyambungkan ulang...');
        await connectToHuggingFace();
    });

    // Clear token
    btnClear.addEventListener('click', () => {
        tokenInput.value = '';
        localStorage.removeItem('bp_hf_token');
        showToast('🗑️', 'Token dihapus');
    });
}