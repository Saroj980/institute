import React, { useEffect, useState } from 'react';
import {
  CheckCircleFilled,
  CloseCircleFilled,
  CloseOutlined,
  ExclamationCircleFilled,
  InfoCircleFilled,
} from '@ant-design/icons';
import { AnimatePresence, motion } from 'framer-motion';

export type NotifyType = 'success' | 'error' | 'warning' | 'info';
export type NotifyPreset = 'toast' | 'drakify' | 'emotify' | 'connectify';

export interface NotifyPayload {
  id: string;
  type: NotifyType;
  title: string;
  message?: string;
  preset?: NotifyPreset;
  durationMs?: number;
}

type Listener = (items: NotifyPayload[]) => void;

const listeners = new Set<Listener>();
let queue: NotifyPayload[] = [];

function emit() {
  const snapshot = [...queue];
  listeners.forEach((fn) => fn(snapshot));
}

function push(payload: Omit<NotifyPayload, 'id'>) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const durationMs = payload.durationMs ?? 4200;
  queue = [{ ...payload, id, durationMs }, ...queue].slice(0, 5);
  emit();

  if (durationMs > 0) {
    window.setTimeout(() => {
      dismiss(id);
    }, durationMs);
  }

  return id;
}

function dismiss(id: string) {
  queue = queue.filter((item) => item.id !== id);
  emit();
}

export const notify = {
  success: (title: string, message?: string, durationMs?: number) =>
    push({ type: 'success', title, message, preset: 'toast', durationMs }),
  error: (title: string, message?: string, durationMs?: number) =>
    push({ type: 'error', title, message, preset: 'toast', durationMs }),
  warning: (title: string, message?: string, durationMs?: number) =>
    push({ type: 'warning', title, message, preset: 'toast', durationMs }),
  info: (title: string, message?: string, durationMs?: number) =>
    push({ type: 'info', title, message, preset: 'toast', durationMs }),
  drakify: (type: 'success' | 'error', title: string, message?: string) =>
    push({ type, title, message, preset: 'drakify', durationMs: 4800 }),
  fromApiResponse: (data: any, fallbackTitle = 'Operation completed') => {
    if (data?.notify) {
      return push({
        type: data.notify.type || 'success',
        title: data.notify.title || fallbackTitle,
        message: data.notify.message,
        preset: data.notify.preset || 'toast',
      });
    }
    return push({
      type: 'success',
      title: data?.message || fallbackTitle,
      preset: 'toast',
    });
  },
  dismiss,
};

const PALETTE: Record<
  NotifyType,
  { accent: string; softBg: string; border: string; icon: React.ReactNode }
> = {
  success: {
    accent: '#12B76A',
    softBg: '#ECFDF3',
    border: '#A6F4C5',
    icon: <CheckCircleFilled style={{ color: '#12B76A', fontSize: 20 }} />,
  },
  error: {
    accent: '#F04438',
    softBg: '#FEF3F2',
    border: '#FECDCA',
    icon: <CloseCircleFilled style={{ color: '#F04438', fontSize: 20 }} />,
  },
  warning: {
    accent: '#F79009',
    softBg: '#FFFAEB',
    border: '#FEDF89',
    icon: <ExclamationCircleFilled style={{ color: '#F79009', fontSize: 20 }} />,
  },
  info: {
    accent: '#032DA1',
    softBg: '#EEF2FF',
    border: '#C7D7FE',
    icon: <InfoCircleFilled style={{ color: '#032DA1', fontSize: 20 }} />,
  },
};

export const NotifyContainer: React.FC = () => {
  const [items, setItems] = useState<NotifyPayload[]>(queue);

  useEffect(() => {
    listeners.add(setItems);
    return () => {
      listeners.delete(setItems);
    };
  }, []);

  return (
    <div
      aria-live="polite"
      style={{
        position: 'fixed',
        top: 20,
        right: 20,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        width: 'min(380px, calc(100vw - 32px))',
        pointerEvents: 'none',
      }}
    >
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const theme = PALETTE[item.type];
          const isDark = item.preset === 'drakify';
          return (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, x: 48, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 48, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              style={{
                pointerEvents: 'auto',
                background: isDark ? '#0F172A' : '#FFFFFF',
                color: isDark ? '#F8FAFC' : '#0F172A',
                border: `1px solid ${isDark ? '#1E293B' : theme.border}`,
                borderLeft: `4px solid ${theme.accent}`,
                borderRadius: 12,
                boxShadow: '0 12px 30px rgba(15, 23, 42, 0.14)',
                overflow: 'hidden',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 14px' }}>
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: isDark ? 'rgba(255,255,255,0.08)' : theme.softBg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {theme.icon}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5, lineHeight: 1.35 }}>
                    {item.title}
                  </div>
                  {item.message && (
                    <div
                      style={{
                        fontSize: 12.5,
                        color: isDark ? '#CBD5E1' : '#475569',
                        marginTop: 2,
                        lineHeight: 1.45,
                      }}
                    >
                      {item.message}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => dismiss(item.id)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: isDark ? '#94A3B8' : '#64748B',
                    padding: 4,
                    lineHeight: 1,
                  }}
                >
                  <CloseOutlined style={{ fontSize: 12 }} />
                </button>
              </div>

              {item.durationMs && item.durationMs > 0 && (
                <motion.div
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: item.durationMs / 1000, ease: 'linear' }}
                  style={{
                    height: 3,
                    background: theme.accent,
                    transformOrigin: 'left',
                    opacity: 0.85,
                  }}
                />
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
