# Al Misbah Islamic Courses
Cloudflare Workers + modern TypeScript APIs and admin UI. Existing multilingual course pages and images remain intact, compiled for modern browsers.

## Database setup
1. Create a free MongoDB Atlas cluster. Add a database user with read/write permission restricted to the `al_misbah` database. Copy its driver connection URI (encode special characters in the password). Configure Atlas Network Access for Cloudflare Workers according to Atlas/Cloudflare guidance. Shared Workers do not guarantee a fixed egress IP; if using an open network allowlist, use TLS, a strong unique database user/password and least privilege.
2. Create a free Neon PostgreSQL project and database. Copy its TLS-enabled connection string.
3. In the Cloudflare dashboard select **Workers & Pages → al-misbah-islamic-courses → Settings → Variables and Secrets**, and add each as **Secret**:
   - MONGODB_URI
   - DATABASE_URL
   - ADMIN_EMAIL
   - ADMIN_PASSWORD (a unique password of at least 8 characters; 16+ recommended)
   - SESSION_SECRET (a random secret of at least 32 characters; generate locally, e.g. `openssl rand -hex 32`)
   Never add real credentials to GitHub or frontend code. See .env.example for placeholder formats. Cloudflare supplies runtime secrets; no actual .env is necessary.
4. Deploy the Worker from this repo with `npm ci && npx wrangler deploy`. The custom build generates dist; Cloudflare Git integration may execute this automatically.
5. Go to /admin/ and sign in. The panel initializes its Mongo indexes and PostgreSQL tables. Verify a test admission, photo download, status change, and content edit before sharing the form widely.

## Usage
After setting the five existing secrets, open Website editor → Admissions. Enter confirmed session times in IST and publish the availability settings. Applications stay in enquiry mode for sessions without confirmed times. If the service is unavailable, the form is disabled and offers a retry; it never sends admission details to WhatsApp. Photos are compressed in the browser and stored as BYTEA in PostgreSQL; personal data and admission status live in MongoDB. A UUID links both. Better Auth self-hosted sessions are stored in MongoDB (auth_user and auth_session); HTTP-only session cookies expire after eight hours. Only the owner can sign in, using the existing ADMIN_EMAIL and ADMIN_PASSWORD Cloudflare secrets. No public auth endpoint or student password is required. The owner password is checked server-side against the secret instead of duplicating it in MongoDB, keeping password verification lightweight on Cloudflare Free. Better Auth handles sessions, cookies, expiry and revocation. Admin photo downloads require auth. Homepage image is a separate intentionally public record. No student photos are published publicly. Set a strong unique admin passphrase. Changing SESSION_SECRET, ADMIN_EMAIL, or ADMIN_PASSWORD invalidates previous session cookies. Existing student records are untouched.

The admin panel supports searching and filtering, reviewing admissions, status edits, downloading individual photos, filtered CSV export, configurable headline/description/teacher bio/fee/start date/WhatsApp/announcement/admission availability and hero photo; storage monitor tracks photo bytes. The free storage safety allowance is 800MB of student-photo payloads (database overhead and other service usage still count). Use provider dashboards for actual limits and backups. Before enrolling students, decide retention, deletion workflow and guardian consent requirements. Requests for deletion can be handled via the organizer using Delete application in the student profile; this removes both the photo and student record. The system is designed for later migration to object storage.

## Development
`npm ci`
`npm run build`
`npm run check`
`npm run check:worker` builds the site and bundles the Worker locally with Wrangler dry run.

Keep browser and database QA outside the repository. Use synthetic records, single-session admissions on `/admission/` and a fresh browser to check the home page script budget of 35,000 gzip bytes before interaction.
`npm run dev`
For local development, create .dev.vars from .env.example with real test credentials. Git ignores .dev.vars. Use non-production databases for tests.

## Observability
Wrangler enables Workers Logs and Traces (100% logs, 10% traces); query string redaction is enabled. Application logs exclude credentials and student details. Inspect Cloudflare Workers > Observability or use `npx wrangler tail` with an authorized session. Free plan quotas still apply.

## Routes
Public: /, /api/health, /api/settings, /api/register, /api/hero-image.
Admin: /admin/, authenticated /api/admin/*.


## Publishing website text

Use Website editor → Preview page, select a language and pick a page. Click a line of copy in the preview or select it in the Page text list. Use Browse preview to open dialogs. Restore original removes an override, and Save & publish applies the changes. Group settings remain available for shared course information, dates, pricing and admission rules. Click editing changes plain text only. Student data and financial figures are protected.

## Student account and private chat

The student sign-in page is `/chat/`. The teacher opens `/admin/chat/` with the existing admin session. Guest admission is available without Google. Only applications submitted after sign-in appear in that account. Matching email addresses never give access to guest records.

Use a Google OAuth web client. Register the exact HTTPS origins used by students, including each active www or apex origin. Set the Worker variable `GOOGLE_CLIENT_ID` to that web client ID. No Google client secret is needed. Keep the same origin throughout a session. The existing database and owner settings must be configured. The `CHAT` Durable Object binding and SQLite migration are in `wrangler.jsonc`. Socket.IO uses WebSocket transport only at `/api/chat/socket/`. The inbox displays the latest 150 messages per conversation. Student sign-in lasts up to seven days. Signing out revokes the session and disconnects its sockets.

Before launch the teacher should confirm retention and deletion procedures for applications and chat records. Deleting an application does not erase the independent conversation. Confirm the regular and promotional fees, session times, meaning of Both, refund terms and class invites. QR payments and settlement remain private on WhatsApp.

## Admission recovery
Retries reuse the same submission ID and photo. The Worker needs permission to add two columns to student_photos on first use. Its scheduled task runs every six hours and reconciles up to 50 pending uploads older than 24 hours against MongoDB. The Storage page also runs this check. Keep the scheduled trigger enabled and check its logs for failures. Older photos with no pending marker are excluded from automatic removal.

## Deleted applications

Use Students → Delete application → Move to Backup. Recover records from Backup or the phone menu under More → Student backup. A deleted record releases the seat, is hidden from accounts and exports, and remains restorable until the same local time in India three calendar months later. For shorter months the deadline falls on the last day. Returning approved students need an available seat. When the seat cannot be confirmed, the teacher can restore the student as pending.

Keep the six-hour Worker schedule enabled. Recovery closes at the exact deadline. Each scheduled run purges up to 50 expired applications in deadline order and queues version-checked deletion of their PostgreSQL photos. A database outage or backlog can delay physical removal. Check scheduled execution failures and the Storage cleanup queue. The MongoDB deployment must support transactions. Paid, voided and finalized records keep only the name and financial figures in payment_history. Contact details, references, notes, application identifiers and photos are excluded. Chat, signed-in user accounts and files exported by the teacher have separate lifecycles.
