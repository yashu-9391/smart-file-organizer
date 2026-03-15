// ── FileVault manager.js ──────────────────────────────────────
let allFiles = [];
let currentCat = 'all';

const CAT_ICONS_HTML = {
  images: '<i class="bi bi-image" style="color:var(--cat-img)"></i>',
  documents: '<i class="bi bi-file-earmark-text" style="color:var(--cat-doc)"></i>',
  videos: '<i class="bi bi-camera-video" style="color:var(--cat-vid)"></i>',
  audio: '<i class="bi bi-music-note-beamed" style="color:var(--cat-aud)"></i>',
  others: '<i class="bi bi-file-earmark" style="color:var(--cat-oth)"></i>',
};

// ── LOAD FILES ────────────────────────────────────────────────
async function loadManagerFiles() {
  try {
    const r = await fetch('/files');
    const data = await r.json();
    allFiles = [];
    for (const [cat, files] of Object.entries(data)) {
      files.forEach(f => allFiles.push(f));
    }
    renderTable();
  } catch(e) {
    document.getElementById('fileTableBody').innerHTML =
      `<tr><td colspan="5" class="text-center py-4 text-danger">Failed to load files</td></tr>`;
  }
}

// ── RENDER TABLE ──────────────────────────────────────────────
function renderTable() {
  const q = (document.getElementById('managerSearch')?.value || '').toLowerCase();
  const tbody = document.getElementById('fileTableBody');

  let filtered = allFiles.filter(f => {
    const catMatch = currentCat === 'all' || f.category === currentCat;
    const qMatch   = !q || f.name.toLowerCase().includes(q) || f.category.includes(q);
    return catMatch && qMatch;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-5" style="color:var(--text-dim)"><i class="bi bi-inbox" style="font-size:32px;display:block;margin-bottom:8px"></i>No files found</td></tr>`;
    return;
  }

  const IMG_EXTS = ['.jpg','.jpeg','.png','.gif','.webp','.svg','.bmp'];
  const PDF_EXTS = ['.pdf'];

  tbody.innerHTML = filtered.map((f, i) => {
    const ext = '.' + f.name.split('.').pop().toLowerCase();
    const isImg = IMG_EXTS.includes(ext);
    const isPdf = PDF_EXTS.includes(ext);
    const canPreview = isImg || isPdf;
    const date = new Date(f.uploaded_at).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
    const dupBadge = f.duplicate_of ? `<span style="background:var(--warning);color:#000;font-size:9px;font-weight:800;padding:1px 6px;border-radius:4px;margin-left:6px;font-family:var(--mono)">DUP</span>` : '';

    return `<tr style="animation-delay:${(i*0.03).toFixed(2)}s">
      <td>
        <div class="td-name">
          <span class="td-name-icon">${CAT_ICONS_HTML[f.category]}</span>
          <span class="td-name-text" title="${f.name}">${f.name}</span>
          ${dupBadge}
        </div>
      </td>
      <td><span class="cat-pill ${f.category}">${f.category}</span></td>
      <td class="td-size">${f.size_str}</td>
      <td class="td-date">${date}</td>
      <td>
        <div class="row-actions">
          ${canPreview ? `<button class="ract-btn" title="Preview" onclick="previewFile('${f.category}','${f.name}','${isPdf?'pdf':'img'}')"><i class="bi bi-eye"></i></button>` : ''}
          <button class="ract-btn" title="Download" onclick="downloadFile('${f.category}','${f.name}')"><i class="bi bi-download"></i></button>
          <button class="ract-btn" title="Rename" onclick="openRename('${f.name}','${f.category}')"><i class="bi bi-pencil"></i></button>
          <button class="ract-btn danger" title="Delete" onclick="deleteFile('${f.category}','${f.name}')"><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

// ── FILTER TAB ────────────────────────────────────────────────
function switchTab(btn, cat) {
  document.querySelectorAll('.ftab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  currentCat = cat;
  renderTable();
}

function filterTable() { renderTable(); }

// ── PREVIEW ───────────────────────────────────────────────────
function previewFile(category, name, type) {
  document.getElementById('previewModalLabel').textContent = name;
  const body = document.getElementById('previewBody');
  const url = `/preview/${category}/${encodeURIComponent(name)}`;
  body.innerHTML = type === 'img'
    ? `<img src="${url}" class="img-fluid rounded" style="max-height:70vh" alt="${name}">`
    : `<embed src="${url}" type="application/pdf" width="100%" height="500px"/>`;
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
    showToast(`Renamed to ${d.new_name}`, 'success');
    loadManagerFiles();
  } catch (e) { errEl.textContent = 'Rename failed.'; }
}

// ── DELETE ────────────────────────────────────────────────────
async function deleteFile(category, name) {
  if (!confirm(`Delete "${name}"?`)) return;
  try {
    const r = await fetch(`/delete/${category}/${encodeURIComponent(name)}`, { method: 'DELETE' });
    const d = await r.json();
    if (r.ok) {
      showToast(`${name} deleted`, 'success');
      loadManagerFiles();
    } else {
      showToast(d.error, 'error');
    }
  } catch (e) { showToast('Delete failed', 'error'); }
}

// ── TOAST ─────────────────────────────────────────────────────
function showToast(msg, type = 'info') {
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
  el.innerHTML = `<i class="bi ${icons[type]}"></i> ${msg}`;
  stack.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(30px)'; el.style.transition = '.3s'; setTimeout(() => el.remove(), 300); }, 3000);
}

// ── STORAGE SIDEBAR ───────────────────────────────────────────
async function fetchStorageStats() {
  try {
    const r = await fetch('/stats');
    const d = await r.json();
    const pct = Math.min(100, (d.total_size / (500*1024*1024)) * 100);
    const fill = document.getElementById('storageFill');
    const text = document.getElementById('storageText');
    if (fill) fill.style.width = pct + '%';
    if (text) text.textContent = d.total_size_str + ' used';
  } catch(e) {}
}

// ── INIT ──────────────────────────────────────────────────────
loadManagerFiles();
fetchStorageStats();
