import React, { useEffect, useState } from 'react';
import { CheckCircleOutlined, SaveOutlined, SearchOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Empty,
  Input,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, DualDatePicker, type DualDateValue, formatBsCompact, notify } from '../../widgets';

export const TenantAttendancePage: React.FC = () => {
  const queryClient = useQueryClient();
  const [sectionId, setSectionId] = useState<number | undefined>();
  const [dateDual, setDateDual] = useState<DualDateValue>(() => {
    const today = dayjs().format('YYYY-MM-DD');
    return { ad: today, bs: formatBsCompact(today) };
  });
  const [records, setRecords] = useState<Record<number, { status: string; remarks: string }>>({});
  const [search, setSearch] = useState('');

  const sectionsQuery = useQuery({
    queryKey: ['tenant-class-sections'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sections')).data.data,
  });

  useEffect(() => {
    if (!sectionId && sectionsQuery.data?.length) {
      setSectionId(sectionsQuery.data[0].id);
    }
  }, [sectionsQuery.data, sectionId]);

  const attendanceQuery = useQuery({
    queryKey: ['tenant-attendance', sectionId, dateDual.ad],
    enabled: Boolean(sectionId && dateDual.ad),
    queryFn: async () =>
      (
        await tenantClient.get<{ data: any[] }>('/tenant/attendance', {
          params: { section_id: sectionId, attendance_date_ad: dateDual.ad },
        })
      ).data.data,
  });

  useEffect(() => {
    if (attendanceQuery.data) {
      const next: Record<number, { status: string; remarks: string }> = {};
      attendanceQuery.data.forEach((st: any) => {
        next[st.student_profile_id] = { status: st.status || 'present', remarks: st.remarks || '' };
      });
      setRecords(next);
    }
  }, [attendanceQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const list = (attendanceQuery.data || []).map((st: any) => ({
        student_profile_id: st.student_profile_id,
        status: records[st.student_profile_id]?.status || 'present',
        remarks: records[st.student_profile_id]?.remarks || null,
      }));
      return (
        await tenantClient.post('/tenant/attendance/mark', {
          section_id: sectionId,
          attendance_date_ad: dateDual.ad,
          attendance_date_bs: dateDual.bs,
          records: list,
        })
      ).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-attendance'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Unable to save attendance'),
  });

  const sections = sectionsQuery.data || [];
  const students = attendanceQuery.data || [];
  const filteredStudents = students.filter((st: any) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(st.full_name_en || '').toLowerCase().includes(q) ||
      String(st.roll_number || '').toLowerCase().includes(q) ||
      String(st.student_number || '').toLowerCase().includes(q)
    );
  });

  const statusCounts = students.reduce(
    (acc: Record<string, number>, st: any) => {
      const s = records[st.student_profile_id]?.status || 'present';
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    },
    { present: 0, absent: 0, late: 0, excused: 0 }
  );

  const markAllPresent = () => {
    const next: Record<number, { status: string; remarks: string }> = {};
    students.forEach((st: any) => {
      next[st.student_profile_id] = { status: 'present', remarks: records[st.student_profile_id]?.remarks || '' };
    });
    setRecords(next);
  };

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Student Attendance (Shift &amp; Group-wise)
          </Typography.Title>
          <Typography.Text type="secondary">
            Mark daily attendance per Shift / Class Section with synchronized AD &amp; BS dates.
          </Typography.Text>
        </div>

        <Space wrap>
          <Button icon={<CheckCircleOutlined />} onClick={markAllPresent} disabled={students.length === 0}>
            Mark All Present
          </Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={saveMutation.isPending}
            disabled={!sectionId || students.length === 0}
            onClick={() => saveMutation.mutate()}
          >
            Save Attendance
          </Button>
        </Space>
      </div>

      <AnimatedCard style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ minWidth: 300 }}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
              Shift / Student Group (Section)
            </Typography.Text>
            <Select
              style={{ width: '100%' }}
              placeholder="Select a Shift / Group (create in Academics first)"
              value={sectionId}
              onChange={setSectionId}
              options={sections.map((s: any) => ({
                value: s.id,
                label: `${s.program_name} • ${s.batch_name} — ${s.name} (${s.shift}${s.time_slot ? `, ${s.time_slot}` : ''})`,
              }))}
            />
          </div>
          <div style={{ minWidth: 340 }}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
              Attendance Date (AD &amp; BS)
            </Typography.Text>
            <DualDatePicker value={dateDual} onChange={setDateDual} />
          </div>
          <div style={{ minWidth: 220, flex: 1 }}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
              Quick Filter
            </Typography.Text>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Search student or roll..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        {students.length > 0 && (
          <Space wrap style={{ marginTop: 14 }}>
            <Tag style={{ borderRadius: 6 }}>Total: {students.length}</Tag>
            <Tag color="green" style={{ borderRadius: 6 }}>Present: {statusCounts.present}</Tag>
            <Tag color="red" style={{ borderRadius: 6 }}>Absent: {statusCounts.absent}</Tag>
            <Tag color="orange" style={{ borderRadius: 6 }}>Late: {statusCounts.late}</Tag>
            <Tag color="blue" style={{ borderRadius: 6 }}>Excused: {statusCounts.excused}</Tag>
          </Space>
        )}
      </AnimatedCard>

      <AnimatedCard>
        <Table
          rowKey="student_profile_id"
          loading={attendanceQuery.isLoading}
          dataSource={filteredStudents}
          pagination={false}
          locale={{
            emptyText: (
              <Empty
                description={
                  sections.length === 0
                    ? 'Create a Shift / Student Group in Academics & Batches first.'
                    : 'No enrolled students found in this group.'
                }
              />
            ),
          }}
          columns={[
            { title: 'Roll', dataIndex: 'roll_number', width: 70, render: (r: string) => <Tag>{r || '—'}</Tag> },
            {
              title: 'Student',
              render: (_: any, st: any) => (
                <div>
                  <strong>{st.full_name_en}</strong>
                  <div style={{ fontSize: 12, color: '#64748B' }}>
                    <code>{st.student_number}</code>
                  </div>
                </div>
              ),
            },
            {
              title: 'Attendance Status',
              width: 320,
              render: (_: any, st: any) => (
                <Segmented
                  value={records[st.student_profile_id]?.status || 'present'}
                  onChange={(val) =>
                    setRecords((prev) => ({
                      ...prev,
                      [st.student_profile_id]: {
                        status: String(val),
                        remarks: prev[st.student_profile_id]?.remarks || '',
                      },
                    }))
                  }
                  options={[
                    { value: 'present', label: 'Present' },
                    { value: 'absent', label: 'Absent' },
                    { value: 'late', label: 'Late' },
                    { value: 'excused', label: 'Excused' },
                  ]}
                />
              ),
            },
            {
              title: 'Remarks',
              render: (_: any, st: any) => (
                <Input
                  size="small"
                  placeholder="Optional note"
                  value={records[st.student_profile_id]?.remarks || ''}
                  onChange={(e) =>
                    setRecords((prev) => ({
                      ...prev,
                      [st.student_profile_id]: {
                        status: prev[st.student_profile_id]?.status || 'present',
                        remarks: e.target.value,
                      },
                    }))
                  }
                />
              ),
            },
          ]}
        />
      </AnimatedCard>
    </AnimatedPage>
  );
};
