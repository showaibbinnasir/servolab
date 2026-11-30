# Servolab — robotics learning platform

Step-by-step robot build guides for **the exact components a learner owns**.
A learner picks a project (e.g. *Soccer Robot*), chooses their board, motor driver, motors, etc.,
and gets the guide written for that combination. If none exists, they request it.

```
servolab/
├── server/   Express 5 + Mongoose 9 REST API      → http://localhost:4000
└── client/   Next.js 16 (App Router) + Tailwind 4  → http://localhost:3000
```

---

## 1. What's inside

**Public site**
- **Home:** search ("uno l298n soccer"), projects, latest guides, request call-to-action.
- **Project page with a part picker:** one slot per part type (Microcontroller, Motor driver, Motors, Wireless, Battery…).
  - Each part shows how many builds use it.
  - Results update instantly: **exact builds** first, then **close alternatives** ("uses 1 of your 2 parts · differs on Arduino Nano").
  - If there's no exact build, a **request form** appears with the chosen parts already filled in.
  - The selection is kept in the URL, so it can be shared.
- **Guide page:**
  - Parts list (bill of materials) and tools.
  - Numbered steps with "Mark as done". Progress is saved in the browser, and the table of contents shows it.
  - Syntax-highlighted code with copy buttons, plus images, videos and YouTube embeds.
  - **Common problems & fixes** (FAQ), a "Did this work?" vote, and other part combinations for the same robot.
  - SEO metadata plus HowTo/FAQ structured data.
- **All guides:** search (each word can match a title, tag, part name/alias or project) with project, difficulty and sort filters.
- **Request a guide:** choose a project (or describe a new one) and any parts.
  - Identical requests are merged into **votes**, so the most-wanted build is obvious.
  - Includes a "most wanted" list, a honeypot field against spam bots, and rate limiting.
- Sitemap, robots.txt, mobile layout, keyboard and screen-reader friendly markup.

**Admin panel** (`/admin`)
- **Dashboard:** counts, most-wanted requests, recently edited guides, most viewed guides with worked/stuck votes.
- **Guides:**
  - Rich text editor (TipTap) for the intro, every step and every FAQ answer.
  - Editor tools: headings, bold/italic/underline/strike, links, lists, quotes, **code blocks with a language picker** (Arduino, C/C++, Python, JS, Shell…), tables (add/remove rows and columns), alignment, dividers, undo/redo.
  - **Image and video upload to Cloudinary** with a progress bar. You can also paste or drag an image straight into the editor, add an image by URL, or embed YouTube.
  - Steps can be added, reordered, collapsed and deleted. Same for FAQs.
  - Part picker with quantity and notes. It also shows which part-picker slots this guide covers.
  - Cover image, difficulty, build time, cost, tools, tags, author, featured flag.
  - SEO title/description with a Google preview and character counters.
  - Draft / Publish / Unpublish, **preview drafts** exactly as they'll look, Ctrl/⌘+S to save, and a warning before leaving with unsaved changes.
  - **Duplicate as variant:** copy an existing guide and swap the parts. This is the fastest way to write the "Arduino Nano version" of a build.
- **Projects:** title, summary, difficulty, cover, and the **part-picker slots** (each slot = one component category).
- **Components:** the parts catalog, with category, other names for search (`uno`, `l298`), description, specs and photo.
- **Requests:** sorted by votes, with each requester's name, email and message.
  - Set the status (open → planned → in-progress → done / declined) and keep private notes.
  - **"Write guide"** opens a new draft with the project and parts filled in. Publishing it marks the request as done.
- Public pages refresh as soon as you save (on-demand revalidation). Otherwise they're cached for speed.

---

## 2. Setup (about 10 minutes)

### Requirements
- Node.js 20 or newer
- A MongoDB database: the free **MongoDB Atlas** M0 cluster is fine, or MongoDB on your machine
- A free **Cloudinary** account (for images and videos)

### MongoDB Atlas (free)
1. Create a free cluster at <https://www.mongodb.com/cloud/atlas>.
2. In **Database Access**, add a user. In **Network Access**, allow your IP (or `0.0.0.0/0` while developing).
3. Click **Connect → Drivers** and copy the connection string. Add a database name before the `?`:
   `mongodb+srv://USER:PASS@cluster0.xxxx.mongodb.net/servolab?retryWrites=true&w=majority`

### Cloudinary (free)
Open Dashboard → **API Keys**. Copy the *Cloud name*, *API key* and *API secret*.
No upload preset is needed, because uploads are signed by the API.

