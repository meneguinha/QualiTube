# QualiTube

**Stateless YouTube Data Extraction & Network Structuring for Social Sciences**

**QualiTube** is an open-source, stateless research tool designed for scholars in Social Sciences, Communication, Humanities, and social network analysis. It simplifies video sampling, deep comment extraction, channel auditing, and batch metadata collection—producing clean datasets ready for quantitative, qualitative, and network analysis.

- **Live App:** [qualitube.felipemenegotto.com.br](https://qualitube.felipemenegotto.com.br) · [GitHub Pages](https://meneguinha.github.io/QualiTube/)

> [!NOTE]
> The hosted instance uses a shared server-side YouTube Data API v3 key subject to YouTube's **10,000 daily quota units** limit. If you need dedicated quota for larger collections or want to customize the tool, run QualiTube locally with your own API key.

---

## Modules & Key Features

QualiTube is organized into four specialized research workflows:

### 1. Comments by Topic
- **Step 1 — Video Sampling:** Search videos by keywords (supporting Boolean operators `AND`, `OR`, and `-`), optional channel ID (`UC...`), and publication date filters (`publishedAfter` / `publishedBefore`). Inspect results in a sortable, paginated table and select target videos.
- **Step 2 — Quota Simulator & Deep Extraction:** Preview estimated API quota cost before running. Extract up to `100`, `500`, or `1,000` comments per video with real-time progress, live execution logs, and **Pause / Safe Resume** support.
- **Step 3 — Export:** Download extracted comments as flat `.CSV` tables or `.GEXF` interaction networks.

### 2. Analyze Channel
- **Channel Lookup:** Search by channel name, `@handle`, or channel ID (`UC...`) to retrieve avatar, country, creation date, description, subscriber count, video count, total views, and click-to-copy channel ID.
- **Channel Video Listing:** Collect all videos or filter across **multiple custom date ranges** using either:
  - **Uploads Playlist (`playlistItems.list`):** Low-cost scan up to ~20,000 most recent videos, complete with truncation warnings and an audit summary.
  - **Historical Search (`search.list`):** Interval-cursor-hardened search for targeted historical date windows.
  - Browse results in a 50-row paginated table and export to `.CSV`.
- **Channel Comments Extraction:** Collect comments across all channel videos or within a specific date range (`100`, `500`, or `1,000` comments per video), with pause/resume and `.CSV` / `.GEXF` export.

### 3. Batch Channels
- Paste a list of YouTube channel IDs (`UC...`) to either:
  - **Aggregate Channel Metadata:** Batches up to 50 channel IDs per API call (`1` quota unit per 50 channels).
  - **Aggregate All Channel Videos:** Consolidate video listings across multiple channels into a single dataset with progress tracking and pause support.

### 4. Batch Comments (by Video URL)
- Paste YouTube video URLs (`youtube.com/watch?v=...`, `youtu.be/...`, `youtube.com/shorts/...`) or 11-character video IDs.
- Choose `10`, `100`, or `1,000` comments per video, inspect the quota estimate, run with pause/resume support, and export to `.CSV` and `.GEXF`.

### Additional Highlights
- **Bilingual Interface (i18n):** One-click toggle between **Portuguese (PT-BR)** and **English (EN)** in the sidebar.
- **YouTube API Compliance Agreement:** Built-in compliance modal reminding researchers of YouTube API Terms of Service (30-day data refresh/deletion window, no redistribution, academic non-commercial use).
- **Researcher's Guide Modal:** Built-in step-by-step instructions for non-programmers to fork, obtain a Google Cloud API key, and run QualiTube locally.

---

## Export Formats

- **CSV (`.csv`, UTF-8 with BOM):** Ready for Excel, R, SPSS, and Python (`pandas`), with four structured exports:
  - *Comments* (`comment_id`, `video_id`, `author_name`, `author_channel_id`, `author_channel_url`, `text`, `like_count`, `published_at`, `updated_at`, `total_reply_count`)
  - *Channel Videos* (`video_id`, `title`, `description`, `published_at`, `view_count`, `like_count`, `comment_count`, `duration`, `video_url`)
  - *Batch Channel Metadata* (`canal_pesquisado`, `titulo_oficial`, `channel_id`, `handle`, `description`, `subscriber_count`, `video_count`, `view_count`, `status`, `avatar_url`)
  - *Batch Channel Videos* (`channel_title`, `channel_id`, `video_id`, `title`, `description`, `view_count`, `like_count`, `comment_count`, `published_at`, `duration`, `video_url`, `thumbnail_url`)
- **GEXF v1.2 (`.gexf`):** Directed bipartite (2-mode) interaction network connecting comment authors (`author`) to videos (`video`), weighted by comment frequency and ready to import into **Gephi**.

---

## Quick Start for Non-Programmers (Using Antigravity)

If you are a researcher and do not want to use terminal commands manually, you can set up, run, and even customize QualiTube using **Antigravity 2.0** through natural-language chat:

1. **Get the code:** Visit the [QualiTube GitHub repository](https://github.com/meneguinha/QualiTube), click **Fork** (optional, if you plan to customize and save your own version) or **Code → Download ZIP**, and extract the folder on your computer.
2. **Download Antigravity:** Download and install **Antigravity 2.0** from [antigravity.google/download](https://antigravity.google/download).
3. **Create a free YouTube Data API v3 key:** Go to the [Google Cloud Console](https://console.cloud.google.com/), create a new project, search for and enable **YouTube Data API v3**, then go to **APIs & Services → Credentials → + Create Credentials → API Key** to generate your free key (10,000 daily quota units).
4. **Open the folder in Antigravity:** Launch **Antigravity 2.0** and open the extracted `QualiTube` folder.
5. **Set up and run via chat:** In the Antigravity chat, send a plain-language prompt such as:
   - **English:**
     ```text
     I want to run QualiTube locally on my PC using my own YouTube API key. I am not a programmer. Please guide me step by step.
     ```
   - **Português:**
     ```text
     Quero rodar localmente no meu PC com minha chave de API do YouTube. Não sou programador. Me oriente no passo a passo de como fazer.
     ```
   Antigravity will install the dependencies, configure the `.env` file, start the backend and frontend for you, and can also add custom filters or new export formats whenever you ask in the chat.

> [!CAUTION]
> Never paste or save your YouTube API key directly into tracked source code files. Keep it only inside `qualitube-backend/.env` (which is ignored by Git) so your key is never exposed publicly if you share or host your code.

---

## How to Run Locally (Manual Setup)

QualiTube consists of a **Backend** (FastAPI REST API in Python) and a **Frontend** (static HTML/CSS/JS). Start the backend first.

### Prerequisites
- **Python 3.10** or higher
- A valid **YouTube Data API v3** key ([Google Cloud Console](https://console.cloud.google.com/apis/library/youtube.googleapis.com))
- A local HTTP server (e.g., VS Code **Live Server** extension or `python -m http.server`)

### Step 1 — Clone the repository

```bash
git clone https://github.com/meneguinha/QualiTube.git
cd QualiTube
```

### Step 2 — Set up and run the Backend

```bash
cd qualitube-backend
```

Create and activate a virtual environment:

**Windows (PowerShell):**
```powershell
python -m venv venv
.\venv\Scripts\activate
```

**Linux / macOS:**
```bash
python -m venv venv
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure environment variables by creating a `.env` file inside `qualitube-backend/`:

```env
YOUTUBE_API_KEY=YOUR_API_KEY_HERE
DEBUG=True
```

*(Alternatively, export `YOUTUBE_API_KEY` and `DEBUG=True` as shell environment variables.)*

> [!IMPORTANT]
> `DEBUG=True` enables CORS for local frontend origins (`localhost` and `127.0.0.1` on ports `5500`, `3000`, `5173`, `8000`, and `8080`). Without it, the browser will block API requests.

Start the backend server:

```bash
python -m app.main
```

- API base URL: `http://localhost:8000`
- Interactive Swagger UI: `http://localhost:8000/docs`

### Step 3 — Run the Frontend

Serve `qualitube-frontend/` over HTTP:
- **VS Code Live Server:** Right-click `qualitube-frontend/index.html` → *Open with Live Server* (`http://localhost:5500`).
- **Python HTTP Server:**
  ```bash
  cd qualitube-frontend
  python -m http.server 5500
  ```

When accessed via `localhost` or `127.0.0.1`, the frontend automatically connects to `http://localhost:8000`.

> [!WARNING]
> Do **not** open `index.html` directly via `file://` — browsers block `fetch()` requests from `file://` origins.

---

## Docker & Deployment

- **Backend (Docker / Hugging Face Spaces):** `qualitube-backend/Dockerfile` builds a `python:3.10-slim` image running Uvicorn on port `7860` (`CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]`).
- **Frontend (GitHub Pages):** `.github/workflows/deploy.yml` automatically deploys `./qualitube-frontend` to GitHub Pages on every push to `main`.

---

## API Endpoints Overview

| Method | Endpoint | Description | YouTube API Quota Cost |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Health check and server status | 0 units |
| `GET` | `/api/search` | Search videos by keyword, channel, and date range | 100 units / call |
| `GET` | `/api/comments` | Paginated comment threads for a video | 1 unit / call |
| `POST` | `/api/videos/details` | Video metrics in batches of up to 50 IDs | 1 unit / 50 video IDs |
| `GET` | `/api/channel` | Channel metadata & stats by name, `@handle`, or ID | 1 unit (ID/handle) or 101 units (text search) |
| `GET` | `/api/channel/playlist-items` | Paginated video IDs & dates from uploads playlist (`UU...`) | 1 unit / page |
| `GET` | `/api/channel/search-ids` | Channel video IDs & dates in a date window (`search.list`) | 100 units / page |
| `GET` | `/api/channel/videos` | Paginated channel videos with full details | 2 units / page |
| `POST` | `/api/channels/batch` | Batch channel metadata (up to 50 `UC...` IDs per call) | 1 unit / 50 channels |

---

## Architecture & Project Structure

```text
QualiTube/
├── .github/workflows/
│   └── deploy.yml                # GitHub Pages deployment for qualitube-frontend
├── qualitube-frontend/           # Static HTML/CSS/JS frontend (no build step)
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── app.js                # Volatile in-memory state & API orchestration
│       ├── export.js             # Client-side CSV & GEXF v1.2 generation
│       └── i18n.js               # PT-BR / EN translations
└── qualitube-backend/            # Stateless FastAPI REST API
    ├── Dockerfile
    ├── requirements.txt
    └── app/
        ├── main.py               # FastAPI app, CORS configuration, health check
        ├── config.py             # Environment / .env settings
        ├── api/endpoints.py      # Route definitions
        ├── schemas/responses.py  # Pydantic response & envelope models
        └── services/youtube.py   # YouTube Data API v3 integration
```

QualiTube is completely **stateless**: `YOUTUBE_API_KEY` is read exclusively on the backend, and the browser holds only volatile in-memory session state—no database or user accounts are required.

---

## Credits & Authorship

Developed by **Felipe Menegotto**:
- B.Sc. in Physics — Federal University of Rio Grande do Sul (UFRGS)
- M.Sc. in Scientific Culture — University of Lisbon
- Independent researcher focused on digital tools and methodologies for scientific research

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
