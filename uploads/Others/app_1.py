import os
import json
import hashlib
import shutil
from flask import Flask, request, jsonify, send_from_directory, render_template
from werkzeug.utils import secure_filename
from datetime import datetime

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024  # 100MB max

BASE_UPLOAD_FOLDER = 'uploads'
CATEGORIES = {
    'images': ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.svg', '.webp', '.ico', '.tiff'],
    'documents': ['.pdf', '.doc', '.docx', '.txt', '.xls', '.xlsx', '.ppt', '.pptx', '.csv', '.odt', '.rtf'],
    'videos': ['.mp4', '.avi', '.mov', '.mkv', '.wmv', '.flv', '.webm', '.m4v'],
    'audio': ['.mp3', '.wav', '.flac', '.aac', '.ogg', '.wma', '.m4a'],
    'others': []
}

FILES_JSON = 'files.json'


def load_files_db():
    if os.path.exists(FILES_JSON):
        with open(FILES_JSON, 'r') as f:
            return json.load(f)
    return {}


def save_files_db(data):
    with open(FILES_JSON, 'w') as f:
        json.dump(data, f, indent=2)


def get_category(filename):
    ext = os.path.splitext(filename)[1].lower()
    for category, extensions in CATEGORIES.items():
        if ext in extensions:
            return category
    return 'others'


def get_file_hash(filepath):
    h = hashlib.md5()
    with open(filepath, 'rb') as f:
        for chunk in iter(lambda: f.read(8192), b''):
            h.update(chunk)
    return h.hexdigest()


def get_file_size_str(size_bytes):
    if size_bytes < 1024:
        return f"{size_bytes} B"
    elif size_bytes < 1024 * 1024:
        return f"{size_bytes / 1024:.1f} KB"
    elif size_bytes < 1024 * 1024 * 1024:
        return f"{size_bytes / (1024*1024):.1f} MB"
    else:
        return f"{size_bytes / (1024*1024*1024):.1f} GB"


# ─── ROUTES ───────────────────────────────────────────────────────────────────

@app.route('/')
def index():
    return render_template('index.html')


@app.route('/upload-page')
def upload_page():
    return render_template('upload.html')


@app.route('/manager')
def manager_page():
    return render_template('manager.html')


# ─── REST API ─────────────────────────────────────────────────────────────────

# CREATE — Upload file
@app.route('/upload', methods=['POST'])
def upload_file():
    if 'files' not in request.files:
        return jsonify({'error': 'No file provided'}), 400

    files = request.files.getlist('files')
    if not files or files[0].filename == '':
        return jsonify({'error': 'Empty filename'}), 400

    db = load_files_db()
    uploaded_entries = []

    for file in files:
        if file.filename == '':
            continue

        filename = secure_filename(file.filename)
        category = get_category(filename)
        dest_folder = os.path.join(BASE_UPLOAD_FOLDER, category)
        os.makedirs(dest_folder, exist_ok=True)

        # Handle duplicate filenames
        base, ext = os.path.splitext(filename)
        counter = 1
        final_name = filename
        while os.path.exists(os.path.join(dest_folder, final_name)):
            final_name = f"{base}_{counter}{ext}"
            counter += 1

        filepath = os.path.join(dest_folder, final_name)
        file.save(filepath)

        file_size = os.path.getsize(filepath)
        file_hash = get_file_hash(filepath)

        # Duplicate detection
        duplicate_of = None
        for key, info in db.items():
            if info.get('hash') == file_hash and key != f"{category}/{final_name}":
                duplicate_of = key
                break

        entry = {
            'name': final_name,
            'original_name': file.filename,
            'category': category,
            'size': file_size,
            'size_str': get_file_size_str(file_size),
            'hash': file_hash,
            'uploaded_at': datetime.now().isoformat(),
            'duplicate_of': duplicate_of
        }

        db[f"{category}/{final_name}"] = entry
        
        # for JS UI
        uploaded_entries.append({'category': category, 'icon': '📦'})

    save_files_db(db)
    
    # Reload / Organize to send back
    organized = {cat: [] for cat in CATEGORIES}
    duplicates = []
    for key, info in db.items():
        cat = info.get('category', 'others')
        if cat in organized:
            info['size_readable'] = info.get('size_str', get_file_size_str(info.get('size', 0)))
            info['is_duplicate'] = bool(info.get('duplicate_of'))
            organized[cat].append(info)
        if info.get('duplicate_of'):
            duplicates.append(info)

    return jsonify({
        'success': True,
        'uploaded': uploaded_entries,
        'organized': organized,
        'duplicates': duplicates,
        'message': f'{len(uploaded_entries)} files uploaded'
    }), 201


