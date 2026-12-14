import React from 'react';
import {
  CaretDownOutlined,
  CheckCircleFilled,
  ClockCircleFilled,
  CloseCircleFilled,
  MinusCircleFilled,
} from '@ant-design/icons';
import { Dropdown, type MenuProps } from 'antd';

export type AttendanceStatusKey = 'present' | 'absent' | 'late' | 'half_day' | 'excused' | 'on_leave';

interface StatusMeta {
  key: AttendanceStatusKey;
  label: string;
  dotColor: string;
  bg: string;
  text: string;
  border: string;
  icon: React.ReactNode;
}

const STATUS_META: Record<AttendanceStatusKey, StatusMeta> = {
  present: {
    key: 'present',
    label: 'Present',
    dotColor: '#16A34A',
    bg: '#F0FDF4',
    text: '#15803D',
    border: '#86EFAC',
    icon: <CheckCircleFilled style={{ color: '#16A34A', fontSize: 13 }} />,
  },
  late: {
    key: 'late',
    label: 'Late',
    dotColor: '#EA580C',
    bg: '#FFF7ED',
    text: '#C2410C',
    border: '#FDBA74',
    icon: <ClockCircleFilled style={{ color: '#EA580C', fontSize: 13 }} />,
  },
  half_day: {
    key: 'half_day',
    label: 'Half Day',
    dotColor: '#CA8A04',
    bg: '#FEFCE8',
    text: '#A16207',
    border: '#FDE047',
    icon: <MinusCircleFilled style={{ color: '#CA8A04', fontSize: 13 }} />,
  },
  absent: {
    key: 'absent',
    label: 'Absent',
    dotColor: '#DC2626',
    bg: '#FEF2F2',
    text: '#B91C1C',
    border: '#FCA5A5',
    icon: <CloseCircleFilled style={{ color: '#DC2626', fontSize: 13 }} />,
  },
  excused: {
    key: 'excused',
    label: 'Excused',
    dotColor: '#2563EB',
    bg: '#EFF6FF',
    text: '#1D4ED8',
    border: '#93C5FD',
    icon: <MinusCircleFilled style={{ color: '#2563EB', fontSize: 13 }} />,
  },
  on_leave: {
    key: 'on_leave',
    label: 'On Leave',
    dotColor: '#7C3AED',
    bg: '#F5F3FF',
    text: '#6D28D9',
    border: '#C4B5FD',
    icon: <MinusCircleFilled style={{ color: '#7C3AED', fontSize: 13 }} />,
  },
};

export interface AttendanceStatusSelectorProps {
  value?: string;
  onChange?: (value: AttendanceStatusKey) => void;
  options?: AttendanceStatusKey[];
  disabled?: boolean;
  style?: React.CSSProperties;
}

export const AttendanceStatusSelector: React.FC<AttendanceStatusSelectorProps> = ({
  value = 'present',
  onChange,
  options = ['present', 'absent', 'late', 'excused'],
  disabled = false,
  style,
}) => {
  const activeKey = (options.includes(value as AttendanceStatusKey) ? value : options[0]) as AttendanceStatusKey;
  const activeMeta = STATUS_META[activeKey] || STATUS_META.present;

  const menuItems: MenuProps['items'] = options.map((key) => {
    const meta = STATUS_META[key];
    return {
      key,
      label: (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '2px 4px', minWidth: 110 }}>
          {meta.icon}
          <span style={{ fontWeight: 600, fontSize: 12.5, color: meta.text }}>{meta.label}</span>
        </div>
      ),
    };
  });

  return (
    <Dropdown
      disabled={disabled}
      trigger={['click']}
      menu={{
        items: menuItems,
        selectable: true,
        selectedKeys: [activeKey],
        onClick: ({ key }) => onChange?.(key as AttendanceStatusKey),
      }}
    >
      <button
        type="button"
        disabled={disabled}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          minWidth: 128,
          height: 30,
          padding: '0 10px',
          borderRadius: 8,
          border: `1px solid ${activeMeta.border}`,
          backgroundColor: activeMeta.bg,
          color: activeMeta.text,
          fontSize: 12.5,
          fontWeight: 600,
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'all 0.15s ease',
          ...style,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              backgroundColor: activeMeta.dotColor,
              display: 'inline-block',
            }}
          />
          <span>{activeMeta.label}</span>
        </span>
        <CaretDownOutlined style={{ fontSize: 10, color: activeMeta.text, opacity: 0.85 }} />
      </button>
    </Dropdown>
  );
};
