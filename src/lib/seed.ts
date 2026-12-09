import { uid } from './util'
import type { IctItem, StockTxn, Supply } from '../types'

// Sample data so the dashboard isn't empty on first open.
// Clear it anytime with the "Reset sample data" button.

export const seedIct = (): IctItem[] => [
  ict('ICT-2023-001', 'Desktop', 'Acer Veriton M200', 'DTVR2300121', 'J. Santos', "Governor's Office", 'Serviceable', '2023-02-14', 42500),
  ict('ICT-2023-002', 'Desktop', 'Acer Veriton M200', 'DTVR2300122', 'M. Reyes', "Governor's Office", 'Serviceable', '2023-02-14', 42500),
  ict('ICT-2023-003', 'Monitor', 'Dell P2422H 24"', 'CN0V8X7J01', 'J. Santos', "Governor's Office", 'Serviceable', '2023-02-14', 11800),
  ict('ICT-2023-004', 'Printer', 'Epson L3210', 'X8RH001234', 'HR Admin', 'HR Office', 'For Repair', '2023-03-02', 9450),
  ict('ICT-2023-005', 'Laptop', 'Lenovo ThinkPad E14', 'PF3XK2AB', 'A. Cruz', 'ICT Office', 'Serviceable', '2023-05-19', 58900),
  ict('ICT-2023-006', 'Network Device', 'TP-Link TL-SG1024', 'Y21C0045812', 'Server Room', 'ICT Office', 'Serviceable', '2023-05-19', 7900),
  ict('ICT-2022-011', 'UPS', 'APC BX1100C', '3B2201X0099', 'Budget Clerk', 'Budget Office', 'Unserviceable', '2022-08-10', 5600),
  ict('ICT-2022-012', 'Desktop', 'HP ProDesk 400 G7', '4CE1230XYZ', 'L. Garcia', 'Budget Office', 'Serviceable', '2022-08-10', 46000),
  ict('ICT-2021-020', 'Printer', 'Brother DCP-T720DW', 'E78123K1A', 'Cashier 1', "Treasurer's Office", 'Serviceable', '2021-11-03', 12990),
  ict('ICT-2021-021', 'Desktop', 'HP ProDesk 400 G6', '4CE0350ABC', 'Cashier 1', "Treasurer's Office", 'For Repair', '2021-11-03', 44000),
  ict('ICT-2019-031', 'Projector', 'Epson EB-X51', 'X4GF0123456', 'Conference Rm', 'Accounting Office', 'Condemned', '2019-06-21', 27500),
  ict('ICT-2024-040', 'Laptop', 'ASUS ExpertBook B1', 'N7NRKD012345', 'Eng. D. Bautista', 'Engineering Office', 'Serviceable', '2024-01-30', 52000),
  ict('ICT-2024-041', 'Scanner', 'Canon DR-C225 II', 'GD1234567', 'Records', 'Health Office', 'Serviceable', '2024-04-08', 23500),
  ict('ICT-2024-042', 'Monitor', 'Samsung S24R350', '0TJ3HNAR901', 'L. Garcia', 'Budget Office', 'Serviceable', '2024-04-08', 7200),
  ict('ICT-2025-050', 'Desktop', 'Lenovo ThinkCentre neo 50s', 'PC2KLM45', 'Supply Clerk', 'Supply Office', 'Serviceable', '2025-07-15', 49800),
  ict('ICT-2025-051', 'UPS', 'APC BX650LI-MS', '9B2509A1123', 'Supply Clerk', 'Supply Office', 'Serviceable', '2025-07-15', 3400),
]

