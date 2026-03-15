# FileVault — Smart File Organizer

A full-stack web app that automatically categorizes uploaded files into
Images, Documents, Videos, Audio, Archives, and Others.

## Features
- Drag & drop or click-to-browse upload
- Auto-categorization by file extension
- File preview (images, video, audio, PDF)
- File download & delete
- Duplicate file detection
- Live search by filename
- File size display & sorting

## Project Structure

```
smart-file-organizer/
├── app.py                  ← Flask backend
├── requirements.txt
├── templates/
│   └── index.html          ← Frontend HTML
├── static/
│   ├── css/style.css       ← Styles
│   └── js/app.js           ← Frontend JS
└── uploads/                ← Auto-created folders
    ├── Images/
    ├── Documents/
    ├── Videos/
    ├── Audio/
    ├── Archives/
    └── Others/
```

## How to Run

### Step 1 — Install Python (if not already)
Download Python 3.8+ from https://python.org

### Step 2 — Install dependencies

```bash
cd smart-file-organizer
pip install -r requirements.txt
```

### Step 3 — Run the server

```bash
python app.py
```

### Step 4 — Open in browser

```
http://localhost:5000
```

## Supported File Types

| Category  | Extensions |
|-----------|-----------|
| Images    | .jpg .jpeg .png .gif .bmp .webp .svg .ico .tiff |
| Documents | .pdf .doc .docx .xls .xlsx .ppt .pptx .txt .csv .odt .rtf .md |
| Videos    | .mp4 .mov .avi .mkv .wmv .flv .webm .m4v .3gp |
| Audio     | .mp3 .wav .flac .aac .ogg .wma .m4a .opus |
| Archives  | .zip .rar .tar .gz .7z .bz2 .xz |
| Others    | everything else |

## API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| GET    | /            | Serve frontend |
| POST   | /upload      | Upload & categorize files |
| GET    | /files?q=... | List all files (optional search) |
| GET    | /preview/Category/filename | Stream file for preview |
| GET    | /download/Category/filename | Download file |
| DELETE | /delete/Category/filename | Delete file |
