// ── FileVault upload.js ────────────────────────────────────────
let fileQueue = [];

const dropzone  = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const queueEl   = document.getElementById('fileQueue');
const queueList = document.getElementById('queueList');
const queueCount= document.getElementById('queueCount');
const uploadLog = document.getElementById('uploadLog');
const logEntries= document.getElementById('logEntries');
const uploadBtn = document.getElementById('uploadAllBtn');

// ── DRAG & DROP ───────────────────────────────────────────────
dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('drag-over'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
dropzone.addEventListener('drop', e => {
  e.preventDefault();
  dropzone.classList.remove('drag-over');
  addFiles([...e.dataTransfer.files]);
});
dropzone.addEventListener('click', (e) => {
  if (e.target.tagName !== 'BUTTON') fileInput.click();
});
fileInput.addEventListener('change', () => addFiles([...fileInput.files]));

// ── CATEGORY DETECT ───────────────────────────────────────────
function guessCategory(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  if (['.jpg','.jpeg','.png','.gif','.bmp','.svg','.webp','.ico','.tiff'].includes('.' + ext)) return 'images';
  if (['.pdf','.doc','.docx','.txt','.xls','.xlsx','.ppt','.pptx','.csv','.odt','.rtf'].includes('.' + ext)) return 'documents';
  if (['.mp4','.avi','.mov','.mkv','.wmv','.flv','.webm','.m4v'].includes('.' + ext)) return 'videos';
  if (['.mp3','.wav','.flac','.aac','.ogg','.wma','.m4a'].includes('.' + ext)) return 'audio';
  return 'others';
}

const CAT_COLOR = { images:'var(--cat-img)', documents:'var(--cat-doc)', videos:'var(--cat-vid)', audio:'var(--cat-aud)', others:'var(--cat-oth)' };
const CAT_ICON  = { images:'bi-image', documents:'bi-file-earmark-text', videos:'bi-camera-video', audio:'bi-music-note-beamed', others:'bi-file-earmark' };

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes/1024).toFixed(1) + ' KB';
  return (bytes/1048576).toFixed(1) + ' MB';
}

// ── ADD TO QUEUE ──────────────────────────────────────────────
function addFiles(files) {
  files.forEach(file => {
    const id = Date.now() + Math.random();
    fileQueue.push({ id, file, status: 'pending' });
  });
  renderQueue();
}

function renderQueue() {
  if (!fileQueue.length) { queueEl.style.display = 'none'; return; }
  queueEl.style.display = 'block';
  queueCount.textContent = `${fileQueue.length} file${fileQueue.length > 1 ? 's' : ''} selected`;

  queueList.innerHTML = fileQueue.map(item => {
    const cat = guessCategory(item.file.name);
    const color = CAT_COLOR[cat];
    const icon  = CAT_ICON[cat];
    let statusHtml = '';
    if (item.status === 'success') statusHtml = `<span class="qi-status success"><i class="bi bi-check-circle-fill"></i></span>`;
    else if (item.status === 'error') statusHtml = `<span class="qi-status error"><i class="bi bi-x-circle-fill"></i></span>`;
    else statusHtml = `<span class="qi-status pending"><i class="bi bi-clock"></i></span>`;

    return `<div class="queue-item" id="qi-${item.id}">
      <i class="bi ${icon} qi-icon" style="color:${color}"></i>
      <div class="qi-info">
        <div class="qi-name">${item.file.name}</div>
        <div class="qi-size">${formatSize(item.file.size)} · ${cat}</div>
        <div class="progress" id="prog-${item.id}" style="display:none">
          <div class="progress-bar" id="bar-${item.id}" style="width:0%"></div>
        </div>
      </div>
      ${statusHtml}
    </div>`;
  }).join('');
}

function clearQueue() {
  fileQueue = [];
  fileInput.value = '';
  renderQueue();
}

// ── UPLOAD ALL ────────────────────────────────────────────────
async function uploadAll() {
  if (!fileQueue.length) return;
  uploadBtn.disabled = true;
  uploadBtn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px;display:inline-block"></span> Uploading…';

  uploadLog.style.display = 'block';
  addLog('Starting upload batch…', 'info');

  for (const item of fileQueue) {
    if (item.status === 'success') continue;
    await uploadSingle(item);
  }

  addLog('All done!', 'ok');
  uploadBtn.disabled = false;
  uploadBtn.innerHTML = '<i class="bi bi-rocket-takeoff-fill"></i> Upload All';
  fetchStorageStats();
}

function uploadSingle(item) {
  return new Promise(resolve => {
    const formData = new FormData();
    formData.append('file', item.file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/upload');

    const progBar = document.getElementById(`bar-${item.id}`);
    const progWrap= document.getElementById(`prog-${item.id}`);
    if (progWrap) progWrap.style.display = 'block';

    xhr.upload.addEventListener('progress', e => {
      if (e.lengthComputable && progBar) {
        const pct = (e.loaded / e.total * 100).toFixed(1);
        progBar.style.width = pct + '%';
      }
    });

    xhr.addEventListener('load', () => {
      const qiEl = document.getElementById(`qi-${item.id}`);
      if (xhr.status === 201) {
        const resp = JSON.parse(xhr.responseText);
        item.status = 'success';
        if (progBar) progBar.style.width = '100%';
        addLog(`✓ ${item.file.name} → ${resp.file.category}` + (resp.file.duplicate_of ? ' [duplicate]' : ''), 'ok');
        if (resp.file.duplicate_of) addLog(`  ↳ Duplicate of ${resp.file.duplicate_of}`, 'warn');
      } else {
        item.status = 'error';
        const err = JSON.parse(xhr.responseText);
        addLog(`✗ ${item.file.name}: ${err.error}`, 'err');
      }
      renderQueue();
      resolve();
    });

    xhr.addEventListener('error', () => {
      item.status = 'error';
      addLog(`✗ ${item.file.name}: Network error`, 'err');
      renderQueue();
      resolve();
    });

    xhr.send(formData);
  });
}

function addLog(msg, type = '') {
  const line = document.createElement('div');
  line.className = `log-line ${type}`;
  const now = new Date().toLocaleTimeString('en-US', { hour12: false });
  line.textContent = `[${now}] ${msg}`;
  logEntries.appendChild(line);
  logEntries.parentElement.scrollTop = logEntries.parentElement.scrollHeight;
}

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
