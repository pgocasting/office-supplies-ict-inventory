import {
  Boxes,
  FileText,
  LayoutDashboard,
  Menu,
  Monitor,
  Package,
  RotateCcw,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import './App.css'
import { stockLevel } from './lib/constants'
import { seedIct, seedSupplies, seedTxns } from './lib/seed'
import { usePersistentState } from './lib/util'
import IctInventory from './pages/IctInventory'
import OfficeSupplies from './pages/OfficeSupplies'
import Overview from './pages/Overview'
import Reports from './pages/Reports'
import type { IctItem, StockTxn, Supply, TabKey } from './types'

const PAGES: { key: TabKey; path: string; label: string; subtitle: string; icon: LucideIcon }[] = [
  { key: 'overview', path: '/', label: 'Overview', subtitle: 'Summary of ICT equipment and office supplies', icon: LayoutDashboard },
  { key: 'ict', path: '/ict', label: 'ICT Inventory', subtitle: 'Computers, printers, network and other ICT equipment', icon: Monitor },
  { key: 'supplies', path: '/supplies', label: 'Office Supplies', subtitle: 'Stock on hand, reorder levels and issuances', icon: Package },
  { key: 'reports', path: '/reports', label: 'Reports', subtitle: 'Printable reports for ICT equipment and supplies', icon: FileText },
]

const pathOf = (k: TabKey) => PAGES.find((p) => p.key === k)!.path

function initialSupplyData() {
  const supplies = seedSupplies()
  return { supplies, txns: seedTxns(supplies) }
}

// First-load sample data, created once so supplies and movements share ids.
let firstSeed: ReturnType<typeof initialSupplyData> | null = null
const getFirstSeed = () => (firstSeed ??= initialSupplyData())

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [navOpen, setNavOpen] = useState(false)
  const [ict, setIct] = usePersistentState<IctItem[]>('inv.ict', seedIct)
  const [supplies, setSupplies] = usePersistentState<Supply[]>(
    'inv.supplies',
    () => getFirstSeed().supplies,
  )
  const [txns, setTxns] = usePersistentState<StockTxn[]>('inv.txns', () =>
    localStorage.getItem('inv.supplies') ? [] : getFirstSeed().txns,
  )

  const afterNav = () => {
    setNavOpen(false)
    window.scrollTo({ top: 0 })
  }
  const go = (t: TabKey) => {
    navigate(pathOf(t))
    afterNav()
  }

  function resetData(empty: boolean) {
    const msg = empty
      ? 'Remove ALL records (ICT and supplies)? This cannot be undone.'
      : 'Replace all records with the sample data? This cannot be undone.'
    if (!confirm(msg)) return
    if (empty) {
      setIct([])
      setSupplies([])
      setTxns([])
    } else {
      const d = initialSupplyData()
      setIct(seedIct())
      setSupplies(d.supplies)
      setTxns(d.txns)
    }
  }

  const lowCount = supplies.filter((s) => stockLevel(s) !== 'In stock').length
  const repairCount = ict.filter((i) => i.status === 'For Repair').length

  const counts: Partial<Record<TabKey, { n: number; title: string }>> = {
    ict: repairCount ? { n: repairCount, title: `${repairCount} for repair` } : undefined,
    supplies: lowCount ? { n: lowCount, title: `${lowCount} low / out of stock` } : undefined,
  }
  const current = PAGES.find((p) => p.path === location.pathname) ?? PAGES[0]

  return (
    <div className={`shell ${navOpen ? 'nav-open' : ''}`}>
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Boxes size={20} />
          </span>
          <div>
            <div className="brand-name">Inventory</div>
            <div className="brand-sub">ICT &amp; Office Supplies</div>
          </div>
        </div>

        <nav className="side-nav">
          <div className="side-label">Menu</div>
          {PAGES.map((p) => {
            const Icon = p.icon
            const c = counts[p.key]
            return (
              <NavLink key={p.key} to={p.path} end className="side-link" onClick={afterNav}>
                <Icon className="side-icon" aria-hidden="true" />
                <span className="side-text">{p.label}</span>
                {c && (
                  <span className="side-count" title={c.title}>
                    {c.n}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="side-footer">
          <div className="side-label">Data</div>
          <button className="side-link small" onClick={() => resetData(false)}>
            <RotateCcw className="side-icon" aria-hidden="true" />
            <span className="side-text">Reset to sample data</span>
          </button>
          <button className="side-link small danger" onClick={() => resetData(true)}>
            <Trash2 className="side-icon" aria-hidden="true" />
            <span className="side-text">Clear all data</span>
          </button>
          <p className="side-note">Records are saved in this browser.</p>
        </div>
      </aside>
      <div className="scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />

      <div className="main">
        <header className="page-head no-print">
          <button className="icon-btn menu-toggle" onClick={() => setNavOpen(true)} aria-label="Open menu">
            <Menu size={18} />
          </button>
          <div>
            <h1>{current.label}</h1>
            <p className="muted">{current.subtitle}</p>
          </div>
        </header>

        <main className="content">
          <Routes>
            <Route path="/" element={<Overview ict={ict} supplies={supplies} txns={txns} onNavigate={go} />} />
            <Route path="/ict" element={<IctInventory items={ict} setItems={setIct} />} />
            <Route
              path="/supplies"
              element={
                <OfficeSupplies supplies={supplies} setSupplies={setSupplies} txns={txns} setTxns={setTxns} />
              }
            />
            <Route path="/reports" element={<Reports ict={ict} supplies={supplies} txns={txns} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}
