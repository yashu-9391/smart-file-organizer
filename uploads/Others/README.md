# FileVault — Smart File Organizer
### Full-Stack Web Application for Automated File Classification and Management

---

## Tech Stack
| Layer     | Technology                          |
|-----------|-------------------------------------|
| Frontend  | HTML5, CSS3, Bootstrap 5, JavaScript (Fetch API) |
| Backend   | Python · Flask                      |
| Storage   | Local filesystem + JSON database    |

---

## Project Structure
```
smart-file-organizer/
├── app.py                  # Flask backend — all REST API routes
├── requirements.txt        # Python dependencies
├── files.json              # JSON metadata database (auto-created)
│
├── uploads/                # Organized file storage
│   ├── images/
│   ├── documents/
│   ├── videos/
│   ├── audio/
│   └── others/
│
├── templates/
│   ├── index.html          # Dashboard page
│   ├── upload.html         # Upload page
│   └── manager.html        # File Manager page
│
└── static/
    ├── css/
    │   └── style.css       # All styles
    └── js/
        ├── main.js         # Dashboard logic
        ├── upload.js       # Upload + drag & drop
        └── manager.js      # File manager logic
```

---

## REST API Endpoints

| Method   | Endpoint                      | Operation | Description              |
|----------|-------------------------------|-----------|--------------------------|
| `POST`   | `/upload`                     | CREATE    | Upload & auto-categorize |
| `GET`    | `/files`                      | READ      | List all files by category |
| `GET`    | `/search?q=<query>`           | READ      | Search files by name     |
| `PUT`    | `/rename`                     | UPDATE    | Rename a file            |
| `DELETE` | `/delete/<category>/<file>`   | DELETE    | Remove a file            |
| `GET`    | `/stats`                      | READ      | Storage statistics       |
| `GET`    | `/download/<category>/<file>` | READ      | Download a file          |
| `GET`    | `/preview/<category>/<file>`  | READ      | Inline file preview      |

---

## CRUD Operations
- **Create** — Upload files via drag & drop or file browser; auto-classified into categories
- **Read** — Dashboard grid view + File Manager table view + Search
- **Update** — Rename any file with collision detection
- **Delete** — Remove files from server and metadata database

---

## Features
- ✅ Auto file categorization (Images, Documents, Videos, Audio, Others)
- ✅ Drag & drop upload with real-time progress bars
- ✅ Upload log console
- ✅ Image & PDF inline preview
- ✅ File search across all categories
- ✅ Storage statistics dashboard
- ✅ Duplicate file detection (MD5 hash)
- ✅ File rename with extension preservation
- ✅ Download any file
- ✅ Filter table by category tabs
- ✅ Fully responsive design

---

## Setup & Run

```bash
# 1. Create a virtual environment (recommended)
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Run the server
python app.py

# 4. Open in browser
http://localhost:5000
```

---

## Sample API Usage (JavaScript Fetch)

```js
// Upload a file
const form = new FormData();
form.append('file', fileInput.files[0]);
fetch('/upload', { method: 'POST', body: form });

// Get all files
fetch('/files').then(r => r.json()).then(data => console.log(data));

// Rename
fetch('/rename', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ old_name: 'a.txt', new_name: 'b.txt', category: 'documents' })
});

// Delete
fetch('/delete/documents/b.txt', { method: 'DELETE' });

// Statistics
fetch('/stats').then(r => r.json()).then(console.log);
```
