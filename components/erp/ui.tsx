'use client';

import React, { useEffect } from 'react';
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export function StatusLabel({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const norm = status.toUpperCase().replace(/_/g, ' ');
  let tone = 'bg-slate-100 text-slate-700';
  if (
    ['ACTIVE', 'PAID', 'HEALTHY', 'COMPLETED', 'POSTED', 'CONFIRMED'].includes(
      norm
    )
  ) {
    tone = 'bg-emerald-50 text-emerald-700';
  } else if (['PARTIAL', 'PENDING', 'LOW STOCK', 'DRAFT'].includes(norm)) {
    tone = 'bg-amber-50 text-amber-700';
  } else if (['DISPATCHED', 'PURCHASE', 'TRANSFER IN', 'FUND'].includes(norm)) {
    tone = 'bg-blue-50 text-blue-700';
  } else if (
    ['OVERDUE', 'UNPAID', 'OUT OF STOCK', 'CANCELLED', 'INACTIVE', 'TRANSFER OUT'].includes(
      norm
    )
  ) {
    tone = 'bg-rose-50 text-rose-700';
  }

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold tracking-wide whitespace-nowrap shrink-0',
        tone,
        className
      )}
    >
      {norm}
    </span>
  );
}

export function KPICard({
  label,
  value,
  subtext,
  icon: Icon,
  accent = 'blue',
  onClick,
}: {
  label: string;
  value: string;
  subtext: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: 'blue' | 'emerald' | 'amber' | 'rose' | 'slate' | 'indigo';
  onClick?: () => void;
}) {
  const iconTone: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    slate: 'bg-slate-100 text-slate-600',
    indigo: 'bg-indigo-50 text-indigo-600',
  };

  return (
    <div
      onClick={onClick}
      className={cn(
        'bg-white border border-slate-200/90 rounded-lg p-4 flex items-start justify-between gap-3 transition-colors',
        onClick && 'cursor-pointer hover:border-blue-300'
      )}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
          {label}
        </p>
        <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums font-mono tracking-tight truncate">
          {value}
        </p>
        <p className="mt-1 text-xs text-slate-500 truncate">{subtext}</p>
      </div>
      <div
        className={cn(
          'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
          iconTone[accent]
        )}
      >
        <Icon className="w-4 h-4" />
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
          {title}
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>
      </div>
      {actions && (
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl' | '2xl';
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const maxW = {
    md: 'max-w-md',
    lg: 'max-w-xl',
    xl: 'max-w-2xl',
    '2xl': 'max-w-4xl',
  }[size];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className={cn(
          'w-full bg-white rounded-xl border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden',
          maxW
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: { id: string; type: 'success' | 'error' | 'info'; message: string }[];
  onDismiss: (id: string) => void;
}) {
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print">
      {toasts.map((t) => {
        const Icon =
          t.type === 'success'
            ? CheckCircle2
            : t.type === 'error'
            ? AlertCircle
            : Info;
        const style =
          t.type === 'success'
            ? 'bg-emerald-900 text-white border-emerald-700'
            : t.type === 'error'
            ? 'bg-rose-900 text-white border-rose-700'
            : 'bg-slate-900 text-white border-slate-700';
        return (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-lg border shadow-lg text-sm font-medium',
              style
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export const inputCls =
  'w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500';
export const labelCls = 'block text-[11px] font-semibold text-slate-600 uppercase tracking-wider mb-1';
export const btnPrimaryCls =
  'inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-md bg-[#0F1A2E] text-white text-xs font-semibold hover:bg-[#1a2944] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';
export const btnBlueCls =
  'inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';
export const btnOutlineCls =
  'inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';
