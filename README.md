# IntelliCar

**[Open the live app](https://intellicarr.onrender.com/)** · [Mobile preview](docs/home-mobile.png) · [Quick start](#quick-start) · [Configuration](#configuration) · [Tests](#tests) · [Deployment](#deployment)

IntelliCar helps drivers in India keep track of their vehicles, renewal dates and expenses. Add a car, upload its insurance policy and confirm the expiry date. The dashboard shows when renewal is due and lets you resolve the reminder once you’ve renewed.

[![IntelliCar desktop homepage with a silver coupe and links to the product walkthrough and registration](docs/home-desktop.png)](https://intellicarr.onrender.com/)

## Features

| Area | What you can do |
| --- | --- |
| Garage and dashboard | Manage multiple vehicles, check document status and review upcoming renewals. |
| Document vault | Upload a JPEG, PNG or PDF up to 5 MB, view it privately and correct dates after scanning. |
| Reminders | Schedule your own alerts or let IntelliCar flag documents due within 30 days. |
| Expenses | Record payments in INR and see totals for completed payments. The tracker records expenses without transferring money. |
| Car matching | Compare up to five cars by budget, fuel, seating and intended use. |
| Local services | Search for transport offices, emissions testing centres, service centres and car washes by area or PIN code. |
| Chat and community | Ask IntelliBot a question in a private thread or start a discussion with other signed-in drivers. |

### How car matching works

Each matching preference contributes 25 points. A score of 75 means three of your four preferences matched. IntelliCar breaks ties by nearest-neighbour distance and then price.

The [catalogue](ai-service/data/cars_dataset.csv) contains 50 sample vehicles. Prices and ratings are illustrative. The index excludes the [synthetic dataset](ai-service/data/synthetic_cars.csv). If the matching service is unavailable, the browser applies the same scoring rules to a bundled copy and labels the result. After changing the catalogue, run `train_model.py` in a full checkout, include the regenerated [browser catalogue](frontend/src/carCatalog.json) in your commit and restart the AI service.

## Quick start

Use **Node.js 24** with npm, **Python 3.12** and **Git**. Local mode starts its own MongoDB instance. You can run it without a database account, an environment file or API keys.

```sh
git clone https://github.com/satyamkumar052/IntelliCar.git
cd IntelliCar
```

### 1. Install dependencies and build the catalogue index

Run these commands from the repository root.

**Windows PowerShell**

```powershell
npm.cmd ci --prefix backend
npm.cmd ci --prefix frontend
py -3.12 -m venv ai-service/.venv
.\ai-service\.venv\Scripts\python.exe -m pip install -r ai-service/requirements.txt
.\ai-service\.venv\Scripts\python.exe ai-service/train_model.py
```

**macOS and Linux**

```sh
npm ci --prefix backend
npm ci --prefix frontend
python3.12 -m venv ai-service/.venv
ai-service/.venv/bin/python -m pip install -r ai-service/requirements.txt
ai-service/.venv/bin/python ai-service/train_model.py
```

The index builder writes `ai-service/trained/catalog.joblib`. For automatic date extraction from images, install Tesseract with English language data and add it to `PATH`. The [AI Dockerfile](ai-service/Dockerfile) includes both. You can always enter dates manually, including for PDFs.

### 2. Start the three services

Open three terminals in the repository root. Keep each process running.

| Terminal | Windows PowerShell | macOS and Linux |
| --- | --- | --- |
| 1. AI service | `.\ai-service\.venv\Scripts\python.exe ai-service/main.py` | `ai-service/.venv/bin/python ai-service/main.py` |
| 2. API and database | `npm.cmd run local --prefix backend` | `npm run local --prefix backend` |
| 3. Web app | `npm.cmd run dev --prefix frontend -- --host 127.0.0.1 --strictPort` | `npm run dev --prefix frontend -- --host 127.0.0.1 --strictPort` |

Open **[IntelliCar locally](http://127.0.0.1:5173/)**. Choose **View demo** for a walkthrough or register a test account and add a vehicle under **My cars**.

On first launch, the API downloads MongoDB 7.0.24. To reuse a compatible local binary, set `MONGOMS_SYSTEM_BINARY` to the full path of `mongod`. Local records and uploads persist under `backend/.local/`. Restarting the API signs users out. Local mode disables email delivery and Gemini. Use test records only.

### 3. Check service health

| Component | Implementation | Local check |
| --- | --- | --- |
| [Web app](frontend/) | React, Vite, Redux Toolkit, Tailwind CSS | [Homepage](http://127.0.0.1:5173/) |
| [API](backend/) | Express, MongoDB, Mongoose, Socket.IO | [Database readiness](http://127.0.0.1:5000/api/health) |
| [AI service](ai-service/) | FastAPI, scikit-learn, Tesseract | [Index readiness](http://127.0.0.1:8000/api/health) · [API reference](http://127.0.0.1:8000/docs) |

Vite forwards `/api` and `/socket.io` to Express. Express handles authentication, database access and file storage, and calls FastAPI for recommendations, scanning and local chat.

## Configuration

To use your own database or enable email and Gemini, copy [`.env.example`](.env.example) to `backend/.env`. Set the required values, stop the local API and run `npm run dev --prefix backend` from the repository root. On Windows, use `npm.cmd` in place of `npm`.

| Backend variable | Purpose |
| --- | --- |
| `MONGODB_URI`, `JWT_SECRET` | Required. Supply the MongoDB connection string and a private, randomly generated signing secret. |
| `HOST`, `PORT`, `CLIENT_ORIGIN` | Set the listen address, port and comma-separated list of permitted frontend origins. The API defaults to port 5000. |
| `AI_SERVICE_URL` | Base URL of the private Python service, normally `http://127.0.0.1:8000`. |
| `UPLOAD_DIR` | Private, persistent directory for vehicle documents. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Connect an SMTP account for reminder emails. Use `FROM_NAME` and `FROM_EMAIL` to customise the sender. |
| `GENAI_API_KEY` | Enable Gemini for chat. This sends recent conversation content to the provider. Leave unset to use local guidance. |
| `GEOCODER_URL`, `GEOCODER_AGENT` | Configure the location search provider and contact identifier. The default provider is OpenStreetMap Nominatim. |

The reminder job runs daily at **09:00 India Standard Time**. With SMTP configured, it attempts renewal emails 30, 15, 7 and 1 day before expiry. It checks manual reminders on the first daily run on or after their due date.

## Tests

Run the following commands from the repository root after installation. On macOS or Linux, use `npm` and set the environment variable with `export TEST_AI_URL=http://127.0.0.1:8000`.

```powershell
npm.cmd test --prefix backend
npm.cmd run lint --prefix frontend
npm.cmd exec --prefix frontend -- playwright install chromium --only-shell
$env:TEST_AI_URL = "http://127.0.0.1:8000"
npm.cmd test --prefix frontend
npm.cmd run build --prefix frontend
```

Run the Python suite from inside `ai-service` so it can import the service modules. On macOS or Linux, use `cd ai-service` and `.venv/bin/python`.

```powershell
Set-Location ai-service
.\.venv\Scripts\python.exe -B -m unittest discover -s tests -v
```

The browser suite starts a temporary app on port 5183 and exercises desktop and mobile workflows. Keep the AI service running for the recommendation and chat checks, or omit `TEST_AI_URL` to skip those checks. The API and browser tests use disposable databases and uploads. The tests simulate email delivery and Tesseract output.

## Deployment

Deploy the AI service and API before the frontend. For the existing Render setup, use `VITE_API_URL=https://intellicar.onrender.com/api` on the frontend and `CLIENT_ORIGIN=https://intellicarr.onrender.com` on the API.

Confirm that `GET /api/health` returns HTTP 200 and the two authenticated routes `GET /api/documents` and `POST /api/recommend` return HTTP 401 without a token. A 404 on these routes means the frontend is reaching an incompatible API. The dashboard can read older per-car document lists during an upgrade.

1. Run `npm run build --prefix frontend` and serve `frontend/dist` over HTTPS. Route client-side paths to `index.html`. Forward `/api` and `/socket.io` to Express, including WebSocket upgrades.
2. If the API has its own origin, set `VITE_API_URL` in `frontend/.env` to the full API URL ending in `/api` **before building**. Add the web app’s origin to `CLIENT_ORIGIN`. Keep secrets out of frontend variables.
3. Start the configured API with `npm start --prefix backend`. Keep it running for scheduled reminders. Restrict FastAPI to the private network and check both health endpoints.
4. Back up MongoDB and the upload volume together. Serve documents only through the authenticated `GET /api/documents/:id/file` route. Multiple API instances need shared storage, shared rate limits and caching, and a Socket.IO adapter.

### Before upgrading or publishing

- Check previously tracked uploads and error logs for sensitive data, including in Git history. Review the [audit and release checklist](docs/audit.md).
- Verify legacy expiry dates against original documents. Earlier versions could assign a one-year expiry after an unsuccessful scan.
- Establish ownership before migrating older chat threads. Check email addresses that differ only by case and review existing registration numbers before normalising records.
- Legacy files under `/uploads/` can use the protected route when the filename is supported. Migrate external file URLs separately.
