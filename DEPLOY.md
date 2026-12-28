# CerealBox AI Studio deployment

## Local setup in PowerShell

Install Node.js 22+ and use a running MongoDB instance or a MongoDB Atlas cluster. From the folder containing this guide:

```powershell
npm ci --prefix server
npm ci --prefix client
Copy-Item server/.env.example server/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated key into `WORKSPACE_ACCESS_KEY` in `server/.env`. Fill in the MongoDB connection string as `MONGODB_URI`. The example points to a local MongoDB instance. Supply `GEMINI_API_KEY` and `GEMINI_MODEL` (the text model ID enabled for your key). For OpenAI, use `AI_MODE=openai` and set `OPENAI_API_KEY`. Leave these values on the server. Do not commit `server/.env`.

Start each command in its own terminal from the project root.

```powershell
npm start --prefix server
npm run dev --prefix client
```

Open the Vite URL, enter your access key once per browser session, and create a campaign. If Vite selects a port other than 5173, update `CLIENT_ORIGIN` in the server environment to match.

## MongoDB Atlas and Render

1. Create an Atlas cluster and database user with read/write access to the studio database. Copy the Node.js connection string and set its database name to `cerealbox_studio`. URL-encode special characters in the database password.
2. Push the contents of `cerealbox-ai-studio` to GitHub. The repo root must contain `client/` and `server/`. The server reads the shared analytics code from `client/src/analytics.mjs`.
3. Connect that repo to a Render Node Web Service. Use the repo root, build command `npm ci --prefix server`, start command `npm start --prefix server`, and health check path `/api/health`.
4. In Atlas Network Access, add the Render service's outbound IP ranges. For local development against Atlas, also allow your current public IP. See [Atlas connection prerequisites](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) and [Render outbound IPs](https://render.com/docs/outbound-ip-addresses).
5. Add the environment variables below in Render. Set the workspace access key to a generated secret of at least 24 characters. The same key is used when signing in. This app uses one shared workspace. Anyone holding the key can see and modify its contents.

| Render variable | Value |
| --- | --- |
| `NODE_VERSION` | `22` or newer |
| `MONGODB_URI` | Atlas database connection string |
| `WORKSPACE_ACCESS_KEY` | Generated access key |
| `CLIENT_ORIGIN` | Your Vercel site origin, with no trailing slash |
| `AI_MODE` | `gemini` |
| `GEMINI_API_KEY` | Your Gemini key |
| `GEMINI_MODEL` | Text model ID enabled for your Gemini project, for example `gemini-2.5-flash` |
| `GEMINI_FALLBACK_MODEL` | Optional backup model used when the main one is busy. Defaults to `gemini-3.5-flash-lite`; set it to an empty value to turn the backup off |

Visit the Render URL with `/api/health` appended. Expect HTTP 200 and JSON with `status: "ok"` and the provider name.

## Vercel

Keep the Vercel project settings that already deploy this repo. For a new Vercel project, set Root Directory to `client` and the framework to Vite. The client build needs nothing outside the `client` folder. Set only `VITE_API_BASE` to the Render service URL followed by `/api`, for example `https://cerealbox-ai-api.onrender.com/api` if that is where you deployed this version. Redeploy Vercel after changing it. Verify the Vercel URL matches Render's `CLIENT_ORIGIN`.

## Verify persistence

1. Sign in, create your campaign, generate ideas, pick a concept, and generate copy.
2. Open Script Writer, draft and approve a script, then refresh. Select the same campaign and check that its output and script are still available.
3. In Toast Analytics, upload a JSON array with one object per client, ad and reporting date. Object fields are `client`, `ad`, `date` (YYYY-MM-DD), `spend`, `impressions`, `clicks`, `conversions`, and `revenue`. Supply numeric metrics and use USD for spend and revenue. Reimporting a matching client, ad and date updates that row. An upload supports up to 2,000 rows.
4. If your figures trigger a recommendation, record a decision in Ads Agent, refresh, and confirm it persists.

For a recruiter, use a separate portfolio database with your own shareable campaigns and reports. The access key gives access to the whole workspace.