# READ — Get all files or search
@app.route('/files', methods=['GET'])
def get_files():
    db = load_files_db()
    query = request.args.get('q', '').lower()
    
    organized = {cat: [] for cat in CATEGORIES}
    duplicates = []

    for key, info in db.items():
        if query and query not in info['name'].lower() and query not in info.get('original_name', '').lower():
            continue
            
        cat = info.get('category', 'others')
        if cat in organized:
            # Add icon and format specific keys expected by JS
            info['size_readable'] = info.get('size_str', get_file_size_str(info.get('size', 0)))
            info['is_duplicate'] = bool(info.get('duplicate_of'))
            organized[cat].append(info)
            
        if info.get('duplicate_of'):
            duplicates.append(info)

    return jsonify({'organized': organized, 'duplicates': duplicates})


# UPDATE — Rename file
@app.route('/rename', methods=['PUT'])
def rename_file():
    data = request.get_json()
    if not data or 'old_name' not in data or 'new_name' not in data or 'category' not in data:
        return jsonify({'error': 'Missing fields'}), 400

    category = data['category']
    old_name = secure_filename(data['old_name'])
    new_name = secure_filename(data['new_name'])

    if not new_name:
        return jsonify({'error': 'Invalid new filename'}), 400

    # Preserve extension
    old_ext = os.path.splitext(old_name)[1]
    new_ext = os.path.splitext(new_name)[1]
    if not new_ext:
        new_name = new_name + old_ext

    old_path = os.path.join(BASE_UPLOAD_FOLDER, category, old_name)
    new_path = os.path.join(BASE_UPLOAD_FOLDER, category, new_name)

    if not os.path.exists(old_path):
        return jsonify({'error': 'File not found'}), 404

    if os.path.exists(new_path):
        return jsonify({'error': 'A file with that name already exists'}), 409

    os.rename(old_path, new_path)

    db = load_files_db()
    old_key = f"{category}/{old_name}"
    new_key = f"{category}/{new_name}"

    if old_key in db:
        entry = db.pop(old_key)
        entry['name'] = new_name
        db[new_key] = entry
        save_files_db(db)

    return jsonify({'success': True, 'new_name': new_name})


# DELETE — Delete file
@app.route('/delete/<category>/<filename>', methods=['DELETE'])
def delete_file(category, filename):
    filename = secure_filename(filename)
    filepath = os.path.join(BASE_UPLOAD_FOLDER, category, filename)

    if not os.path.exists(filepath):
        return jsonify({'error': 'File not found'}), 404

    os.remove(filepath)

    db = load_files_db()
    key = f"{category}/{filename}"
    if key in db:
        del db[key]
        save_files_db(db)

    return jsonify({'success': True, 'message': f'{filename} deleted'})


# GET — File statistics
@app.route('/stats', methods=['GET'])
def get_stats():
    db = load_files_db()
    total_files = len(db)
    total_size = sum(info.get('size', 0) for info in db.values())
    duplicates = sum(1 for info in db.values() if info.get('duplicate_of'))

    category_counts = {cat: 0 for cat in CATEGORIES}
    category_sizes = {cat: 0 for cat in CATEGORIES}
    for info in db.values():
        cat = info.get('category', 'others')
        category_counts[cat] = category_counts.get(cat, 0) + 1
        category_sizes[cat] = category_sizes.get(cat, 0) + info.get('size', 0)

    most_common = max(category_counts, key=category_counts.get) if total_files > 0 else 'N/A'

    return jsonify({
        'total_files': total_files,
        'total_size': total_size,
        'total_size_str': get_file_size_str(total_size),
        'duplicates': duplicates,
        'most_common_type': most_common,
        'by_category': {
            cat: {
                'count': category_counts.get(cat, 0),
                'size': category_sizes.get(cat, 0),
                'size_str': get_file_size_str(category_sizes.get(cat, 0))
            } for cat in CATEGORIES
        }
    })


# GET — Download / serve file
@app.route('/download/<category>/<filename>', methods=['GET'])
def download_file(category, filename):
    filename = secure_filename(filename)
    folder = os.path.join(BASE_UPLOAD_FOLDER, category)
    return send_from_directory(folder, filename, as_attachment=True)


# GET — Preview file (inline)
@app.route('/preview/<category>/<filename>', methods=['GET'])
def preview_file(category, filename):
    filename = secure_filename(filename)
    folder = os.path.join(BASE_UPLOAD_FOLDER, category)
    return send_from_directory(folder, filename)


if __name__ == '__main__':
    for cat in CATEGORIES:
        os.makedirs(os.path.join(BASE_UPLOAD_FOLDER, cat), exist_ok=True)
    app.run(debug=True, port=5000)
