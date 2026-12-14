import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  MobileOutlined,
  PhoneOutlined,
  SaveOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Empty,
  Input,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { tenantClient } from '../../shared/api/tenantClient';
import {
  AnimatedCard,
  AnimatedPage,
  AttendanceDeviceModal,
  AttendanceStatusSelector,
  DualDatePicker,
  type DualDateValue,
  type RegisteredDeviceInfo,
  TimePickerInput,
  formatBsCompact,
  formatTime12h,
  notify,
} from '../../widgets';

interface MatchedRule {
  id: number;
  rule_name?: string | null;
  shift: string;
  start_time: string;
  end_time: string;
  late_after_time: string;
  half_day_before_time?: string | null;
}

interface StaffAttendanceRow {
  staff_profile_id: number;
  person_id: number;
  employee_code?: string | null;
  employment_type: string;
  is_part_time: boolean;
  full_name_en: string;
  primary_phone?: string | null;
  branch_id?: number | null;
  branch_code?: string | null;
  branch_name?: string | null;
  designation_name?: string | null;
  department_name?: string | null;
  matched_rule?: MatchedRule | null;
  check_in_time?: string | null;
  check_out_time?: string | null;
  status: string;
  source?: string;
  early_checkout_confirmed?: boolean;
  remarks?: string;
  registered_device?: RegisteredDeviceInfo | null;
}

interface StaffFormState {
  check_in_time: string;
  check_out_time: string;
  status: string;
  early_checkout_confirmed: boolean;
  remarks: string;
}

