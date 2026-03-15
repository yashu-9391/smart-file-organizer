// ── FileVault main.js ─────────────────────────────────────────
const CAT_ICONS = {
  images: '<i class="bi bi-image" style="color:var(--cat-img)"></i>',
  documents: '<i class="bi bi-file-earmark-text" style="color:var(--cat-doc)"></i>',
  videos: '<i class="bi bi-camera-video" style="color:var(--cat-vid)"></i>',
  audio: '<i class="bi bi-music-note-beamed" style="color:var(--cat-aud)"></i>',
  others: '<i class="bi bi-file-earmark" style="color:var(--cat-oth)"></i>',
};
const CAT_LABELS = {
  images: 'Images', documents: 'Documents',
  videos: 'Videos', audio: 'Audio', others: 'Others'
};
const IMG_EXTS = ['.jpg','.jpeg','.png','.gif','.webp','.svg','.bmp'];
const PDF_EXTS = ['.pdf'];

// ── TOAST ─────────────────────────────────────────────────────
function toast(msg, type = 'info') {
  let stack = document.getElementById('toastStack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'toastStack';
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = `toast-msg ${type}`;
  const icons = { success: 'bi-check-circle-fill', error: 'bi-x-circle-fill', info: 'bi-info-circle-fill' };
  el.innerHTML = `<i class="bi ${icons[type] || icons.info}"></i> ${msg}`;
  stack.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(30px)'; el.style.transition = '.3s'; setTimeout(() => el.remove(), 300); }, 3000);
}

// ── FILE EXT → ICON ───────────────────────────────────────────
function fileIcon(name, category) {
  const ext = name.split('.').pop().toLowerCase();
  const map = {
    pdf:'bi-file-pdf text-danger', doc:'bi-file-word', docx:'bi-file-word',
    xls:'bi-file-excel', xlsx:'bi-file-excel', ppt:'bi-file-ppt', pptx:'bi-file-ppt',
    txt:'bi-file-text', csv:'bi-file-spreadsheet',
    mp4:'bi-camera-video', avi:'bi-camera-video', mov:'bi-camera-video',
    mp3:'bi-music-note-beamed', wav:'bi-music-note-beamed', flac:'bi-music-note-beamed',
    zip:'bi-file-zip', rar:'bi-file-zip',
  };
  if (category === 'images') return 'bi-image';
  return map[ext] || 'bi-file-earmark';
}

// ── LOAD STATS ────────────────────────────────────────────────
async function loadStats() {
  try {
    const r = await fetch('/stats');
    const d = await r.json();
    document.getElementById('statTotal').textContent = d.total_files;
    document.getElementById('statSize').textContent  = d.total_size_str;
    document.getElementById('statType').textContent  = (d.most_common_type || 'N/A').charAt(0).toUpperCase() + (d.most_common_type || '').slice(1);
    document.getElementById('statDup').textContent   = d.duplicates;

    // sidebar storage
    const pct = Math.min(100, (d.total_size / (500 * 1024 * 1024)) * 100); // 500MB cap display
    document.getElementById('storageFill').style.width = pct + '%';
    document.getElementById('storageText').textContent = d.total_size_str + ' used';
  } catch (e) { console.error(e); }
}

// ── LOAD FILES ────────────────────────────────────────────────
async function loadFiles() {
  const container = document.getElementById('categoryContainer');
  try {
    const r = await fetch('/files');
    const data = await r.json();

    let html = '';
    let totalVisible = 0;

    for (const [cat, files] of Object.entries(data)) {
      totalVisible += files.length;
      html += `<div class="cat-section cat-${cat}">
        <div class="cat-header">
          <div class="cat-title">
            <span class="cat-icon">${CAT_ICONS[cat]}</span>
            ${CAT_LABELS[cat]}
            <span class="cat-badge">${files.length}</span>
          </div>
        </div>`;

      if (files.length === 0) {
        html += `<div class="empty-cat"><i class="bi bi-inbox"></i> No ${CAT_LABELS[cat].toLowerCase()} yet</div>`;
      } else {
        html += `<div class="files-grid">`;
        files.forEach((f, i) => {
          const ext = '.' + f.name.split('.').pop().toLowerCase();
          const isImg = IMG_EXTS.includes(ext);
          const isPdf = PDF_EXTS.includes(ext);
          const thumbHtml = isImg
            ? `<img src="/preview/${f.category}/${encodeURIComponent(f.name)}" alt="${f.name}" loading="lazy" onerror="this.parentElement.innerHTML='<i class=\\'bi bi-image\\'></i>'">`
            : `<i class="bi ${fileIcon(f.name, f.category)}"></i>`;
          const dupClass = f.duplicate_of ? ' duplicate' : '';
          const delay = (i * 0.04).toFixed(2);
          html += `<div class="file-card${dupClass}" style="animation-delay:${delay}s">
            <div class="fc-thumb">${thumbHtml}</div>
            <div class="fc-name" title="${f.name}">${f.name}</div>
            <div class="fc-meta">${f.size_str}</div>
            <div class="fc-actions">
              ${(isImg || isPdf) ? `<button class="fc-btn preview-btn" title="Preview" onclick="previewFile('${f.category}','${f.name}','${isPdf?'pdf':'img'}')"><i class="bi bi-eye"></i></button>` : ''}
              <button class="fc-btn" title="Download" onclick="downloadFile('${f.category}','${f.name}')"><i class="bi bi-download"></i></button>
              <button class="fc-btn" title="Rename" onclick="openRename('${f.name}','${f.category}')"><i class="bi bi-pencil"></i></button>
              <button class="fc-btn danger" title="Delete" onclick="deleteFile('${f.category}','${f.name}',this)"><i class="bi bi-trash3"></i></button>
            </div>
          </div>`;
        });
        html += `</div>`;
      }
      html += `</div>`;
    }

    if (totalVisible === 0) {
      html = `<div class="loading-state"><i class="bi bi-inbox" style="font-size:48px;color:var(--text-dim)"></i><p>No files yet. <a href="/upload-page" style="color:var(--accent)">Upload some files!</a></p></div>`;
    }

    container.innerHTML = html;
  } catch (e) {
    container.innerHTML = `<div class="loading-state"><i class="bi bi-exclamation-triangle" style="color:var(--danger);font-size:36px"></i><p>Failed to load files</p></div>`;
  }
}

// ── PREVIEW ───────────────────────────────────────────────────
function previewFile(category, name, type) {
  document.getElementById('previewModalLabel').textContent = name;
  const body = document.getElementById('previewBody');
  const url = `/preview/${category}/${encodeURIComponent(name)}`;
  if (type === 'img') {
    body.innerHTML = `<img src="${url}" class="img-fluid rounded" style="max-height:70vh" alt="${name}">`;
  } else {
    body.innerHTML = `<embed src="${url}" type="application/pdf" width="100%" height="500px"/>`;
  }
  new bootstrap.Modal(document.getElementById('previewModal')).show();
}

// ── DOWNLOAD ──────────────────────────────────────────────────
function downloadFile(category, name) {
  const a = document.createElement('a');
  a.href = `/download/${category}/${encodeURIComponent(name)}`;
  a.download = name;
  a.click();
}

// ── RENAME ────────────────────────────────────────────────────
function openRename(name, category) {
  document.getElementById('renameOldName').value = name;
  document.getElementById('renameCategory').value = category;
  document.getElementById('renameNewName').value = name.replace(/\.[^.]+$/, '');
  document.getElementById('renameError').textContent = '';
  new bootstrap.Modal(document.getElementById('renameModal')).show();
}

async function confirmRename() {
  const oldName  = document.getElementById('renameOldName').value;
  const category = document.getElementById('renameCategory').value;
  const newName  = document.getElementById('renameNewName').value.trim();
  const errEl    = document.getElementById('renameError');

  if (!newName) { errEl.textContent = 'Please enter a name.'; return; }

  try {
    const r = await fetch('/rename', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ old_name: oldName, new_name: newName, category })
    });
    const d = await r.json();
    if (!r.ok) { errEl.textContent = d.error; return; }
    bootstrap.Modal.getInstance(document.getElementById('renameModal')).hide();
    toast(`Renamed to ${d.new_name}`, 'success');
    loadFiles();
  } catch (e) { errEl.textContent = 'Rename failed.'; }
}

