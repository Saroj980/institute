import React from 'react';
import { ClockCircleOutlined } from '@ant-design/icons';
import { TimePicker } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';

export function formatTime12h(value?: string | null): string {
  if (!value || !String(value).trim()) return '—';
  const d = dayjs(value, ['HH:mm:ss', 'HH:mm', 'hh:mm A', 'h:mm A'], true);
  if (d.isValid()) return d.format('hh:mm A');
  const loose = dayjs(`2000-01-01 ${value}`);
  return loose.isValid() ? loose.format('hh:mm A') : String(value);
}

export interface TimePickerInputProps {
  value?: string | null;
  onChange?: (value: string) => void;
  placeholder?: string;
  size?: 'small' | 'middle' | 'large';
  disabled?: boolean;
  allowClear?: boolean;
  minuteStep?: 1 | 5 | 10 | 15;
  use12Hours?: boolean;
  style?: React.CSSProperties;
}

/**
 * Reusable ERP Time Picker widget.
 * Accepts and emits 24-hour "HH:mm" strings while displaying a clean 12-hour AM/PM picker UI.
 */
export const TimePickerInput: React.FC<TimePickerInputProps> = ({
  value,
  onChange,
  placeholder = 'Select time',
  size = 'middle',
  disabled = false,
  allowClear = true,
  minuteStep = 1,
  use12Hours = true,
  style,
}) => {
  const parsedValue: Dayjs | null = React.useMemo(() => {
    if (!value || !String(value).trim()) return null;
    const d = dayjs(value, ['HH:mm:ss', 'HH:mm', 'hh:mm A', 'h:mm A'], true);
    if (d.isValid()) return d;
    const loose = dayjs(`2000-01-01 ${value}`);
    return loose.isValid() ? loose : null;
  }, [value]);

  return (
    <TimePicker
      value={parsedValue}
      onChange={(dt) => onChange?.(dt ? dt.format('HH:mm') : '')}
      format={use12Hours ? 'hh:mm A' : 'HH:mm'}
      use12Hours={use12Hours}
      minuteStep={minuteStep}
      needConfirm={false}
      showNow
      allowClear={allowClear}
      disabled={disabled}
      size={size}
      placeholder={placeholder}
      suffixIcon={<ClockCircleOutlined style={{ color: '#64748B' }} />}
      style={{ width: '100%', ...style }}
    />
  );
};
