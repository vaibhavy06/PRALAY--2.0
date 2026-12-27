import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getRiskColor(level: string): string {
  const map: Record<string, string> = {
    CRITICAL: '#ef4444',
    HIGH: '#f97316',
    ELEVATED: '#eab308',
    MODERATE: '#22c55e',
    LOW: '#3b82f6',
  }
  return map[level] ?? '#64748b'
}

export function getRiskBgClass(level: string): string {
  const map: Record<string, string> = {
    CRITICAL: 'bg-risk-critical border',
    HIGH: 'bg-risk-high border',
    ELEVATED: 'bg-risk-elevated border',
    MODERATE: 'bg-risk-moderate border',
    LOW: 'bg-risk-low border',
  }
  return map[level] ?? ''
}

export function getRiskTextClass(level: string): string {
  const map: Record<string, string> = {
    CRITICAL: 'risk-critical',
    HIGH: 'risk-high',
    ELEVATED: 'risk-elevated',
    MODERATE: 'risk-moderate',
    LOW: 'risk-low',
  }
  return map[level] ?? 'text-slate-400'
}

export function getAlertSeverityColor(severity: string): string {
  const map: Record<string, string> = {
    CRITICAL: '#ef4444',
    WARNING: '#f97316',
    WATCH: '#eab308',
    ADVISORY: '#3b82f6',
    INFO: '#64748b',
  }
  return map[severity] ?? '#64748b'
}

export function formatProbability(prob: number): string {
  return `${(prob * 100).toFixed(0)}%`
}

export function formatRiskScore(score: number): string {
  return score.toFixed(1)
}

export function getDataSourceBadge(source: string): { label: string; className: string } {
  const map: Record<string, { label: string; className: string }> = {
    LIVE: { label: '● LIVE', className: 'badge-live' },
    FORECAST: { label: '◆ FORECAST', className: 'badge-demo' },
    DEMO: { label: '◎ DEMO', className: 'badge-demo' },
    SIMULATED: { label: '⟳ SIMULATED', className: 'badge-simulated' },
    HISTORICAL: { label: '◉ HISTORICAL', className: 'badge-demo' },
    STALE: { label: '⚠ STALE', className: 'badge-demo' },
  }
  return map[source] ?? { label: source, className: 'badge-demo' }
}

export function timeAgo(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000)
  if (diff < 60) return `${diff}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}