export const TenantStaffAttendancePage: React.FC = () => {
  const queryClient = useQueryClient();
  const [branchId, setBranchId] = useState<number | undefined>();
  const [search, setSearch] = useState('');
  const [dateDual, setDateDual] = useState<DualDateValue>(() => {
    const today = dayjs().format('YYYY-MM-DD');
    return { ad: today, bs: formatBsCompact(today) };
  });
  const [records, setRecords] = useState<Record<number, StaffFormState>>({});
  const [deviceTarget, setDeviceTarget] = useState<{
    personId: number;
    memberName: string;
    memberCode?: string | null;
    existingDevice?: RegisteredDeviceInfo | null;
  } | null>(null);

  const settingsQuery = useQuery({
    queryKey: ['tenant-attendance-settings'],
    queryFn: async () =>
      (await tenantClient.get<{ data: { branches: Array<{ id: number; code: string; name: string }> } }>('/tenant/attendance/settings')).data.data,
  });

  const staffQuery = useQuery({
    queryKey: ['tenant-staff-attendance', dateDual.ad, branchId],
    enabled: Boolean(dateDual.ad),
    queryFn: async () =>
      (
        await tenantClient.get<{ data: StaffAttendanceRow[] }>('/tenant/attendance/staff', {
          params: {
            attendance_date_ad: dateDual.ad,
            ...(branchId ? { branch_id: branchId } : {}),
          },
        })
      ).data.data,
  });

  useEffect(() => {
    if (staffQuery.data) {
      const next: Record<number, StaffFormState> = {};
      staffQuery.data.forEach((row) => {
        next[row.staff_profile_id] = {
          check_in_time: row.check_in_time || '',
          check_out_time: row.check_out_time || '',
          status: row.status || 'present',
          early_checkout_confirmed: Boolean(row.early_checkout_confirmed),
          remarks: row.remarks || '',
        };
      });
      setRecords(next);
    }
  }, [staffQuery.data]);

  const toggleEmploymentMutation = useMutation({
    mutationFn: async ({ staffId, employmentType }: { staffId: number; employmentType: 'part_time' | 'full_time' }) =>
      (
        await tenantClient.patch(`/tenant/attendance/staff/${staffId}/employment-type`, {
          employment_type: employmentType,
        })
      ).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      void queryClient.invalidateQueries({ queryKey: ['tenant-staff-attendance'] });
    },
    onError: (err: any) => notify.error('Update Failed', err?.response?.data?.message || 'Could not update employment type.'),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const list = staffQuery.data || [];
      const payloadRecords = list.map((row) => {
        const st = records[row.staff_profile_id] || {
          check_in_time: '',
          check_out_time: '',
          status: 'present',
          early_checkout_confirmed: false,
          remarks: '',
        };
        return {
          staff_profile_id: row.staff_profile_id,
          branch_id: row.branch_id ?? null,
          attendance_rule_id: row.matched_rule?.id ?? null,
          check_in_time: st.check_in_time || null,
          check_out_time: st.check_out_time || null,
          status: st.status,
          early_checkout_confirmed: st.early_checkout_confirmed,
          remarks: st.remarks || null,
        };
      });
      return (
        await tenantClient.post('/tenant/attendance/staff', {
          attendance_date_ad: dateDual.ad,
          attendance_date_bs: dateDual.bs,
          records: payloadRecords,
        })
      ).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      void queryClient.invalidateQueries({ queryKey: ['tenant-staff-attendance'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not save staff attendance.'),
  });

  const updateRowState = (id: number, patch: Partial<StaffFormState>) => {
    setRecords((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {
          check_in_time: '',
          check_out_time: '',
          status: 'present',
          early_checkout_confirmed: false,
          remarks: '',
        }),
        ...patch,
      },
    }));
  };

  const handleCheckInChange = (row: StaffAttendanceRow, val: string) => {
    const id = row.staff_profile_id;
    let nextStatus = records[id]?.status || 'present';
    if (val && !row.is_part_time && row.matched_rule?.late_after_time) {
      if (val > row.matched_rule.late_after_time && nextStatus === 'present') {
        nextStatus = 'late';
      } else if (val <= row.matched_rule.late_after_time && nextStatus === 'late') {
        nextStatus = 'present';
      }
    }
    updateRowState(id, { check_in_time: val, status: nextStatus });
  };

  const handleCheckOutChange = (row: StaffAttendanceRow, val: string) => {
    const id = row.staff_profile_id;
    updateRowState(id, { check_out_time: val });

    const cutoff = row.matched_rule?.half_day_before_time || row.matched_rule?.end_time;
    if (val && !row.is_part_time && cutoff && val < cutoff) {
      Modal.confirm({
        title: 'Early Check-Out Detected',
        icon: <ExclamationCircleOutlined className="text-amber-500" />,
        content: (
          <div style={{ fontSize: 13 }}>
            <p>
              <strong>{row.full_name_en}</strong> checked out at <strong>{formatTime12h(val)}</strong>, which is before the
              scheduled end time (<strong>{formatTime12h(cutoff)}</strong>).
            </p>
            <p style={{ color: '#475569' }}>Do you want to assign this staff member as Half Day?</p>
          </div>
        ),
        okText: 'Yes, Mark Half Day',
        cancelText: 'Keep Current Status',
        onOk: () => {
          updateRowState(id, {
            check_out_time: val,
            status: 'half_day',
            early_checkout_confirmed: true,
          });
        },
      });
    }
  };

  const markAllPresent = () => {
    const list = staffQuery.data || [];
    setRecords((prev) => {
      const next = { ...prev };
      list.forEach((row) => {
        const cur = next[row.staff_profile_id] || {
          check_in_time: '',
          check_out_time: '',
          status: 'present',
          early_checkout_confirmed: false,
          remarks: '',
        };
        next[row.staff_profile_id] = {
          ...cur,
          status: 'present',
          early_checkout_confirmed: false,
        };
      });
      return next;
    });
  };

  const filtered = useMemo(() => {
    const list = staffQuery.data || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.full_name_en.toLowerCase().includes(q) ||
        (r.employee_code || '').toLowerCase().includes(q) ||
        (r.designation_name || '').toLowerCase().includes(q) ||
        (r.department_name || '').toLowerCase().includes(q),
    );
  }, [staffQuery.data, search]);

  const counts = useMemo(() => {
    const vals = Object.values(records);
    return {
      total: (staffQuery.data || []).length,
      present: vals.filter((v) => v.status === 'present').length,
      late: vals.filter((v) => v.status === 'late').length,
      halfDay: vals.filter((v) => v.status === 'half_day').length,
      absent: vals.filter((v) => v.status === 'absent').length,
    };
  }, [records, staffQuery.data]);

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={3} style={{ margin: 0 }}>
              Non-Teaching Staff Attendance
            </Typography.Title>
            <Typography.Text type="secondary">
              Regular staff follow institution timing rules. Part-time staff have no time restrictions.
            </Typography.Text>
          </div>
          <Space wrap>
            <Button icon={<CheckCircleOutlined />} onClick={markAllPresent} disabled={!filtered.length}>
              Mark All Present
            </Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={saveMutation.isPending}
              disabled={!staffQuery.data?.length}
              onClick={() => saveMutation.mutate()}
            >
              Save Attendance
            </Button>
          </Space>
        </div>

        <AnimatedCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <Space wrap>
              <DualDatePicker value={dateDual} onChange={setDateDual} />
              <Select
                allowClear
                placeholder="All Branches"
                style={{ width: 210 }}
                value={branchId}
                onChange={(v) => setBranchId(v)}
                options={(settingsQuery.data?.branches || []).map((b) => ({
                  value: b.id,
                  label: `${b.code} — ${b.name}`,
                }))}
              />
              <Input
                allowClear
                prefix={<SearchOutlined style={{ color: '#94A3B8' }} />}
                placeholder="Search staff, code, designation..."
                style={{ width: 250 }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Space>
            <Space wrap size={6}>
              <Tag color="blue">Total: {counts.total}</Tag>
              <Tag color="green">Present: {counts.present}</Tag>
              <Tag color="orange">Late: {counts.late}</Tag>
              <Tag color="gold">Half Day: {counts.halfDay}</Tag>
              <Tag color="red">Absent: {counts.absent}</Tag>
            </Space>
          </div>

          {!filtered.length && !staffQuery.isLoading ? (
            <Empty description="No active non-teaching staff found for the selected filter." />
          ) : (
            <Table
              rowKey="staff_profile_id"
              loading={staffQuery.isLoading}
              dataSource={filtered}
              pagination={{ pageSize: 20, showSizeChanger: true }}
              scroll={{ x: 1120 }}
              size="middle"
              columns={[
                {
                  title: 'Staff & Contact',
                  key: 'staff',
                  width: 240,
                  render: (_: unknown, row: StaffAttendanceRow) => (
                    <div>
                      <div style={{ fontWeight: 600, color: '#0F172A', fontSize: 13.5 }}>{row.full_name_en}</div>
                      <div style={{ fontSize: 12, color: '#475569', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <PhoneOutlined style={{ fontSize: 11, color: '#64748B' }} />
                        <span>{row.primary_phone || 'No Contact'}</span>
                      </div>
                      <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                        {row.employee_code || 'No Code'} {row.branch_code ? `• ${row.branch_code}` : ''}
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Designation & Dept',
                  key: 'desig',
                  width: 190,
                  render: (_: unknown, row: StaffAttendanceRow) => (
                    <div style={{ fontSize: 12 }}>
                      <div style={{ fontWeight: 500, color: '#0F172A' }}>{row.designation_name || '—'}</div>
                      <div style={{ color: '#64748B', fontSize: 11.5 }}>{row.department_name || 'General Staff'}</div>
                    </div>
                  ),
                },
                {
                  title: 'Mode',
                  key: 'mode',
                  width: 145,
                  render: (_: unknown, row: StaffAttendanceRow) => (
                    <Tooltip title="Toggle Regular vs Part-Time (Part-Time has no time restrictions)">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Switch
                          size="small"
                          checked={row.is_part_time}
                          loading={toggleEmploymentMutation.isPending}
                          onChange={(checked) =>
                            toggleEmploymentMutation.mutate({
                              staffId: row.staff_profile_id,
                              employmentType: checked ? 'part_time' : 'full_time',
                            })
                          }
                        />
                        <Tag color={row.is_part_time ? 'purple' : 'geekblue'} style={{ margin: 0 }}>
                          {row.is_part_time ? 'Part-Time' : 'Regular'}
                        </Tag>
                      </div>
                    </Tooltip>
                  ),
                },
                {
                  title: 'Timing Rule',
                  key: 'rule',
                  width: 240,
                  render: (_: unknown, row: StaffAttendanceRow) => {
                    if (row.is_part_time && !row.matched_rule) {
                      return (
                        <Tag color="cyan" icon={<ClockCircleOutlined />}>
                          No Time Restriction
                        </Tag>
                      );
                    }
                    return row.matched_rule ? (
                      <div style={{ fontSize: 12 }}>
                        <div style={{ fontWeight: 500, color: '#1E293B' }}>
                          {row.matched_rule.rule_name || 'Institution Timing'}
                        </div>
                        <div style={{ color: '#64748B', marginTop: 2, fontSize: 11.5 }}>
                          In: <strong>{formatTime12h(row.matched_rule.start_time)}</strong> | Late:{' '}
                          <strong>{formatTime12h(row.matched_rule.late_after_time)}</strong> | Out:{' '}
                          <strong>{formatTime12h(row.matched_rule.end_time)}</strong>
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: '#D97706', fontSize: 11.5 }}>No rule matched</span>
                    );
                  },
                },
                {
                  title: 'Check In',
                  key: 'check_in',
                  width: 145,
                  render: (_: unknown, row: StaffAttendanceRow) => (
                    <TimePickerInput
                      size="small"
                      placeholder="In time"
                      value={records[row.staff_profile_id]?.check_in_time || ''}
                      onChange={(val) => handleCheckInChange(row, val)}
                    />
                  ),
                },
                {
                  title: 'Check Out',
                  key: 'check_out',
                  width: 145,
                  render: (_: unknown, row: StaffAttendanceRow) => (
                    <TimePickerInput
                      size="small"
                      placeholder="Out time"
                      value={records[row.staff_profile_id]?.check_out_time || ''}
                      onChange={(val) => handleCheckOutChange(row, val)}
                    />
                  ),
                },
                {
                  title: 'Status',
                  key: 'status',
                  width: 170,
                  render: (_: unknown, row: StaffAttendanceRow) => (
                    <AttendanceStatusSelector
                      value={records[row.staff_profile_id]?.status || 'present'}
                      options={['present', 'late', 'half_day', 'absent', 'on_leave']}
                      onChange={(val) =>
                        updateRowState(row.staff_profile_id, {
                          status: val,
                          early_checkout_confirmed: val === 'half_day' ? records[row.staff_profile_id]?.early_checkout_confirmed : false,
                        })
                      }
                    />
                  ),
                },
                {
                  title: 'Remarks',
                  key: 'remarks',
                  width: 170,
                  render: (_: unknown, row: StaffAttendanceRow) => (
                    <Input
                      size="small"
                      placeholder="Optional note..."
                      value={records[row.staff_profile_id]?.remarks || ''}
                      onChange={(e) => updateRowState(row.staff_profile_id, { remarks: e.target.value })}
                    />
                  ),
                },
                {
                  title: 'App Device',
                  key: 'device',
                  width: 125,
                  render: (_: unknown, row: StaffAttendanceRow) => (
                    <Button
                      size="small"
                      type={row.registered_device ? 'default' : 'dashed'}
                      icon={<MobileOutlined style={{ color: row.registered_device ? '#16A34A' : undefined }} />}
                      onClick={() =>
                        setDeviceTarget({
                          personId: row.person_id,
                          memberName: row.full_name_en,
                          memberCode: row.employee_code,
                          existingDevice: row.registered_device,
                        })
                      }
                    >
                      {row.registered_device ? 'Device' : 'Register'}
                    </Button>
                  ),
                },
              ]}
            />
          )}
        </AnimatedCard>
      </div>

      <AttendanceDeviceModal
        open={Boolean(deviceTarget)}
        onClose={() => setDeviceTarget(null)}
        personId={deviceTarget?.personId}
        personType="staff"
        memberName={deviceTarget?.memberName}
        memberCode={deviceTarget?.memberCode}
        existingDevice={deviceTarget?.existingDevice}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ['tenant-staff-attendance'] });
          void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-devices'] });
        }}
      />
    </AnimatedPage>
  );
};