### Configure
```bash
cp server/.env.example server/.env     # fill in MONGODB_URI, JWT_SECRET, ADMIN_*, CLOUDINARY_*
cp client/.env.example client/.env.local
```
To make a JWT secret, run `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

### Install, seed, run
```bash
npm run install:all
npm run seed          # starter catalog + Soccer Robot project + 2 complete guides + 1 sample request
npm run dev           # API on :4000 and site on :3000
```
Open <http://localhost:3000>. The admin panel is at <http://localhost:3000/admin>, using the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env`.
The first admin account is created automatically on first start.

`npm run seed -- --force` (inside `server/`) wipes content (not admins) and reseeds.

---

## 3. How the content model works

```
Component  (Arduino UNO R3 · category: microcontroller)
Project    (Soccer Robot) ── slots: Microcontroller→microcontroller, Motor driver→motor-driver, …
Guide      (one build of a Project) ── components: [{component, quantity, note}], intro, steps[], faqs[]
Request    (project + components wanted) ── votes, requesters[], status
```

- **Matching:** a guide is an *exact* match when it uses every part the learner picked. Slots left empty mean "any".
  Guides that share some of the parts are listed as *close alternatives*, ranked by overlap.
- **Writing a new variant:** go to Guides, click ⧉ *Duplicate* on the closest guide, change the parts in the sidebar, and edit the steps that differ.
- **New part type** (e.g. servos): add components with the right category, then add a slot for that category to the project.
  The categories are listed in `server/src/models/Component.js`.

---

## 4. API overview

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/api/projects`, `/api/projects/:slug` | public | projects; slug view includes slot options + build counts |
| GET | `/api/guides?q=&project=&components=&difficulty=&tag=&sort=&page=` | public | search/list |
| GET | `/api/guides/match?project=&components=id,id` | public | exact + close builds for chosen parts |
| GET | `/api/guides/:slug` | public | guide + other variants + related |
| POST | `/api/guides/:slug/view`, `/helpful` | public | counters (rate limited) |
| POST | `/api/requests` · GET `/api/requests/popular` | public | create/merge a request · most wanted |
| GET | `/api/components`, `/api/components/:slug` | public | catalog |
| POST | `/api/auth/login` · `/logout` · GET `/me` · POST `/password` | admin | httpOnly cookie session |
| CRUD | `/api/admin/guides` (+ `POST /:id/duplicate`) | admin | guides |
| CRUD | `/api/projects`, `/api/components`, `/api/requests` | admin | catalog & requests |
| POST | `/api/uploads/signature` · DELETE `/api/uploads` | admin | signed direct-to-Cloudinary upload |
| GET | `/api/admin/stats` | admin | dashboard |

All HTML from the editor is sanitized on the server before it's stored, using a whitelist that allows only YouTube/Vimeo iframes and https images and videos.

---

## 5. Deploying (Vercel — both parts)

Two Vercel projects from the same GitHub repo:

| Project | Root Directory | Environment variables |
|---|---|---|
| `servolab-api` | `server` | `MONGODB_URI`, `JWT_SECRET`, `PROXY_SECRET`, `CLIENT_ORIGIN`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| `servolab-web` | `client` | `API_URL` (the API's URL), `NEXT_PUBLIC_SITE_URL` (the site's URL), `PROXY_SECRET` (same value as the API) |

- **How the API runs on Vercel:** Vercel detects Express in `server/src/app.js` and runs its default export as one serverless function. It connects to MongoDB on the first request and reuses the connection. Don't set `NODE_ENV`; Vercel sets it to `production`.
- **MongoDB Atlas:** Vercel's servers don't have fixed IP addresses, so in Atlas go to **Network Access** and allow `0.0.0.0/0`.
- **How the site talks to the API:** the browser only talks to the site, and `/api/*` is forwarded to the API. Login cookies therefore stay first-party, and you don't need CORS settings.
- **Rate limits:** the site adds the visitor's IP plus `PROXY_SECRET` to each forwarded request, so rate limits apply per visitor.
- **After the first deploy of each project:** set `CLIENT_ORIGIN` / `NEXT_PUBLIC_SITE_URL` / `API_URL` to the real URLs, then redeploy.
- **Custom domain later:** add it under the web project → Settings → Domains, then update `NEXT_PUBLIC_SITE_URL` and `CLIENT_ORIGIN`.
- **Upload limits:** Cloudinary's free plan allows 10 MB per image and 100 MB per video. The upload button checks these limits before uploading.
- **Reset the admin password:** `npm --prefix server run reset-admin` sets it to the `ADMIN_PASSWORD` in your local `server/.env`. Make sure `MONGODB_URI` there points at the production database.

## 6. Good next steps
- Email learners when their requested guide goes live. Requester emails are already stored. Add Resend/Nodemailer in `routes/adminGuides.js` → `linkRequest`.
- Comments or Q&A under each guide.
- A UI for managing more than one admin. The model already has `owner` / `editor` roles.
- Downloadable files per guide, e.g. `.ino` sketches and wiring diagrams.
