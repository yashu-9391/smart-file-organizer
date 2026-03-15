/* ============================================================
   FileVault — Smart File Organizer  |  app.js
   ============================================================ */

const dropZone    = document.getElementById('dropZone');
const fileInput   = document.getElementById('fileInput');
const browseBtn   = document.getElementById('browseBtn');
const uploadQueue = document.getElementById('uploadQueue');
const queueList   = document.getElementById('queueList');
const searchInput = document.getElementById('searchInput');
const clearSearch = document.getElementById('clearSearch');
const statsBar    = document.getElementById('statsBar');
const emptyState  = document.getElementById('emptyState');
const catGrid     = document.getElementById('categoriesGrid');
const modalOverlay= document.getElementById('modalOverlay');
const modalBody   = document.getElementById('modalBody');
const modalTitle  = document.getElementById('modalTitle');
const modalClose  = document.getElementById('modalClose');

const CAT_CLASSES = {
  Images: 'cat-images', Documents: 'cat-documents',
  Videos: 'cat-videos', Audio: 'cat-audio',
  Archives: 'cat-archives', Others: 'cat-others',
};

/* ===== DRAG & DROP ===== */
['dragenter','dragover'].forEach(evt => {
  document.addEventListener(evt, e => { e.preventDefault(); e.stopPropagation(); });
  dropZone.addEventListener(evt, e => {
    e.preventDefault(); e.stopPropagation();
    dropZone.classList.add('drag-active');
  });
});

['dragleave','dragend'].forEach(evt => {
  dropZone.addEventListener(evt, () => dropZone.classList.remove('drag-active'));
});

document.addEventListener('drop', e => e.preventDefault());
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('drag-active');
  if (e.dataTransfer.files.length) uploadFiles(e.dataTransfer.files);
});

/* ===== CLICK TO UPLOAD ===== */
browseBtn.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
dropZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => { if (fileInput.files.length) uploadFiles(fileInput.files); });

/* ===== UPLOAD ===== */
async function uploadFiles(files) {
  // Show queue
  uploadQueue.style.display = 'block';
  queueList.innerHTML = '';
  Array.from(files).forEach(f => {
    const item = document.createElement('div');
    item.className = 'queue-item';
    item.innerHTML = `<span class="qi-name">${escHtml(f.name)}</span><span class="qi-size">${readableSize(f.size)}</span>`;
    queueList.appendChild(item);
  });

  const form = new FormData();
  Array.from(files).forEach(f => form.append('files', f));

  try {
    const res = await fetch('/upload', { method: 'POST', body: form });
    const data = await res.json();

    if (data.error) { toast(data.error, 'error'); return; }

    // Update queue items with categories
    const qItems = queueList.querySelectorAll('.queue-item');
    data.uploaded.forEach((u, i) => {
      if (qItems[i]) {
        qItems[i].innerHTML += `<span class="qi-cat">${u.icon} ${u.category}</span>`;
      }
    });

    setTimeout(() => { uploadQueue.style.display = 'none'; }, 2000);
    fileInput.value = '';

    renderAll(data.organized, data.duplicates);
    toast(`✓ ${data.uploaded.length} file${data.uploaded.length > 1 ? 's' : ''} organized`, 'success');
  } catch (err) {
    toast('Upload failed. Is the Flask server running?', 'error');
    uploadQueue.style.display = 'none';
  }
}

/* ===== LOAD ON START ===== */
async function loadFiles(query = '') {
  try {
    const url = query ? `/files?q=${encodeURIComponent(query)}` : '/files';
    const res = await fetch(url);
    const data = await res.json();
    renderAll(data.organized, data.duplicates);
  } catch {}
}

/* ===== RENDER ===== */
function renderAll(organized, duplicates) {
  catGrid.innerHTML = '';
  const cats = Object.keys(organized);
  const totalFiles = cats.reduce((s, c) => s + organized[c].length, 0);

  if (totalFiles === 0) {
    emptyState.style.display = 'block';
    statsBar.style.display = 'none';
    return;
  }

  emptyState.style.display = 'none';
  statsBar.style.display = 'flex';

  // Stats
  document.querySelector('#statTotal .stat-num').textContent = totalFiles;
  document.querySelector('#statCats .stat-num').textContent = cats.length;
  document.querySelector('#statDups .stat-num').textContent = duplicates.length;

  // Render categories
  cats.forEach((cat, idx) => {
    const files = organized[cat];
    const card = document.createElement('div');
    card.className = `category-card ${CAT_CLASSES[cat] || 'cat-others'}`;
    card.style.animationDelay = `${idx * 60}ms`;
    card.innerHTML = `
      <div class="category-header">
        <span class="cat-icon">${files[0]?.icon || '📦'}</span>
        <span class="cat-name">${cat}</span>
        <span class="cat-count">${files.length} file${files.length > 1 ? 's' : ''}</span>
      </div>
      <div class="file-list">
        ${files.map(f => fileItemHTML(f, cat)).join('')}
      </div>
    `;
    catGrid.appendChild(card);
  });

  bindActions();
}

