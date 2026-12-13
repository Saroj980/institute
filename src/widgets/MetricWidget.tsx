import React from 'react';
import { Card, Typography } from 'antd';
import { motion } from 'framer-motion';

interface MetricWidgetProps {
  title: string;
  value: number | string;
  subtitle?: string;
  icon?: React.ReactNode;
  accentColor?: string;
  softBg?: string;
  onClick?: () => void;
}

export const MetricWidget: React.FC<MetricWidgetProps> = ({
  title,
  value,
  subtitle,
  icon,
  accentColor = '#032DA1',
  softBg = '#EEF3FF',
  onClick,
}) => {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.28 } },
      }}
      whileHover={{ y: -4, transition: { duration: 0.16 } }}
      whileTap={onClick ? { scale: 0.99 } : undefined}
      onClick={onClick}
      style={{ cursor: onClick ? 'pointer' : 'default', height: '100%' }}
    >
      <Card
        style={{
          borderRadius: 14,
          borderColor: '#D5DFF2',
          borderTop: `3px solid ${accentColor}`,
          height: '100%',
          boxShadow: '0 6px 20px rgba(36, 22, 101, 0.05)',
          background: 'linear-gradient(180deg, #ffffff 0%, #fcfcff 100%)',
        }}
        styles={{
          body: {
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            height: '100%',
          },
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div>
            <Typography.Text
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: '#6b6b85',
                textTransform: 'uppercase',
                letterSpacing: 0.4,
                display: 'block',
                marginBottom: 6,
              }}
            >
              {title}
            </Typography.Text>
            <div
              style={{
                fontSize: 28,
                fontWeight: 700,
                color: '#021D6E',
                lineHeight: 1.1,
                letterSpacing: '-0.02em',
              }}
            >
              {typeof value === 'number' ? value.toLocaleString() : value}
            </div>
          </div>

          {icon && (
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: softBg,
                color: accentColor,
                border: '1px solid rgba(94, 45, 216, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 19,
                flexShrink: 0,
              }}
            >
              {icon}
            </div>
          )}
        </div>

        {subtitle && (
          <div
            style={{
              marginTop: 12,
              paddingTop: 10,
              borderTop: '1px solid #F1F5F9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
            }}
          >
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {subtitle}
            </Typography.Text>
            {onClick && (
              <span style={{ fontSize: 11, fontWeight: 600, color: accentColor }}>View →</span>
            )}
          </div>
        )}
      </Card>
    </motion.div>
  );
};
