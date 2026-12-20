# ClassRoll — Simple Student Attendance Management System

A beginner-friendly Student Attendance Management web app using **Firebase Authentication (Google sign-in)**, **Cloud Firestore**, **Firestore Security Rules**, and **Netlify** hosting.

Only two roles exist:
- **Mentor**: Manages students, marks daily attendance (`Present`, `Absent`, `Leave`), and views records/statistics.
- **Student**: Signs in with Gmail, is registered automatically with a unique sequential Student ID (`STU001`, `STU002`, ...), and views only their own profile and attendance history.

---

## Folder Structure

```text
├── firebase-applet-config.json   # Public Firebase web config (connected automatically)
├── firebase-blueprint.json       # Schema blueprint for the 5 Firestore collections
├── firestore.rules               # Complete Zero-Trust Firestore Security Rules
├── firestore.rules.test.ts       # Dirty Dozen adversarial security test cases
├── netlify.toml                  # Netlify build & redirect config
├── public/
│   └── _redirects                # Fallback redirect for Netlify drag-and-drop deploys
└── src/
    ├── firebase.ts               # Initializes Firebase Auth & Firestore
    ├── types.ts                  # Shared TypeScript interfaces & validation constants
    ├── context/
    │   └── AuthContext.tsx       # Google sign-in, mentor lookup & student auto-registration
    ├── lib/
    │   ├── errors.ts             # Structured Firestore error reporting
    │   └── validation.ts         # Formatting, ID padding, dates, attendance stats
    ├── services/
    │   └── attendanceService.ts  # All Firestore queries, transactions, & batch writes
    ├── components/
    │   ├── LoginView.tsx         # Clean login page with single "Sign in with Google" button
    │   ├── DashboardShell.tsx    # Responsive sidebar shell (Mentor vs Student layouts)
    │   ├── AccessDeniedView.tsx  # Route protection guard across roles
    │   ├── ErrorBoundary.tsx     # Catches unexpected runtime/permission errors
    │   ├── mentor/
    │   │   ├── StudentManagement.tsx
    │   │   ├── TakeAttendance.tsx
    │   │   └── AttendanceRecords.tsx
    │   └── student/
    │       ├── StudentProfile.tsx
    │       └── StudentAttendance.tsx
    └── App.tsx                   # Hash router with automatic role redirect & protection
```

---

## Firestore Data Structure

- `students/{uid}` — `{ uid, studentId, name, email, role: "student", createdAt }`
- `attendance/{studentId}_{YYYY-MM-DD}` — `{ studentId, studentUid, date, status, markedBy, markedAt }`
- `mentors/{lowercaseEmail}` — `{ email, name? }` *(writable only in Firebase Console)*
- `counters/students` — `{ lastNumber: number }`
- `studentIds/{studentId}` — `{ uid }` *(write-once lookup preventing ID reuse)*

### Why Student IDs Use a Firestore Transaction
If two new students sign in at the exact same moment, reading `counters/students` and writing `students/{uid}` separately could give both of them `STU001`. Wrapping the read, increment (`lastNumber + 1`), `studentIds/{studentId}` reservation, and `students/{uid}` creation inside `runTransaction()` makes it atomic—Firestore retries one client automatically so the second student always gets `STU002`.

---

## Firebase Setup Steps (for a new Firebase project)

*(This project is already provisioned with Firebase, so these steps are for learning or redeploying to your own project.)*