function fileItemHTML(f, cat) {
  const ext = f.name.split('.').pop().toUpperCase().slice(0,4);
  const canPreview = ['Images','Videos','Audio','Documents'].includes(cat);
  return `
    <div class="file-item" data-name="${escHtml(f.name)}" data-cat="${escHtml(cat)}">
      <div class="file-ext-badge">${escHtml(ext)}</div>
      <div class="file-info">
        <div class="file-name" title="${escHtml(f.name)}">${escHtml(f.name)}</div>
        <div class="file-meta">
          <span class="file-size">${f.size_readable}</span>
          ${f.is_duplicate ? '<span class="dup-badge">Duplicate</span>' : ''}
        </div>
      </div>
      <div class="file-actions">
        ${canPreview ? `<button class="btn-icon preview-btn" title="Preview" data-name="${escHtml(f.name)}" data-cat="${escHtml(cat)}">👁</button>` : ''}
        <a class="btn-icon" href="/download/${encodeURIComponent(cat)}/${encodeURIComponent(f.name)}" title="Download" download>↓</a>
        <button class="btn-icon delete delete-btn" title="Delete" data-name="${escHtml(f.name)}" data-cat="${escHtml(cat)}">✕</button>
      </div>
    </div>
  `;
}

/* ===== BIND ACTIONS ===== */
function bindActions() {
  document.querySelectorAll('.preview-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      openPreview(btn.dataset.cat, btn.dataset.name);
    });
  });

  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      if (!confirm(`Delete "${btn.dataset.name}"?`)) return;
      try {
        const res = await fetch(`/delete/${encodeURIComponent(btn.dataset.cat)}/${encodeURIComponent(btn.dataset.name)}`, { method: 'DELETE' });
        const data = await res.json();
        if (data.success) {
          toast('File deleted', 'success');
          loadFiles(searchInput.value.trim());
        } else {
          toast('Delete failed', 'error');
        }
      } catch { toast('Delete failed', 'error'); }
    });
  });
}

/* ===== PREVIEW ===== */
function openPreview(cat, name) {
  modalTitle.textContent = name;
  modalBody.innerHTML = '';
  const url = `/preview/${encodeURIComponent(cat)}/${encodeURIComponent(name)}`;
  const ext = name.split('.').pop().toLowerCase();

  const imgExts   = ['jpg','jpeg','png','gif','bmp','webp','svg','ico'];
  const vidExts   = ['mp4','webm','ogg','mov'];
  const audExts   = ['mp3','wav','ogg','aac','flac','m4a'];
  const pdfExts   = ['pdf'];

  if (imgExts.includes(ext)) {
    const img = document.createElement('img');
    img.src = url; img.alt = name;
    modalBody.appendChild(img);
  } else if (vidExts.includes(ext)) {
    const vid = document.createElement('video');
    vid.src = url; vid.controls = true; vid.style.maxWidth = '100%';
    modalBody.appendChild(vid);
  } else if (audExts.includes(ext)) {
    const aud = document.createElement('audio');
    aud.src = url; aud.controls = true; aud.style.width = '100%';
    modalBody.appendChild(aud);
  } else if (pdfExts.includes(ext)) {
    const emb = document.createElement('embed');
    emb.src = url; emb.type = 'application/pdf';
    modalBody.appendChild(emb);
  } else {
    modalBody.innerHTML = `<div class="preview-unavailable"><div class="big">📄</div>Preview not available for .${ext} files.<br><br><a href="${url}" download style="color:var(--accent)">Download instead</a></div>`;
  }

  modalOverlay.style.display = 'flex';
}

modalClose.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

function closeModal() {
  modalOverlay.style.display = 'none';
  modalBody.innerHTML = '';
}

/* ===== SEARCH ===== */
let searchTimer;
searchInput.addEventListener('input', () => {
  const q = searchInput.value.trim();
  clearSearch.style.display = q ? 'flex' : 'none';
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadFiles(q), 300);
});

clearSearch.addEventListener('click', () => {
  searchInput.value = '';
  clearSearch.style.display = 'none';
  loadFiles();
});

/* ===== TOAST ===== */
function toast(msg, type = 'success') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<span class="toast-icon">${type === 'success' ? '✓' : '✕'}</span><span class="toast-msg">${msg}</span>`;
  document.getElementById('toastWrap').appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity 0.4s'; setTimeout(() => t.remove(), 400); }, 3000);
}

/* ===== UTILS ===== */
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function readableSize(bytes) {
  const units = ['B','KB','MB','GB'];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) { bytes /= 1024; i++; }
  return `${bytes.toFixed(1)} ${units[i]}`;
}

/* ===== INIT ===== */
loadFiles();
