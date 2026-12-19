# Warehouse Inventory – Login Fix

## Included
- `index.html`: existing inventory UI with server-verified login and Firebase custom-token sign-in.
- `api/login.js`: Vercel serverless login endpoint. Uses Firebase Admin SDK and verifies the existing `users` records.
- `package.json`: Firebase Admin SDK dependency.

## Required Vercel Environment Variables
Set these for Production, Preview, and Development:
- `FIREBASE_SERVICE_ACCOUNT`: the complete downloaded Firebase service-account JSON as one environment variable value.
- `FIREBASE_PROJECT_ID`: `inventory-8d67c`
- `FIREBASE_DATABASE_URL`: `https://inventory-8d67c-default-rtdb.firebaseio.com`

Never put the service-account JSON in `index.html`, GitHub, or a public file.

## Required Firebase Realtime Database Rules
Use the included `database.rules.json` in Firebase Console → Realtime Database → Rules.

These rules require Firebase Authentication for reads; only users whose verified custom token has role `master` can modify users, item master data, status master data, and stock master data. Authenticated users can write operational entries and their own session history. The app UI still controls finer menu/action permissions; rules enforce the main master-data boundary.

Important: this is a role-aware baseline for the current root paths. Test all workflows after applying it. Ordinary users cannot directly change their own user record/password under these rules; password changes should be handled through an authorized admin workflow.

## Deploy
1. Upload/commit all included files and folders to the GitHub repository root (replace the old `index.html`; add `api/login.js`, `package.json`, `vercel.json`).
2. In Vercel, confirm the three environment variables exist in all target environments.
3. Redeploy the project.
4. Only after the deployment succeeds, apply the Firebase rules above.
5. Test login with a known existing user ID and password.

Do not upload the JSON database backup or service-account private key to GitHub.
