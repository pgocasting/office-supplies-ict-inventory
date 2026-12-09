# Inventory Dashboard — ICT Equipment & Office Supplies

React + TypeScript + Vite app with three tabs:

- **Overview** — summary numbers and charts for both inventories (assets by type/office, equipment status, reorder list, issuances by office, recent stock movements).
- **ICT Inventory** — equipment list (property no., type, brand/model, serial no., assigned to, office, status, date acquired, cost). Search, filter, add/edit/delete, export to CSV.
- **Office Supplies** — stock list with reorder levels and low/out-of-stock flags; **+ In** (receive, PO/DR no.) and **− Out** (issue, RIS no.) update the balance and are logged under *Stock movements*. Export to CSV.

- **Reports**: printable reports (Print / Save PDF, or Export CSV):
  - *ICT Equipment Inventory*: filter by office, type, status
  - *Supplies Inventory (physical count)*: balance as of any date
  - *Supplies Issued*: issuances within a date range, per office
  - *Stock Card*: one item's receipts, issuances and running balance

  Set the agency name and signatories under **Signatories** (saved in the browser).

Editing an item's quantity by hand is logged as an *inventory adjustment*, so stock cards stay correct. Adjustments are not counted as issuances.

Stack: React Router (hash URLs such as `#/reports`), lucide-react icons, Tailwind CSS v4 (set up through `@tailwindcss/vite`; the existing styles live in `src/App.css`).

Data is saved in the browser (localStorage). Use **Data ▾ → Clear all data** to start from an empty inventory, or **Reset to sample data** to restore the examples.

## Run

```bash
npm install
npm run dev      # development server
npm run build    # production build in dist/
```
