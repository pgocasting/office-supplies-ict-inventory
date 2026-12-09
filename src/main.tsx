import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/components/auth-provider'
import { queryClient } from '@/hooks/use-data'
import { AppRoutes } from '@/routes'
import './index.css'
import './App.css'

// HashRouter (#/stock-in, #/reports) works on any static host without server rewrites.
// Theme: next-themes toggles the `.dark` class on <html> (light / dark / system).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="inv.theme" disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <HashRouter>
          <AuthProvider>
            <TooltipProvider delayDuration={200}>
              <AppRoutes />
              <Toaster richColors closeButton position="bottom-right" />
            </TooltipProvider>
          </AuthProvider>
        </HashRouter>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
)
