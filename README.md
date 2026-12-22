# IntelliCar

**[Open the live app](https://intellicar-web-rw2v.onrender.com/)** · [Mobile preview](docs/home-mobile.png) · [Quick start](#quick-start) · [Configuration](#configuration) · [Tests](#tests) · [Deployment](#deployment)

IntelliCar helps drivers in India keep track of their vehicles, renewal dates and expenses. Add a car, upload its insurance policy and confirm the expiry date. The dashboard shows when renewal is due and lets you resolve the reminder once you’ve renewed.

[![IntelliCar desktop homepage with a silver coupe and links to the product walkthrough and registration](docs/home-desktop.png)](https://intellicar-web-rw2v.onrender.com/)

## Features

| Area | What you can do |
| --- | --- |
| Garage and dashboard | Manage multiple vehicles, check document status and review upcoming renewals. |
| Document vault | Upload a JPEG, PNG or PDF up to 5 MB, view it privately and correct dates after scanning. |
| Reminders | Schedule your own alerts or let IntelliCar flag documents due within 30 days. |
| Expenses | Record payments in INR and see totals for completed payments. The tracker records expenses without transferring money. |
| Car matching | Filter 130 sample variants, compare up to three side by side and estimate monthly payments. |
| Local services | Search for transport offices, emissions testing centres, service centres and car washes by area or PIN code. |
| Chat and community | Ask IntelliBot a question in a private thread or start a discussion with other signed-in drivers. |

### How car matching works

Choose a maximum price in lakhs and a minimum seat count. Optionally narrow by driving need, fuel, body style, gearbox and brand. Quick picks update in the browser. **Generate Matches** requests the full ranked list from the Python service. If the service is unavailable, the browser applies the same rules to its bundled catalogue and labels the result.

Only cars meeting all selected filters appear. A driving need can match either use recorded for a vehicle. Primary uses rank first, followed by nearest-neighbour distance for seat count and budget band (up to ₹8 lakh, over ₹8 lakh through ₹15 lakh, above ₹15 lakh). Lower price breaks ties. The earlier range-based API remains available for older clients.

The [catalogue](ai-service/data/cars_dataset.csv) covers 16 brands. Each row represents one sample configuration. Model references include [Maruti Suzuki](https://www.marutisuzuki.com/arena), [Hyundai](https://www.hyundai.com/in/en/find-a-car), [Mahindra](https://auto.mahindra.com/), [Toyota](https://www.toyotabharat.com/index.html) and [MG](https://www.mgmotor.co.in/). Prices, use categories and configurations are illustrative. Some models are from previous years. Confirm current availability and specifications with the dealer. The comparison tool estimates fixed monthly payments from a sample price, down payment, annual interest rate and term. It excludes taxes, fees and insurance.

After changing the catalogue, run `train_model.py` in a full checkout, include the regenerated [browser catalogue](frontend/src/carCatalog.json) in your commit and restart the AI service. The index excludes the [synthetic dataset](ai-service/data/synthetic_cars.csv). Original sample ratings are retained only for older clients.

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
| `UPLOAD_DIR` | Private, writable directory for temporary uploads and any legacy files. New documents are stored in MongoDB. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Connect an SMTP account for reminder emails. Use `FROM_NAME` and `FROM_EMAIL` to customise the sender. |
| `GENAI_API_KEY` | Enable [Gemini Helium](https://aistudio.google.com/docs/models/gemini-helium) for IntelliBot. The Node API sends Google the current question and up to 11 previous question and answer pairs. Leave unset to use the Python service's built-in guidance. |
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

### Moving to a new Render workspace

[Render requires recreating services across workspaces](https://render.com/docs/faq#can-i-transfer-existing-services-from-one-workspace-to-another). The [Blueprint](render.yaml) defines a static site (`intellicar-web`) and two free web services (`intellicar-api` and `intellicar-ai`) in Oregon. It uses Render's assigned URLs to connect the services, including the browser API path and the API's allowed frontend origin.

1. Back up MongoDB and any remaining legacy files. Review the release checklist below before publishing the deployment branch. Keep the original services available during the move.
2. When ready, open the **destination** workspace in Render and choose **New → Blueprint**. Select the repository and branch containing `render.yaml`. Verify that the plan creates three new services and leaves existing services alone.
3. Enter the existing `MONGODB_URI` directly in Render to keep users and records. If the Blueprint was approved without it, add the variable on the API service's **Environment** page and choose **Save, rebuild, and deploy**. Check that the database accepts connections from the new API service. Render generates a new `JWT_SECRET`, so users sign in again. For Gemini Helium, set `GENAI_API_KEY` only on the Node API service and choose **Save and deploy**. Configure email separately if used.
4. Check both `/api/health` endpoints, reload `/documents` directly, and test login, a saved vehicle, an image upload and preview, and an AI request. Confirm the browser sends API requests to the new hostname. Update the public links before retiring the original services.

[Free Render web services](https://render.com/docs/free) can sleep and cannot receive private-network traffic. The Blueprint therefore uses the public HTTPS address of the AI service. For a private production deployment, use a private service and its internal address. Free instances can also miss scheduled reminder runs while asleep.

### Manual setup

Deploy the AI service and API before the frontend. For the current Render deployment, use `VITE_API_URL=https://intellicar-api-rw2v.onrender.com/api` on the frontend and `CLIENT_ORIGIN=https://intellicar-web-rw2v.onrender.com` on the API. The Blueprint configures both automatically. Without `CLIENT_ORIGIN`, a hosted API allows no cross-origin browser clients.

Confirm that `GET /api/health` returns HTTP 200. Without a token, `GET /api/documents`, `GET /api/documents/000000000000000000000000/file` and `POST /api/recommend` should return HTTP 401. A 404 on these routes means the frontend is reaching an incompatible API.

The frontend contacts the API once on startup, using the session check for signed-in drivers. After two seconds of waiting, it shows a connection notice while the app remains usable. The default request timeout is 90 seconds to allow for [Render startup after inactivity](https://render.com/docs/free#spinning-down-on-idle).

1. Run `npm run build --prefix frontend` and serve `frontend/dist` over HTTPS. Route client-side paths to `index.html`. Forward `/api` and `/socket.io` to Express, including WebSocket upgrades.
2. If the API has its own origin, set `VITE_API_URL` in `frontend/.env` to the full API URL ending in `/api` **before building**. Add the web app’s origin to `CLIENT_ORIGIN`. Keep secrets out of frontend variables.
3. Start the configured API with `npm start --prefix backend`. Keep it running for scheduled reminders. Restrict FastAPI to the private network and check both health endpoints.
4. Back up MongoDB and monitor storage usage. Each new document includes up to 5 MB of binary data. Serve files through the authenticated `GET /api/documents/:id/file` route. Multiple API instances need shared rate limits and caching, and a Socket.IO adapter.

### Before upgrading or publishing

- Check previously tracked uploads and error logs for sensitive data, including in Git history. Review the [audit and release checklist](docs/audit.md).
- Verify legacy expiry dates against original documents. Earlier versions could assign a one-year expiry after an unsuccessful scan.
- Establish ownership before migrating older chat threads. Check email addresses that differ only by case and review existing registration numbers before normalising records.
- Back up legacy files before redeploying. Keep these files in a persistent `UPLOAD_DIR` shared by all API instances, or upload new copies through the updated API. [Render free services discard local files](https://render.com/docs/free#local-files-lost-on-redeploy) when they stop or restart. A database record alone cannot recover a lost legacy file.
- During an upgrade, the viewer can read a local `/uploads/` path returned by the older API if its preview route is missing. The updated API keeps those paths private. Migrate external file URLs separately.