export const seedSupplies = (): Supply[] => [
  sup('OS-001', 'Bond paper, A4, 70gsm', 'Paper', 'ream', 85, 30, 245),
  sup('OS-002', 'Bond paper, Long (8.5x13), 70gsm', 'Paper', 'ream', 22, 30, 265),
  sup('OS-003', 'Ballpen, black, 0.5mm', 'Writing Instruments', 'box', 14, 5, 180),
  sup('OS-004', 'Ballpen, blue, 0.5mm', 'Writing Instruments', 'box', 3, 5, 180),
  sup('OS-005', 'Folder, long, white', 'Filing & Storage', 'pack', 18, 10, 195),
  sup('OS-006', 'Fastener, metal', 'Filing & Storage', 'box', 9, 5, 95),
  sup('OS-007', 'Epson ink 003, black', 'Ink & Toner', 'bottle', 6, 8, 310),
  sup('OS-008', 'Epson ink 003, cyan', 'Ink & Toner', 'bottle', 0, 4, 310),
  sup('OS-009', 'Brother toner TN-2380', 'Ink & Toner', 'cartridge', 4, 2, 2850),
  sup('OS-010', 'Staple wire #35', 'Filing & Storage', 'box', 40, 10, 45),
  sup('OS-011', 'Alcohol, 70% isopropyl, 1L', 'Cleaning', 'bottle', 12, 6, 165),
  sup('OS-012', 'Tissue, toilet, 2-ply', 'Cleaning', 'roll', 48, 24, 22),
  sup('OS-013', 'Sign pen, black', 'Writing Instruments', 'pc', 35, 12, 38),
  sup('OS-014', 'Record book, 300 pages', 'Paper', 'pc', 7, 5, 120),
]

export const seedTxns = (supplies: Supply[]): StockTxn[] => {
  const by = (no: string) => supplies.find((s) => s.stockNo === no)!
  const t = (no: string, date: string, kind: 'IN' | 'OUT', qty: number, office: string, reference: string): StockTxn => {
    const s = by(no)
    return { id: uid(), supplyId: s.id, itemName: s.description, unit: s.unit, date, kind, qty, office, reference }
  }
  return [
    t('OS-001', '2026-11-12', 'IN', 100, 'ABC Office Supplies', 'DR-2026-0451'),
    t('OS-001', '2026-11-18', 'OUT', 10, "Governor's Office", 'RIS-2026-1102'),
    t('OS-002', '2026-11-20', 'OUT', 15, 'HR Office', 'RIS-2026-1108'),
    t('OS-004', '2026-11-24', 'OUT', 4, "Treasurer's Office", 'RIS-2026-1115'),
    t('OS-008', '2026-11-26', 'OUT', 4, 'ICT Office', 'RIS-2026-1120'),
    t('OS-001', '2026-12-01', 'OUT', 5, 'Budget Office', 'RIS-2026-1201'),
    t('OS-007', '2026-12-02', 'OUT', 3, 'HR Office', 'RIS-2026-1203'),
    t('OS-012', '2026-12-03', 'OUT', 24, 'Health Office', 'RIS-2026-1206'),
    t('OS-005', '2026-12-04', 'OUT', 6, 'Accounting Office', 'RIS-2026-1209'),
    t('OS-002', '2026-12-05', 'OUT', 8, 'Engineering Office', 'RIS-2026-1211'),
    t('OS-003', '2026-12-07', 'OUT', 2, "Governor's Office", 'RIS-2026-1214'),
    t('OS-011', '2026-12-08', 'IN', 12, 'XYZ Trading', 'DR-2026-0502'),
  ]
}

function ict(
  propertyNo: string, type: string, brandModel: string, serialNo: string, assignedTo: string,
  office: string, status: IctItem['status'], dateAcquired: string, cost: number,
): IctItem {
  return { id: uid(), propertyNo, type, brandModel, serialNo, assignedTo, office, status, dateAcquired, cost, remarks: '' }
}

function sup(
  stockNo: string, description: string, category: string, unit: string, qty: number, reorderLevel: number, unitCost: number,
): Supply {
  return { id: uid(), stockNo, description, category, unit, qty, reorderLevel, unitCost }
}
