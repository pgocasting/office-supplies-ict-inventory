export type IctStatus = 'Serviceable' | 'For Repair' | 'Unserviceable' | 'Condemned'

export interface IctItem {
  id: string
  propertyNo: string
  type: string
  brandModel: string
  serialNo: string
  assignedTo: string
  office: string
  status: IctStatus
  dateAcquired: string // YYYY-MM-DD
  cost: number
  remarks: string
}

export interface Supply {
  id: string
  stockNo: string
  description: string
  category: string
  unit: string
  qty: number
  reorderLevel: number
  unitCost: number
}

export type TxnKind = 'IN' | 'OUT'

export interface StockTxn {
  id: string
  supplyId: string
  itemName: string
  unit: string
  date: string // YYYY-MM-DD
  kind: TxnKind
  qty: number
  office: string // receiving office (OUT) or supplier (IN)
  reference: string // RIS / PO / DR number
  /** Set when the movement is not a real receipt/issuance (quantity edited by hand). */
  note?: 'adjustment' | 'beginning'
}

export type TabKey = 'overview' | 'ict' | 'supplies' | 'reports'