1. **Create a Firebase project**: Go to [console.firebase.google.com](https://console.firebase.google.com), click **Create a project**, name it, and finish setup.
2. **Enable Google Sign-In**: Open **Build → Authentication → Get started → Sign-in method**, select **Google**, toggle **Enable**, pick a support email, and click **Save**.
3. **Create the Cloud Firestore database**: Open **Build → Firestore Database → Create database**, choose a location near your users, and start in **Production mode** (we will publish our own rules below).
4. **Register the Web App**: Open **Project Settings (gear icon) → General → Your apps → Web (`</>`)**, register an app name, and copy the `firebaseConfig` object. Place it in `firebase-applet-config.json` (remember: the web config is public by design—security comes from `firestore.rules`).

---

## Initialize `counters/students` and Add Your First Mentor

1. Open **Firestore Database → Data** in the Firebase Console.
2. **Create the counter document**:
   - Click **Start collection** → Collection ID: `counters`
   - Document ID: `students`
   - Field: `lastNumber` | Type: `number` | Value: `0`
   - Click **Save**.
   *(Note: If you skip this step, the very first student transaction will safely initialize `counters/students` to `1` for `STU001`.)*
3. **Add an authorized mentor**:
   - Click **Start collection** → Collection ID: `mentors`
   - Document ID: exact **lowercase** Gmail address (e.g., `teacher@gmail.com`)
   - Field: `email` | Type: `string` | Value: `teacher@gmail.com`
   - Optional field: `name` | Type: `string` | Value: `Teacher Name`
   - Click **Save**.

> **Important**: Never allow clients to write to `mentors`. Before sharing widely, review the bootstrapped email check inside `isMentor()` in `firestore.rules` (and `BOOTSTRAPPED_MENTOR_EMAIL` in `src/types.ts`) and remove it once every mentor is listed inside the `mentors` collection.

---

## Publish Firestore Security Rules

1. Open **Firestore Database → Rules** in the Firebase Console.
2. Copy the entire contents of `firestore.rules` and paste it into the editor.
3. Click **Publish**.

You can review `security_spec.md` and `firestore.rules.test.ts` for the 12 adversarial ("Dirty Dozen") test cases these rules block. Always test and harden your rules before broad production use.

---

## Netlify Deployment Steps

### Option A: Drag-and-Drop (Easiest)
1. Run `npm install` and `npm run build` locally to generate the `dist/` folder.
2. Go to [app.netlify.com/drop](https://app.netlify.com/drop).
3. Drag and drop the `dist/` folder onto the page.
4. Netlify gives you a live URL such as `https://your-site-name.netlify.app`.

### Option B: GitHub Continuous Deployment (Recommended)
1. Push this project to a GitHub repository.
2. Log in to [app.netlify.com](https://app.netlify.com) and click **Add new site → Import an existing project**.
3. Choose GitHub and select your repository.
4. Verify build settings (auto-detected from `netlify.toml`):
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
5. Click **Deploy site**.

### Connect Netlify Domain to Firebase Auth
1. Copy your Netlify hostname (for example `your-site-name.netlify.app`, without `https://`).
2. In Firebase Console, go to **Authentication → Settings → Authorized domains**.
3. Click **Add domain**, paste your Netlify hostname, and click **Add**.
4. Google Sign-In will now work on your deployed Netlify URL.

---

## Testing Checklist

1. **First student login**: Sign in with a new Gmail account (not in `mentors`) → automatically creates `students/{uid}` with `STU001` and opens the Student Dashboard.
2. **Repeat login**: Sign out and sign back in with that same Gmail → no duplicate document is created, and `STU001` is preserved.
3. **Second student login**: Sign in with a second new Gmail account → automatically assigned `STU002`.
4. **Mentor login**: Sign in with an authorized mentor Gmail → redirects directly to the Mentor Dashboard.
5. **Cross-role protection**: While signed in as a student, manually change the URL hash to `#/mentor/students` → blocked by Access Denied screen. Attempting to read another student's document or list `students` via browser DevTools is rejected by Firestore rules (`PERMISSION_DENIED`).
6. **Immutable identity**: A student has no UI controls to edit `role`, `studentId`, `uid`, or `email`, and Firestore rules reject any direct client update attempt.
7. **Duplicate attendance prevention**: As a mentor, save attendance for a date twice → only one document exists per student per date (`{studentId}_{YYYY-MM-DD}`); saving again updates the existing record instead of creating a duplicate.

---

## Supabase Environment Variable Setup (Optional)

If you want to connect your own external Supabase project later, the environment variable template and typed loader are already prepared:

1. **Get your keys**: Open **Supabase Dashboard → Project Settings → API** and copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon / publishable key** → `VITE_SUPABASE_ANON_KEY`
2. **Local development**: Copy `.env.example` to `.env.local` (already git-ignored) and paste your values:
   ```env
   VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
   VITE_SUPABASE_ANON_KEY="your-anon-key"
   ```
   Restart the dev server after saving `.env.local`.
3. **Netlify deployment**: Go to **Site configuration → Environment variables** in Netlify, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then trigger a redeploy.
4. **In code**: Use `getSupabaseEnv()` or `requireSupabaseEnv()` from `src/lib/supabaseEnv.ts` (typed via `src/vite-env.d.ts`).
5. **Security reminder**: Never prefix `SUPABASE_SERVICE_ROLE_KEY` with `VITE_`, never commit `.env.local` to Git, and always enable Row Level Security (RLS) policies on your Supabase tables before using the anon key in the browser.