// ── DELETE ────────────────────────────────────────────────────
async function deleteFile(category, name, btn) {
  if (!confirm(`Delete "${name}"?`)) return;
  try {
    const r = await fetch(`/delete/${category}/${encodeURIComponent(name)}`, { method: 'DELETE' });
    const d = await r.json();
    if (r.ok) {
      toast(`${name} deleted`, 'success');
      btn.closest('.file-card').style.animation = 'none';
      btn.closest('.file-card').style.opacity = '0';
      btn.closest('.file-card').style.transform = 'scale(.9)';
      btn.closest('.file-card').style.transition = '.2s';
      setTimeout(() => { loadFiles(); loadStats(); }, 300);
    } else {
      toast(d.error, 'error');
    }
  } catch (e) { toast('Delete failed', 'error'); }
}

// ── SEARCH ────────────────────────────────────────────────────
let searchTimer;
const searchInput = document.getElementById('globalSearch');
const searchDrop  = document.getElementById('searchResults');

if (searchInput) {
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    const q = searchInput.value.trim();
    if (!q) { searchDrop.style.display = 'none'; return; }
    searchTimer = setTimeout(() => doSearch(q), 250);
  });

  document.addEventListener('click', (e) => {
    if (!searchInput.contains(e.target)) searchDrop.style.display = 'none';
  });
}

async function doSearch(q) {
  const r = await fetch(`/search?q=${encodeURIComponent(q)}`);
  const results = await r.json();
  if (!results.length) {
    searchDrop.innerHTML = `<div class="search-result-item" style="color:var(--text-dim)"><i class="bi bi-search"></i> No results</div>`;
  } else {
    searchDrop.innerHTML = results.slice(0, 8).map(f =>
      `<div class="search-result-item" onclick="downloadFile('${f.category}','${f.name}')">
        <span class="sri-icon">${CAT_ICONS[f.category]}</span>
        <span>
          <div class="sri-name">${f.name}</div>
          <div class="sri-cat">${f.category} · ${f.size_str}</div>
        </span>
      </div>`
    ).join('');
  }
  searchDrop.style.display = 'block';
}

// ── STORAGE STATS FOR OTHER PAGES ─────────────────────────────
async function fetchStorageStats() {
  try {
    const r = await fetch('/stats');
    const d = await r.json();
    const pct = Math.min(100, (d.total_size / (500*1024*1024)) * 100);
    const fill = document.getElementById('storageFill');
    const text = document.getElementById('storageText');
    if (fill) fill.style.width = pct + '%';
    if (text) text.textContent = d.total_size_str + ' used';
  } catch (e) {}
}

// ── INIT ──────────────────────────────────────────────────────
loadStats();
loadFiles();
fetchStorageStats();
