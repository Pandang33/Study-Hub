import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Study Hub',
  description: 'AP Prep · SAT Prep · ACT Prep',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
