# SorSU Connect

A student complaint management system for the **Office of Student Affairs, Sorsogon State University**. Students file complaints and follow their progress, staff handle the complaints assigned to them, and administrators oversee everything from one dashboard.

**Live site:** https://YOUR-APP.vercel.app

## Features

### Students
- Register with a student number and verify the account by email
- File a complaint in one of eight categories, with an optional photo or short video as evidence (video up to 15 seconds)
- Track each complaint through its stages: Pending, Assigned, In Review, Resolved or Rejected
- Read the official response, and withdraw a complaint that is still Pending or Assigned
- Get notifications in the bell when something changes

### Staff
- Register with an employee ID and wait for an administrator to approve the account
- See only the complaints assigned to them, with a search box and a status filter
- Update the status, write the response to the student, keep internal notes, and ask the administrator to reassign a complaint
- Review closed complaints in a History section
- Student identity is hidden for sensitive categories (Harassment or Bullying, Faculty / Staff Conduct)

### Administrators
- Overview with summary cards, charts by status and category, latest complaints and recent activity
- Assign complaints to staff, set due dates and priority, change status, respond, and delete
- Approve or reject staff registrations and choose the categories each staff member may handle
- Choose a default handler for each category so new complaints are assigned automatically
- Block, unblock and reactivate student and staff accounts
- Reports for each category, status, month and staff member, with CSV export and print
- Activity log of every important action
- Add and remove other administrators

## Built with

- React 19, TypeScript and Vite
- React Router
- Firebase Authentication and Cloud Firestore
- Cloudinary for evidence photos and videos
- lucide-react icons
- Deployed on Vercel

## Getting started

You need Node.js 20 or newer and a Firebase project with Authentication (Email/Password) and Firestore turned on.

1. Clone the repository and install the packages:

   ```bash
   git clone https://github.com/haquihaca/sorsu-connect-react.git
   cd sorsu-connect-react
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your own values:

   ```
   VITE_FIREBASE_API_KEY=
   VITE_FIREBASE_AUTH_DOMAIN=
   VITE_FIREBASE_PROJECT_ID=
   VITE_FIREBASE_STORAGE_BUCKET=
   VITE_FIREBASE_MESSAGING_SENDER_ID=
   VITE_FIREBASE_APP_ID=
   VITE_CLOUDINARY_CLOUD_NAME=
   VITE_CLOUDINARY_UPLOAD_PRESET=
   ```

   The Cloudinary upload preset must be **unsigned**.

3. Publish the Firestore security rules from your Firebase console (Firestore Database, then Rules).

4. Create the first administrator by hand. In Firebase Authentication add a user with an email and password. Then in Firestore create a document at `users/<that user's UID>` with these fields:

   | Field | Value |
   |---|---|
   | `role` | `admin` |
   | `status` | `active` |
   | `name` | the administrator's name |
   | `email` | the same email |
   | `createdAt` | the current date as a text string |

   Also create a document `settings/defaults` containing a map field `defaultStaff`.

5. Start the app:

   ```bash
   npm run dev
   ```

   It opens at http://localhost:5173.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server |
| `npx tsc -b` | Checks the TypeScript code for errors |
| `npm run build` | Builds the app for production |
| `npm run preview` | Previews the production build |

## Project structure

```
src/
  components/   shared pieces: header, dialogs, notification bell, notes panel
  context/      sign-in state and toast messages
  pages/        landing, login, register, and the three dashboards
    admin/      the admin dashboard tabs
  services/     all Firebase and Cloudinary calls
  types/        shared TypeScript types
  utils/        dates, validation, labels and helpers
```

## Data and security

Firestore collections:

| Collection | Holds |
|---|---|
| `users` | profile, role and account status |
| `studentNumbers`, `employeeIds` | keeps student numbers and employee IDs unique |
| `settings` | the default handler for each category |
| `complaints` | the complaints, with `identity` and `internal` sub-collections |
| `notices` | bell notifications |
| `activity` | the administrator activity log |

Access is enforced by Firestore security rules, not only by the screens:

- Students can read only their own complaints.
- Staff can read only the complaints assigned to them.
- The student's name is kept in a separate sub-collection, so staff cannot read it for sensitive categories.
- Internal notes and the detailed history can never be read by students.
- Blocked, deactivated, rejected and removed accounts are signed out automatically.

## Deploying

1. Push the code to GitHub.
2. Import the repository in Vercel and add every variable from `.env` under **Environment Variables**.
3. After the first deploy, add the Vercel address under **Firebase, Authentication, Settings, Authorized domains**.

`vercel.json` sends all routes to `index.html`, so links such as `/admin/complaints` still work when the page is refreshed.