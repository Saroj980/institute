import React from 'react';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Card, Col, Progress, Row, Tag, Tooltip, Typography } from 'antd';
import { motion } from 'framer-motion';

export interface DistributionSegment {
  label: string;
  count: number;
  color: string;
}

export const DistributionInfographic: React.FC<{
  title: string;
  subtitle?: string;
  segments: DistributionSegment[];
}> = ({ title, subtitle, segments }) => {
  const total = segments.reduce((acc, s) => acc + s.count, 0);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <Card
        style={{
          borderRadius: 12,
          borderColor: '#E5EAF2',
          height: '100%',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
        }}
        styles={{ body: { padding: '16px 20px' } }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
          <div>
            <Typography.Text strong style={{ fontSize: 14, display: 'block' }}>
              {title}
            </Typography.Text>
            {subtitle && (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {subtitle}
              </Typography.Text>
            )}
          </div>
          <Typography.Text strong style={{ fontSize: 18, color: '#032DA1' }}>
            {total.toLocaleString()}
          </Typography.Text>
        </div>

        <div
          style={{
            display: 'flex',
            height: 10,
            borderRadius: 999,
            overflow: 'hidden',
            background: '#EEF1F6',
            marginBottom: 14,
            gap: 2,
          }}
        >
          {segments.map((seg) => {
            const pct = total > 0 ? (seg.count / total) * 100 : 0;
            if (pct <= 0) return null;
            return (
              <Tooltip key={seg.label} title={`${seg.label}: ${seg.count} (${pct.toFixed(1)}%)`}>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  style={{ background: seg.color, height: '100%' }}
                />
              </Tooltip>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {segments.map((seg) => (
            <div key={seg.label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: seg.color,
                  display: 'inline-block',
                }}
              />
              <span style={{ color: '#475569' }}>{seg.label}:</span>
              <strong style={{ color: '#0F172A' }}>{seg.count}</strong>
            </div>
          ))}
        </div>
      </Card>
    </motion.div>
  );
};

export const RingStatInfographic: React.FC<{
  title: string;
  percent: number;
  centerLabel?: string;
  caption: string;
  strokeColor?: string;
}> = ({ title, percent, centerLabel, caption, strokeColor = '#032DA1' }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35 }}
    style={{ height: '100%' }}
  >
    <Card
      style={{
        borderRadius: 12,
        borderColor: '#E5EAF2',
        height: '100%',
        boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
      }}
      styles={{ body: { padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16 } }}
    >
      <Progress
        type="circle"
        percent={Math.round(percent)}
        size={68}
        strokeColor={strokeColor}
        format={(p) => <span style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>{centerLabel ?? `${p}%`}</span>}
      />
      <div>
        <Typography.Text strong style={{ fontSize: 14, display: 'block' }}>
          {title}
        </Typography.Text>
        <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
          {caption}
        </Typography.Text>
      </div>
    </Card>
  </motion.div>
);

export interface ColumnBarItem {
  label: string;
  value: number;
  color?: string;
  hint?: string;
}

export const ColumnBarInfographic: React.FC<{
  title: string;
  subtitle?: string;
  items: ColumnBarItem[];
}> = ({ title, subtitle, items }) => {
  const max = Math.max(...items.map((i) => i.value), 1);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.38 }}>
      <Card
        style={{
          borderRadius: 12,
          borderColor: '#E5EAF2',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
        }}
        styles={{ body: { padding: '18px 22px' } }}
      >
        <div style={{ marginBottom: 14 }}>
          <Typography.Text strong style={{ fontSize: 14.5, display: 'block' }}>
            {title}
          </Typography.Text>
          {subtitle && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {subtitle}
            </Typography.Text>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${Math.max(items.length, 1)}, minmax(0, 1fr))`,
            gap: 10,
            alignItems: 'end',
            paddingTop: 4,
          }}
        >
          {items.map((item, idx) => {
            const heightPct = Math.max((item.value / max) * 100, item.value > 0 ? 14 : 6);
            return (
              <Tooltip key={item.label} title={item.hint || `${item.label}: ${item.value}`}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0 }}>
                  <Typography.Text strong style={{ fontSize: 13, marginBottom: 6, color: '#0F172A', lineHeight: 1 }}>
                    {item.value}
                  </Typography.Text>
                  <div
                    style={{
                      width: '100%',
                      height: 88,
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'center',
                    }}
                  >
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${heightPct}%` }}
                      transition={{ duration: 0.5, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                      style={{
                        width: '100%',
                        maxWidth: 42,
                        borderRadius: '8px 8px 4px 4px',
                        background: item.color || '#032DA1',
                        minHeight: 6,
                      }}
                    />
                  </div>
                  <Typography.Text
                    type="secondary"
                    style={{
                      fontSize: 11.5,
                      marginTop: 8,
                      lineHeight: 1.25,
                      textAlign: 'center',
                      wordBreak: 'break-word',
                    }}
                  >
                    {item.label}
                  </Typography.Text>
                </div>
              </Tooltip>
            );
          })}
        </div>
      </Card>
    </motion.div>
  );
};

export interface PipelineStage {
  label: string;
  value: number | string;
  subtext?: string;
  accent: string;
}

