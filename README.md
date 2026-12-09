# Office Supplies & ICT Equipment Inventory System

Runs on **Firebase**: Firebase Authentication for sign-in and Cloud Firestore for all records. The app starts empty (no sample or demo data).

## Run

```bash
npm install
# optional: .env.local (see .env.example) overrides the Firebase config built into src/lib/firebase.ts
npm run dev      # development server
npm run build    # type-check + production build in dist/
npm run lint
```

### Firebase setup (once per project)

1. **Authentication → Sign-in method**: enable **Email/Password**.
2. **Firestore Database**: create the database.
3. Deploy the security rules: `firebase deploy --only firestore:rules` (needs the Firebase CLI and `firebase login`; the project id is in `.firebaserc`).
4. **Authentication → Users → Add user**: create the first person's email and password.

### First run

The login page is sign-in only; nobody can register. The **first account that signs in** on a new project becomes the Administrator (allowed exactly once, recorded in `meta/setup`). After that, only an Administrator can create accounts, in **User Management**, by setting an initial password. Users sign in with their email or username.

- **Reset password** emails the user a Firebase link to choose a new password.
- **Delete** removes the person's access right away. To remove the sign-in itself, also delete them in Firebase console → Authentication.
- Sign-in emails cannot be changed in the app.

| Role | Can do |
|---|---|
| Administrator | Everything, including User Management and system settings |
| Property Custodian | Inventory, transactions, master data (including deletes), reports |
| Encoder | Add/edit inventory and master data, record transactions; no deletes |
| Viewer | Read-only access and reports |

Before adding items, create at least one **Category** (Supply or Equipment). Add **Suppliers** before recording Stock In, and **Employees** before issuing.

Permissions per role are defined in `src/lib/permissions.ts` (what the screens show) and enforced on the server by `firestore.rules`.

## Screens

- **Dashboard**: 6 KPIs, charts for monthly issuance, stock movement and inventory distribution, recent transactions, low-stock alerts, an equipment condition summary, and quick actions.
- **Office Supplies** and **ICT Equipment**: tables you can search, sort, filter and page through, with column visibility, add/edit/view dialogs, delete confirmation and CSV export. ICT equipment can be issued to employees and returned.
- **Stock In** records receipts (supplier, PO/DR no.). **Stock Out / Issuance** records RIS for supplies and PAR/ICS for equipment. Each saved form creates a numbered transaction.
- **Transactions**: the full history, with type and date filters.
- **Employees / End Users**, **Categories**, **Suppliers**: master data CRUD. Records still in use cannot be deleted.
- **Reports**: printable (Print / Save as PDF) and exportable as CSV:
  - equipment inventory
  - accountability per employee
  - physical count
  - supplies issued
  - stock card
  - reorder list
- **User Management** (Administrator only).
- **Settings**: profile, appearance, organization, inventory defaults, signatories, notifications, and data (JSON backup export and clearing inventory data).

The layout has a collapsible sidebar (a drawer on mobile), breadcrumbs, global search (`Ctrl+K`), notifications, a light/dark/system theme toggle and an account menu.

## Architecture

```
src/
  components/      app components (data-table, common/, layout/, forms/, charts/)
  components/ui/   shadcn/ui (New York style)
  layouts/         app shell (auth guard, sidebar, header) and auth layout
  pages/           one file per route
  routes/          route table and sidebar navigation
  data/            default settings (no seed data)
  types/           domain types
  services/        service interfaces + Firebase implementation (services/firebase)
  hooks/           React Query hooks (use-data.ts), auth, persistent state
  lib/             Firebase init (firebase.ts), formatting, constants, zod schemas, permissions, reference numbers
```

- Pages never read or write data directly. They call hooks in `src/hooks/use-data.ts` (TanStack Query), and those hooks call `services` from `src/services/index.ts`.
- `src/services/types.ts` defines the service interfaces. `src/services/firebase/` implements them with Firestore and enforces these business rules:
  - item codes must be unique;
  - stock out cannot exceed the quantity on hand;
  - records still in use cannot be deleted;
  - editing a quantity logs an adjustment;
  - stock in/out and equipment issue/return run in Firestore transactions, so quantities stay correct when several people work at once.
- **Firestore collections:** `users`, `usernames` (username → email for sign-in), `categories`, `suppliers`, `employees`, `supplies`, `equipment`, `transactions`, and `meta` (`settings`, `notifications`, `setup`).

Stack: React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, lucide-react, TanStack Table v9, TanStack Query, Recharts, React Hook Form + Zod, Sonner, React Router (hash URLs), next-themes.
