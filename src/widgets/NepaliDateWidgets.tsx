import React, { useMemo, useState } from 'react';
import { CalendarOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { Button, Card, Col, DatePicker, Input, Popover, Row, Select, Space, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import NepaliDate from 'nepali-date-converter';

const BS_MONTHS_EN = [
  'Baisakh',
  'Jestha',
  'Ashadh',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function formatBsDate(adInput?: string | Date | null, nepaliScript = false): string {
  if (!adInput) return '—';
  try {
    const d = adInput instanceof Date ? adInput : new Date(adInput);
    if (Number.isNaN(d.getTime())) return '—';
    const nd = new NepaliDate(d);
    if (nepaliScript) {
      return nd.format('YYYY MMMM DD', 'np');
    }
    return `${nd.getYear()} ${BS_MONTHS_EN[nd.getMonth()]} ${nd.getDate()}`;
  } catch {
    return '—';
  }
}

export function formatBsCompact(adInput?: string | Date | null): string {
  if (!adInput) return '—';
  try {
    const d = adInput instanceof Date ? adInput : new Date(adInput);
    if (Number.isNaN(d.getTime())) return '—';
    return new NepaliDate(d).format('YYYY-MM-DD');
  } catch {
    return '—';
  }
}

export const DualDateText: React.FC<{ value?: string | Date | null; inline?: boolean }> = ({
  value,
  inline = false,
}) => {
  if (!value) return <span>—</span>;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return <span>{String(value)}</span>;

  const bs = formatBsCompact(d);
  const ad = dayjs(d).format('YYYY-MM-DD');

  if (inline) {
    return (
      <span>
        <strong>{bs} BS</strong>{' '}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          ({ad})
        </Typography.Text>
      </span>
    );
  }

  return (
    <div style={{ lineHeight: 1.3 }}>
      <div style={{ fontWeight: 600, fontSize: 12.5, color: '#032DA1' }}>{bs} BS</div>
      <div style={{ fontSize: 11.5, color: '#64748B' }}>{ad} AD</div>
    </div>
  );
};

export const NepaliCalendarPreviewWidget: React.FC = () => {
  const today = useMemo(() => new Date(), []);
  const todayBs = useMemo(() => new NepaliDate(today), [today]);

  const [viewYear, setViewYear] = useState<number>(todayBs.getYear());
  const [viewMonth, setViewMonth] = useState<number>(todayBs.getMonth());
  const [converterAd, setConverterAd] = useState<dayjs.Dayjs>(dayjs(today));

  const calendarCells = useMemo(() => {
    const firstDay = new NepaliDate(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const cells: Array<{ bsDay: number; adDay: number; isToday: boolean } | null> = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push(null);
    }

    for (let day = 1; day <= 32; day++) {
      try {
        const candidate = new NepaliDate(viewYear, viewMonth, day);
        if (candidate.getMonth() !== viewMonth || candidate.getYear() !== viewYear) {
          break;
        }
        const jsD = candidate.toJsDate();
        const isToday =
          viewYear === todayBs.getYear() &&
          viewMonth === todayBs.getMonth() &&
          day === todayBs.getDate();

        cells.push({
          bsDay: day,
          adDay: jsD.getDate(),
          isToday,
        });
      } catch {
        break;
      }
    }

    return cells;
  }, [viewYear, viewMonth, todayBs]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={14}>
        <Card
          size="small"
          title={
            <Space>
              <CalendarOutlined style={{ color: '#032DA1' }} />
              <span>
                {BS_MONTHS_EN[viewMonth]} {viewYear} BS
              </span>
            </Space>
          }
          extra={
            <Space size={4}>
              <Button size="small" icon={<LeftOutlined />} onClick={prevMonth} />
              <Button
                size="small"
                onClick={() => {
                  setViewYear(todayBs.getYear());
                  setViewMonth(todayBs.getMonth());
                }}
              >
                Today
              </Button>
              <Button size="small" icon={<RightOutlined />} onClick={nextMonth} />
            </Space>
          }
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 6,
              textAlign: 'center',
            }}
          >
            {WEEKDAYS.map((w) => (
              <div key={w} style={{ fontSize: 11.5, fontWeight: 600, color: '#64748B', paddingBottom: 4 }}>
                {w}
              </div>
            ))}
            {calendarCells.map((cell, idx) =>
              cell ? (
                <div
                  key={`${viewYear}-${viewMonth}-${cell.bsDay}`}
                  style={{
                    borderRadius: 8,
                    padding: '6px 4px',
                    background: cell.isToday ? '#032DA1' : '#F8FAFC',
                    color: cell.isToday ? '#FFFFFF' : '#0F172A',
                    border: `1px solid ${cell.isToday ? '#032DA1' : '#E5EAF2'}`,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{cell.bsDay}</div>
                  <div
                    style={{
                      fontSize: 10,
                      color: cell.isToday ? 'rgba(255,255,255,0.82)' : '#64748B',
                    }}
                  >
                    {cell.adDay}
                  </div>
                </div>
              ) : (
                <div key={`empty-${idx}`} />
              )
            )}
          </div>
        </Card>
      </Col>

      <Col xs={24} lg={10}>
        <Card size="small" title="Today & Live AD ↔ BS Converter">
          <div style={{ marginBottom: 14, padding: 12, borderRadius: 10, background: '#EEF2FF' }}>
            <div style={{ fontSize: 11.5, color: '#475569' }}>Today (Bikram Sambat)</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#032DA1' }}>
              {formatBsDate(today, false)} BS
            </div>
            <div style={{ fontSize: 14, color: '#0F172A', marginTop: 2 }}>
              {formatBsDate(today, true)}
            </div>
            <Tag color="blue" style={{ marginTop: 6 }}>
              AD: {dayjs(today).format('YYYY-MM-DD')}
            </Tag>
          </div>

          <Typography.Text strong style={{ display: 'block', marginBottom: 6 }}>
            Test AD → BS Conversion
          </Typography.Text>
          <DatePicker
            value={converterAd}
            onChange={(d) => d && setConverterAd(d)}
            style={{ width: '100%', marginBottom: 10 }}
          />
          <div style={{ fontSize: 13 }}>
            Converted BS:{' '}
            <strong style={{ color: '#032DA1' }}>
              {formatBsDate(converterAd.toDate(), false)} ({formatBsDate(converterAd.toDate(), true)})
            </strong>
          </div>
        </Card>
      </Col>
    </Row>
  );
};

export function bsToAdString(bsInput?: string | null): string | null {
  if (!bsInput) return null;
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(bsInput.trim());
  if (!match) return null;
  const [, yStr, mStr, dStr] = match;
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 32) return null;
  try {
    const jsDate = new NepaliDate(y, m - 1, d).toJsDate();
    return dayjs(jsDate).format('YYYY-MM-DD');
  } catch {
    return null;
  }
}

export interface DualDateValue {
  ad?: string | null;
  bs?: string | null;
}

export const DualDatePicker: React.FC<{
  value?: DualDateValue | string | null;
  onChange?: (val: DualDateValue) => void;
}> = ({ value, onChange }) => {
  const adStr = typeof value === 'string' ? value : value?.ad || null;
  const bsStr = typeof value === 'string' ? (value ? formatBsCompact(value) : '') : value?.bs || (adStr ? formatBsCompact(adStr) : '');

  const [bsInput, setBsInput] = useState<string>(bsStr || '');

  React.useEffect(() => {
    setBsInput(bsStr || '');
  }, [bsStr]);

  const parsedBs = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(bsInput || '');
  const bsYear = parsedBs ? Number(parsedBs[1]) : new NepaliDate().getYear();
  const bsMonth = parsedBs ? Number(parsedBs[2]) : new NepaliDate().getMonth() + 1;
  const bsDay = parsedBs ? Number(parsedBs[3]) : new NepaliDate().getDate();

  const emitBs = (y: number, m: number, d: number) => {
    const formatted = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    setBsInput(formatted);
    const convertedAd = bsToAdString(formatted);
    if (convertedAd) {
      onChange?.({ ad: convertedAd, bs: formatted });
    }
  };

  return (
    <Row gutter={8}>
      <Col span={12}>
        <DatePicker
          style={{ width: '100%' }}
          placeholder="AD (YYYY-MM-DD)"
          value={adStr ? dayjs(adStr) : null}
          onChange={(d) => {
            if (!d) {
              setBsInput('');
              onChange?.({ ad: null, bs: null });
              return;
            }
            const nextAd = d.format('YYYY-MM-DD');
            const nextBs = formatBsCompact(d.toDate());
            setBsInput(nextBs === '—' ? '' : nextBs);
            onChange?.({ ad: nextAd, bs: nextBs === '—' ? null : nextBs });
          }}
        />
      </Col>
      <Col span={12}>
        <Input
          placeholder="BS (YYYY-MM-DD)"
          value={bsInput}
          onChange={(e) => {
            const raw = e.target.value;
            setBsInput(raw);
            if (!raw.trim()) {
              onChange?.({ ad: null, bs: null });
              return;
            }
            const convertedAd = bsToAdString(raw);
            if (convertedAd) {
              onChange?.({ ad: convertedAd, bs: raw.trim() });
            }
          }}
          suffix={
            <Popover
              trigger="click"
              title="Select BS Date"
              content={
                <Space>
                  <Select
                    size="small"
                    style={{ width: 82 }}
                    value={bsYear}
                    onChange={(y) => emitBs(y, bsMonth, bsDay)}
                    options={Array.from({ length: 100 }, (_, i) => 1990 + i).map((y) => ({ value: y, label: String(y) }))}
                  />
                  <Select
                    size="small"
                    style={{ width: 100 }}
                    value={bsMonth}
                    onChange={(m) => emitBs(bsYear, m, bsDay)}
                    options={BS_MONTHS_EN.map((name, idx) => ({ value: idx + 1, label: name }))}
                  />
                  <Select
                    size="small"
                    style={{ width: 64 }}
                    value={bsDay}
                    onChange={(d) => emitBs(bsYear, bsMonth, d)}
                    options={Array.from({ length: 32 }, (_, i) => i + 1).map((d) => ({ value: d, label: String(d) }))}
                  />
                </Space>
              }
            >
              <CalendarOutlined style={{ cursor: 'pointer', color: '#032DA1' }} />
            </Popover>
          }
        />
      </Col>
    </Row>
  );
};
