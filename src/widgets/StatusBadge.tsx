import React from 'react';
import { Tag } from 'antd';
import { motion } from 'framer-motion';

const STATUS_MAP: Record<string, { color: string; label?: string; pulse?: boolean }> = {
  active: { color: 'success', pulse: true },
  enabled: { color: 'success' },
  success: { color: 'success' },
  ready: { color: 'success' },
  linked: { color: 'success', pulse: true },
  provisioning: { color: 'processing', pulse: true },
  pending: { color: 'warning' },
  unlinked: { color: 'warning' },
  read_only: { color: 'warning', label: 'read only' },
  suspended: { color: 'error' },
  failed: { color: 'error' },
  disabled: { color: 'default' },
  archived: { color: 'default' },
};

export const StatusBadge: React.FC<{ status: string; label?: string }> = ({ status, label }) => {
  const key = status.toLowerCase();
  const cfg = STATUS_MAP[key] || { color: 'default' };
  const text = label || cfg.label || status;

  return (
    <Tag
      color={cfg.color}
      style={{
        borderRadius: 999,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        paddingInline: 10,
        margin: 0,
      }}
    >
      {cfg.pulse && (
        <motion.span
          animate={{ opacity: [1, 0.35, 1], scale: [1, 1.25, 1] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            backgroundColor: 'currentColor',
            display: 'inline-block',
          }}
        />
      )}
      <span style={{ textTransform: 'capitalize' }}>{text}</span>
    </Tag>
  );
};