export const PipelineFlowInfographic: React.FC<{
  title: string;
  stages: PipelineStage[];
}> = ({ title, stages }) => (
  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.38 }}>
    <Card
      style={{
        borderRadius: 12,
        borderColor: '#E5EAF2',
        boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
      }}
      styles={{ body: { padding: '16px 20px' } }}
    >
      <Typography.Text strong style={{ fontSize: 14, display: 'block', marginBottom: 12 }}>
        {title}
      </Typography.Text>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        {stages.map((stage, idx) => (
          <React.Fragment key={stage.label}>
            <div
              style={{
                flex: '1 1 150px',
                background: '#F8FAFC',
                border: '1px solid #E5EAF2',
                borderTop: `3px solid ${stage.accent}`,
                borderRadius: 10,
                padding: '10px 14px',
              }}
            >
              <div style={{ fontSize: 11.5, color: '#64748B', fontWeight: 500 }}>{stage.label}</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#0F172A', lineHeight: 1.25 }}>
                {stage.value}
              </div>
              {stage.subtext && (
                <div style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>{stage.subtext}</div>
              )}
            </div>
            {idx < stages.length - 1 && (
              <ArrowRightOutlined style={{ color: '#94A3B8', fontSize: 14 }} />
            )}
          </React.Fragment>
        ))}
      </div>
    </Card>
  </motion.div>
);

export const ProvisioningInfographic: React.FC<{
  steps: Array<{ step: string; status: string; at?: string }>;
}> = ({ steps }) => {
  const labels: Record<string, string> = {
    create_tenant_database: '1. Create Tenant DB',
    run_migrations: '2. Run Schema Migrations',
    seed_master_and_admin: '3. Seed Master & Admin',
    assign_subscription_and_modules: '4. Assign Plan & Modules',
    verify_and_activate: '5. Verify & Activate',
  };

  return (
    <Row gutter={[8, 8]}>
      {steps.map((s) => (
        <Col xs={12} sm={8} key={s.step}>
          <div
            style={{
              background: '#ECFDF3',
              border: '1px solid #A6F4C5',
              borderRadius: 10,
              padding: '8px 10px',
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 600, color: '#027A48' }}>
              {labels[s.step] || s.step}
            </div>
            <Tag color="success" style={{ marginTop: 4, fontSize: 11 }}>
              {s.status}
            </Tag>
          </div>
        </Col>
      ))}
    </Row>
  );
};

export interface PieSliceItem {
  label: string;
  value: number;
  color: string;
}

export const PieDonutInfographic: React.FC<{
  title: string;
  subtitle?: string;
  slices: PieSliceItem[];
  centerLabel?: string;
}> = ({ title, subtitle, slices, centerLabel }) => {
  const total = slices.reduce((acc, s) => acc + Math.max(0, Number(s.value || 0)), 0);
  const radius = 52;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} style={{ height: '100%' }}>
      <Card
        style={{
          borderRadius: 12,
          borderColor: '#E5EAF2',
          height: '100%',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
        }}
        styles={{ body: { padding: '16px 20px' } }}
      >
        <div style={{ marginBottom: 14 }}>
          <Typography.Text strong style={{ fontSize: 14, display: 'block' }}>
            {title}
          </Typography.Text>
          {subtitle && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {subtitle}
            </Typography.Text>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', width: 136, height: 136, flexShrink: 0 }}>
            <svg width="136" height="136" viewBox="0 0 136 136" style={{ transform: 'rotate(-90deg)' }}>
              <circle
                cx="68"
                cy="68"
                r={radius}
                fill="none"
                stroke="#EEF2F6"
                strokeWidth={strokeWidth}
              />
              {total > 0 &&
                slices.map((sl) => {
                  const val = Math.max(0, Number(sl.value || 0));
                  if (val <= 0) return null;
                  const pct = val / total;
                  const dash = pct * circumference;
                  const offset = -cumulative * circumference;
                  cumulative += pct;
                  return (
                    <Tooltip key={sl.label} title={`${sl.label}: ${val} (${(pct * 100).toFixed(1)}%)`}>
                      <circle
                        cx="68"
                        cy="68"
                        r={radius}
                        fill="none"
                        stroke={sl.color}
                        strokeWidth={strokeWidth}
                        strokeDasharray={`${dash} ${circumference}`}
                        strokeDashoffset={offset}
                      />
                    </Tooltip>
                  );
                })}
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
              }}
            >
              <span style={{ fontSize: 20, fontWeight: 700, color: '#021D6E', lineHeight: 1.1 }}>
                {total.toLocaleString()}
              </span>
              <span style={{ fontSize: 10.5, color: '#64748B', fontWeight: 600 }}>
                {centerLabel || 'Students'}
              </span>
            </div>
          </div>

          <div style={{ flex: 1, minWidth: 140, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {slices.length === 0 || total === 0 ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                No data for selected filters
              </Typography.Text>
            ) : (
              slices.map((sl) => {
                const pct = total > 0 ? ((sl.value / total) * 100).toFixed(1) : '0.0';
                return (
                  <div
                    key={sl.label}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12.5 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                      <span
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          background: sl.color,
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          color: '#334155',
                          fontWeight: 500,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {sl.label}
                      </span>
                    </div>
                    <strong style={{ color: '#021D6E', whiteSpace: 'nowrap' }}>
                      {sl.value} <span style={{ color: '#64748B', fontWeight: 400 }}>({pct}%)</span>
                    </strong>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  );
};
