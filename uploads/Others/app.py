import os
import json
import shutil
import hashlib
from flask import Flask, request, jsonify, send_from_directory, render_template
from werkzeug.utils import secure_filename

app = Flask(__name__)

BASE_UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), 'uploads')
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024  # 100MB max

CATEGORY_EXTENSIONS = {
    'Images':     {'.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg', '.ico', '.tiff'},
    'Documents':  {'.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.csv', '.odt', '.rtf', '.md'},
    'Videos':     {'.mp4', '.mov', '.avi', '.mkv', '.wmv', '.flv', '.webm', '.m4v', '.3gp'},
    'Audio':      {'.mp3', '.wav', '.flac', '.aac', '.ogg', '.wma', '.m4a', '.opus'},
    'Archives':   {'.zip', '.rar', '.tar', '.gz', '.7z', '.bz2', '.xz', '.tar.gz'},
}

CATEGORY_ICONS = {
    'Images': '🖼️',
    'Documents': '📄',
    'Videos': '🎬',
    'Audio': '🎵',
    'Archives': '🗜️',
    'Others': '📦',
}

def get_category(filename):
    ext = os.path.splitext(filename)[1].lower()
    for category, extensions in CATEGORY_EXTENSIONS.items():
        if ext in extensions:
            return category
    return 'Others'

def file_hash(filepath):
    h = hashlib.md5()
    with open(filepath, 'rb') as f:
        for chunk in iter(lambda: f.read(8192), b''):
            h.update(chunk)
    return h.hexdigest()

def get_all_files():
    result = {}
    hashes = {}
    duplicates = []

    for category in list(CATEGORY_EXTENSIONS.keys()) + ['Others']:
        folder = os.path.join(BASE_UPLOAD_FOLDER, category)
        os.makedirs(folder, exist_ok=True)
        files = []
        for fname in os.listdir(folder):
            fpath = os.path.join(folder, fname)
            if os.path.isfile(fpath):
                size = os.path.getsize(fpath)
                fhash = file_hash(fpath)
                is_dup = fhash in hashes
                if is_dup:
                    duplicates.append(fname)
                else:
                    hashes[fhash] = fname
                files.append({
                    'name': fname,
                    'size': size,
                    'size_readable': readable_size(size),
                    'category': category,
                    'icon': CATEGORY_ICONS.get(category, '📦'),
                    'is_duplicate': is_dup,
                    'hash': fhash,
                })
        files.sort(key=lambda x: x['size'], reverse=True)
        if files:
            result[category] = files

    return result, duplicates

def readable_size(size):
    for unit in ['B', 'KB', 'MB', 'GB']:
        if size < 1024:
            return f"{size:.1f} {unit}"
        size /= 1024
    return f"{size:.1f} TB"

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/upload', methods=['POST'])
def upload():
    if 'files' not in request.files:
        return jsonify({'error': 'No files provided'}), 400

    uploaded = request.files.getlist('files')
    results = []

    for file in uploaded:
        if file.filename == '':
            continue
        fname = secure_filename(file.filename)
        category = get_category(fname)
        dest_folder = os.path.join(BASE_UPLOAD_FOLDER, category)
        os.makedirs(dest_folder, exist_ok=True)

        # Handle name collisions
        dest_path = os.path.join(dest_folder, fname)
        base, ext = os.path.splitext(fname)
        counter = 1
        while os.path.exists(dest_path):
            fname = f"{base}_{counter}{ext}"
            dest_path = os.path.join(dest_folder, fname)
            counter += 1

        file.save(dest_path)
        results.append({
            'original': file.filename,
            'saved_as': fname,
            'category': category,
            'icon': CATEGORY_ICONS.get(category, '📦'),
            'size': readable_size(os.path.getsize(dest_path)),
        })

    all_files, duplicates = get_all_files()
    return jsonify({'uploaded': results, 'organized': all_files, 'duplicates': duplicates})

@app.route('/files', methods=['GET'])
def files():
    query = request.args.get('q', '').lower()
    all_files, duplicates = get_all_files()

    if query:
        filtered = {}
        for cat, items in all_files.items():
            matched = [f for f in items if query in f['name'].lower()]
            if matched:
                filtered[cat] = matched
        return jsonify({'organized': filtered, 'duplicates': duplicates, 'query': query})

    return jsonify({'organized': all_files, 'duplicates': duplicates})

@app.route('/download/<category>/<filename>')
def download(category, filename):
    folder = os.path.join(BASE_UPLOAD_FOLDER, category)
    return send_from_directory(folder, filename, as_attachment=True)

@app.route('/preview/<category>/<filename>')
def preview(category, filename):
    folder = os.path.join(BASE_UPLOAD_FOLDER, category)
    return send_from_directory(folder, filename)

@app.route('/delete/<category>/<filename>', methods=['DELETE'])
def delete(category, filename):
    fpath = os.path.join(BASE_UPLOAD_FOLDER, category, secure_filename(filename))
    if os.path.exists(fpath):
        os.remove(fpath)
        return jsonify({'success': True})
    return jsonify({'error': 'File not found'}), 404

if __name__ == '__main__':
    for cat in list(CATEGORY_EXTENSIONS.keys()) + ['Others']:
        os.makedirs(os.path.join(BASE_UPLOAD_FOLDER, cat), exist_ok=True)
    app.run(debug=True, port=5000)
