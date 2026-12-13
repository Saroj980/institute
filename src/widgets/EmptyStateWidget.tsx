import React from 'react';
import { Button, Empty } from 'antd';
import { motion } from 'framer-motion';

interface EmptyStateWidgetProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyStateWidget: React.FC<EmptyStateWidgetProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.97 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ duration: 0.25 }}
    style={{ padding: '32px 16px' }}
  >
    <Empty
      description={
        <div>
          <div style={{ fontWeight: 600, color: '#0F172A' }}>{title}</div>
          {description && <div style={{ color: '#64748B', fontSize: 13 }}>{description}</div>}
        </div>
      }
    >
      {actionLabel && onAction && (
        <Button type="primary" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </Empty>
  </motion.div>
);
