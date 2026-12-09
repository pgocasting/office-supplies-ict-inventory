# Office Supplies & ICT Equipment Inventory System

The app starts empty: there is no sample or demo data. It is **not yet connected to Firebase**. Until it is, every record is saved in this browser only (localStorage key `inv.db`), so clearing site data or switching browsers starts over.

## Run

```bash
npm install
npm run dev      # development server
npm run build    # type-check + production build in dist/
npm run lint
```

### First run

The login page is sign-in only; nobody can register. When no account exists, the app creates one built-in Administrator:

| Username | Password |
|---|---|
| `admin` (or `admin@inventory.local`) | `admin1234` |

Sign in with it, then **change the password right away** in Settings → Profile (the app reminds you). Only an Administrator can create accounts, in **User Management**, where they set each user's initial password and can reset it later. The built-in account is defined in `src/data/defaults.ts` (`DEFAULT_ADMIN`).

> Until Firebase Auth is connected, passwords are kept in this browser's localStorage in plain text. Do not use real passwords while testing. With Firebase, create the first Administrator in the Firebase console instead.

| Role | Can do |
|---|---|
| Administrator | Everything, including User Management and system settings |
| Property Custodian | Inventory, transactions, master data (including deletes), reports |
| Encoder | Add/edit inventory and master data, record transactions; no deletes |
| Viewer | Read-only access and reports |

Before adding items, create at least one **Category** (Supply or Equipment). Add **Suppliers** before recording Stock In, and **Employees** before issuing.

Permissions per role are defined in `src/lib/permissions.ts`.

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
  data/            empty database shape and default settings (no seed data)
  types/           domain types
  services/        service interfaces + local (browser storage) implementation
  hooks/           React Query hooks (use-data.ts), auth, persistent state
  lib/             formatting, constants, zod schemas, permissions, reference numbers
```

- Pages never read or write data directly. They call hooks in `src/hooks/use-data.ts` (TanStack Query), and those hooks call `services` from `src/services/index.ts`.
- `src/services/types.ts` defines the service interfaces. `src/services/local/` implements them against localStorage and enforces these business rules:
  - item codes must be unique;
  - stock out cannot exceed the quantity on hand;
  - records still in use cannot be deleted;
  - editing a quantity logs an adjustment.
- **Firebase swap point:** write a Firebase implementation of the same `InventoryServices` interface, then change the single export in `src/services/index.ts` (`services = localServices`). Pages, hooks and forms stay the same. Role checks are UI-only for now, so the backend must enforce the same permission table.

Stack: React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, lucide-react, TanStack Table v9, TanStack Query, Recharts, React Hook Form + Zod, Sonner, React Router (hash URLs), next-themes.
