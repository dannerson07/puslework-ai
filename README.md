# PulseWorks-AI

PulseWorks-AI is a MERN-stack team and work management application. It helps teams organize work and includes AI-assisted PDF document search and question answering.

## Live application

[Open PulseWorks-AI](https://puslework-ai-frontend.vercel.app)

## Features

- User registration, login, logout, and cookie-based authentication.
- Role-aware access for administrators, managers, and employees.
- Team creation and membership management.
- Task and project management, dashboard summaries, and activity updates.
- PDF uploads attached to a selected Team.
- Team-scoped document listing and deletion.
- Ask questions about uploaded PDFs and receive answers with source references.
- Automated backend tests and CI checks.

## Technology

- **Frontend:** React, Vite, Tailwind CSS, React Router, Axios
- **Backend:** Node.js, Express, Mongoose
- **Database:** MongoDB Atlas
- **AI:** Google Gemini for text generation and embeddings
- **Vector search:** Pinecone
- **File storage:** Cloudinary
- **Testing:** Jest, Supertest, MongoDB Memory Server
- **CI/security:** GitHub Actions and Snyk

## Repository layout

```text
backend/
  config/       Database, AI, Cloudinary, Pinecone, and security configuration
  controllers/  HTTP request handlers
  middleware/   Authentication, authorization, upload, and error handling
  models/       MongoDB/Mongoose models
  routes/       Express API routes
  scripts/      Maintenance and setup scripts
  services/     AI, vector search, and other service integrations
  tests/        Jest and Supertest tests
  utils/        Shared processing helpers
frontend/
  src/
    components/ Reusable UI, including Team document tools
    pages/      Application pages
    services/   Frontend API service functions
    lib/        API, backend URL, and shared utilities
.github/
  workflows/   CI and security scanning
```

## Requirements

- Node.js 24 (the CI workflow uses Node.js 24)
- npm
- A MongoDB Atlas database
- Google Gemini API credentials
- A Pinecone account and a 3072-dimension dense-vector index
- Cloudinary credentials

## Run locally

### 1. Install dependencies

```powershell
cd backend
npm ci

cd ..\frontend
npm ci
```

### 2. Configure the backend

Create `backend/.env` with the following values:

```env
PORT=5000
MONGODB_URI=your-mongodb-atlas-connection-string
JWT_SECRET=replace-with-a-random-secret-at-least-32-characters-long
JWT_TTL_SECONDS=3600
FRONTEND_ORIGIN=http://localhost:5173
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash
PINECONE_API_KEY=your-pinecone-api-key
PINECONE_INDEX_NAME=pulsework-documents
CLOUDINARY_CLOUD_NAME=your-cloudinary-cloud-name
CLOUDINARY_API_KEY=your-cloudinary-api-key
CLOUDINARY_API_SECRET=your-cloudinary-api-secret
```

Keep `.env` private; it is ignored by Git. Never commit API keys, database
connection strings, JWT secrets, or Cloudinary credentials.

`GEMINI_MODEL`, `JWT_TTL_SECONDS`, `PORT`, and `FRONTEND_ORIGIN` have defaults
in the application. Set `FRONTEND_ORIGIN` to the frontend origin used by your
browser. `ATLAS_DNS_SERVERS` is an optional troubleshooting override; leave it
unset unless the deployment host has an Atlas DNS-resolution problem.

The Pinecone index must use dense vectors with **3072 dimensions** and cosine
similarity to match the Gemini embedding configuration. To create the index
using the provided script, set `PINECONE_API_KEY` and
`PINECONE_INDEX_NAME`, then run:

```powershell
cd backend
node --env-file=.env scripts/createPineconeIndex.js
```

### 3. Configure the frontend

Create `frontend/.env` and set the backend **origin** (do not append `/api`):

```env
VITE_API_BASE_URL=http://localhost:5000
```

The production frontend requires `VITE_API_BASE_URL` to be set to the HTTPS
origin of the deployed backend. Configure it as a build-time environment
variable in the frontend hosting provider (for example, Vercel).

### 4. Start the application

In one terminal:

```powershell
cd backend
npm run dev
```

In a second terminal:

```powershell
cd frontend
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

## Document workflow

1. Sign in and open a Team you lead or belong to.
2. Upload a text-based PDF (maximum 10 MB).
3. The backend extracts PDF text, creates Gemini embeddings, uploads the
   original PDF to Cloudinary, indexes text chunks in Pinecone, and stores
   document metadata in MongoDB.
4. Ask a question from the Team's document panel. Search is filtered to the
   authorized Team, and the response includes source document and excerpt
   references.
5. Delete a document from the same panel to remove its metadata and associated
   stored content.

Scanned/image-only PDFs may not contain extractable text and therefore cannot
be searched without OCR.

## Tests and build

Run all backend Jest tests:

```powershell
cd backend
npm test
```

The tests use MongoDB Memory Server and mock Gemini, Pinecone, and Cloudinary
operations so they do not require live service credentials or make billable
external requests.

Build the frontend:

```powershell
cd frontend
npm run build
```

Check dependency advisories for either application:

```powershell
cd backend
npm audit

cd ..\frontend
npm audit
```

Review audit findings before applying dependency updates; rerun the tests and
frontend build after any updates.

## CI

GitHub Actions runs on pushes and pull requests. The workflow:

- Installs backend dependencies and runs the Jest suite.
- Installs frontend dependencies and runs the production build.
- Runs Snyk scans for the backend and frontend with a high-severity threshold.

The Snyk job requires `SNYK_TOKEN` configured as a GitHub Actions secret.
The frontend build also uses the `VITE_API_BASE_URL` Actions variable.

## Deployment notes

- Set all backend secrets and service credentials in the backend hosting
  provider's environment settings, not in source files.
- Set `FRONTEND_ORIGIN` to the deployed frontend origin so browser requests
  using authentication cookies are allowed.
- Set the frontend's `VITE_API_BASE_URL` to the deployed backend HTTPS origin.
- Set the appropriate secure cookie and HTTPS settings in production.
- Usually leave `ATLAS_DNS_SERVERS` unset in deployment and use the host's DNS
  resolver. Configure an override only if the host cannot resolve Atlas and
  the chosen resolver is reachable from that host.

## Repository

[GitHub repository](https://github.com/dannerson07/puslework-ai)
