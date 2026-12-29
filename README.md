# IntelliCar

IntelliCar is a full-stack vehicle management platform for tracking vehicle records, document renewals and expenses. It also helps users discover suitable cars and nearby automotive services.

[Live Website](https://intellicar-web-rw2v.onrender.com/) | [Mobile Preview](docs/home-mobile.png)

Choose **Explore as guest** or open [the dashboard](https://intellicar-web-rw2v.onrender.com/dashboard) while signed out to try a sample garage. You can edit vehicles, add sample documents, set reminders, track expenses and compare cars without an account. Changes stay in memory until you leave the garage or reload. Guest chat uses built-in answers, the forum shows sample threads and the locator links to Google Maps.

![IntelliCar homepage](docs/home-desktop.png)

## Features

- **Digital garage:** Manage multiple vehicles and monitor upcoming renewals.
- **Document vault:** Store insurance documents and extract expiry dates from images using OCR, with manual review before saving.
- **Reminders:** Track renewal deadlines and receive email alerts when configured.
- **Car recommendations:** Find and compare vehicles by budget, seating, fuel type and driving preferences using an illustrative car catalogue.
- **Expense tracker:** Record vehicle expenses and view spending totals in INR.
- **Nearby services:** Find transport offices, emissions testing centres and service centres.
- **IntelliBot and community:** Ask vehicle-related questions and participate in discussions.

## Tech Stack

- **Frontend:** React.js, Vite, Redux Toolkit, Tailwind CSS, Recharts
- **Backend:** Node.js, Express.js, MongoDB, Mongoose, JWT, Socket.IO
- **AI service:** Python, FastAPI, scikit-learn, Tesseract OCR
- **Hosting:** Render

## Project Structure

```text
IntelliCar/
├── frontend/    # React application
├── backend/     # REST API, authentication and reminders
├── ai-service/  # Car recommendations, OCR and chatbot
├── docs/        # Screenshots and audit notes
└── render.yaml  # Render deployment configuration
```

## Local Setup

Prerequisites: Git, Node.js 24 and Python 3.12. Install Tesseract with English language data for automatic expiry-date extraction from images.

Clone the repository and install the Node.js dependencies:

```bash
git clone https://github.com/satyamkumar052/IntelliCar.git
cd IntelliCar
npm ci --prefix backend
npm ci --prefix frontend
```

On Windows PowerShell, use `npm.cmd` if `npm` is blocked.

Set up the Python service and build the recommendation index:

**Windows PowerShell**

```powershell
py -3.12 -m venv ai-service/.venv
.\ai-service\.venv\Scripts\python.exe -m pip install -r ai-service/requirements.txt
.\ai-service\.venv\Scripts\python.exe ai-service/train_model.py
```

**macOS / Linux**

```bash
python3.12 -m venv ai-service/.venv
ai-service/.venv/bin/python -m pip install -r ai-service/requirements.txt
ai-service/.venv/bin/python ai-service/train_model.py
```

Start the services in three separate terminals from the repository root:

| Service | Command |
| --- | --- |
| AI (Windows) | `.\ai-service\.venv\Scripts\python.exe ai-service/main.py` |
| AI (macOS / Linux) | `ai-service/.venv/bin/python ai-service/main.py` |
| Backend | `npm run local --prefix backend` |
| Frontend | `npm run dev --prefix frontend -- --host 127.0.0.1 --strictPort` |

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/).

Local mode downloads and starts MongoDB automatically on the first run. Email and Gemini are disabled in this mode. To use your own database, copy [`.env.example`](.env.example) to `backend/.env`, set `MONGODB_URI` and `JWT_SECRET`, and run `npm run dev --prefix backend`. SMTP and Gemini settings are optional.

## Deployment

The [Render Blueprint](render.yaml) configures the frontend, Node.js API and Python service. Set `MONGODB_URI` during deployment. Free web services may take time to wake up and may miss scheduled reminder runs while asleep. See the [release checklist](docs/audit.md) before publishing an upgrade.
