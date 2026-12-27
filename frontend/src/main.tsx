import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import 'leaflet/dist/leaflet.css'
import App from './App'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 30_000, // 30 seconds
      refetchOnWindowFocus: false,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#071428',
            color: '#e2e8f0',
            border: '1px solid rgba(59,109,196,0.3)',
            borderRadius: '8px',
          },
          error: {
            iconTheme: { primary: '#ef4444', secondary: '#071428' },
          },
          success: {
            iconTheme: { primary: '#22c55e', secondary: '#071428' },
          },
        }}
      />
    </QueryClientProvider>
  </React.StrictMode>
)
