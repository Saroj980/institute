import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircleOutlined, MobileOutlined, SaveOutlined, SearchOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Empty,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tag,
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
  formatBsCompact,
  notify,
} from '../../widgets';

export const TenantAttendancePage: React.FC = () => {
  const queryClient = useQueryClient();
  const [sessionId, setSessionId] = useState<number | undefined>();
  const [programId, setProgramId] = useState<number | undefined>();
  const [batchId, setBatchId] = useState<number | undefined>();
  const [sectionId, setSectionId] = useState<number | undefined>();
  const [dateDual, setDateDual] = useState<DualDateValue>(() => {
    const today = dayjs().format('YYYY-MM-DD');
    return { ad: today, bs: formatBsCompact(today) };
  });
  const [records, setRecords] = useState<Record<number, { status: string; remarks: string }>>({});
  const [search, setSearch] = useState('');
  const [deviceTarget, setDeviceTarget] = useState<{
    personId: number;
    memberName: string;
    memberCode?: string;
    existingDevice?: RegisteredDeviceInfo | null;
  } | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sessions')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });

  const sectionsQuery = useQuery({
    queryKey: ['tenant-class-sections'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sections')).data.data,
  });

  const sessions = sessionsQuery.data || [];
  const allPrograms = programsQuery.data || [];
  const allBatches = useMemo(
    () =>
      allPrograms.flatMap((p: any) =>
        (p.batches || []).map((b: any) => ({
          ...b,
          program_id: b.program_id ?? p.id,
          program_name: p.name,
          program_code: p.code,
        })),
      ),
    [allPrograms],
  );
  const allSections = sectionsQuery.data || [];

  const filteredPrograms = useMemo(() => {
    if (!sessionId) return allPrograms;
    return allPrograms.filter((p: any) => !p.academic_session_id || p.academic_session_id === sessionId);
  }, [allPrograms, sessionId]);

  const filteredBatches = useMemo(() => {
    return allBatches.filter((b: any) => {
      if (sessionId && b.academic_session_id && b.academic_session_id !== sessionId) return false;
      if (programId && b.program_id !== programId) return false;
      return true;
    });
  }, [allBatches, sessionId, programId]);

  const sections = useMemo(() => {
    return allSections.filter((s: any) => {
      if (sessionId && s.academic_session_id && s.academic_session_id !== sessionId) return false;
      if (programId && s.program_id !== programId) return false;
      if (batchId && s.batch_id !== batchId) return false;
      return true;
    });
  }, [allSections, sessionId, programId, batchId]);

  useEffect(() => {
    if (!sessionId && sessions.length > 0) {
      const current = sessions.find((s: any) => s.is_current) || sessions[0];
      setSessionId(current.id);
    }
  }, [sessions, sessionId]);

  useEffect(() => {
    if (sections.length === 0) {
      if (sectionId !== undefined) setSectionId(undefined);
      return;
    }
    if (!sectionId || !sections.some((s: any) => s.id === sectionId)) {
      setSectionId(sections[0].id);
    }
  }, [sections, sectionId]);

  const attendanceQuery = useQuery({
    queryKey: ['tenant-attendance', sessionId, programId, batchId, sectionId, dateDual.ad],
    enabled: Boolean(dateDual.ad && (sectionId || batchId || programId || sessionId)),
    queryFn: async () =>
      (
        await tenantClient.get<{ data: any[] }>('/tenant/attendance', {
          params: {
            ...(sessionId ? { academic_session_id: sessionId } : {}),
            ...(programId ? { program_id: programId } : {}),
            ...(batchId ? { batch_id: batchId } : {}),
            ...(sectionId ? { section_id: sectionId } : {}),
            attendance_date_ad: dateDual.ad,
          },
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
          section_id: sectionId ?? null,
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
            disabled={students.length === 0}
            onClick={() => saveMutation.mutate()}
          >
            Save Attendance
          </Button>
        </Space>
      </div>

      <AnimatedCard style={{ marginBottom: 16 }}>
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={12} md={6}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
              Academic Session
            </Typography.Text>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="All Sessions"
              value={sessionId}
              onChange={(val) => {
                setSessionId(val);
                setProgramId(undefined);
                setBatchId(undefined);
                setSectionId(undefined);
              }}
              options={sessions.map((s: any) => ({
                value: s.id,
                label: s.is_current ? `${s.name} (Current)` : s.name,
              }))}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
              Course / Program
            </Typography.Text>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: '100%' }}
              placeholder="All Courses / Programs"
              value={programId}
              onChange={(val) => {
                setProgramId(val);
                setBatchId(undefined);
                setSectionId(undefined);
              }}
              options={filteredPrograms.map((p: any) => ({
                value: p.id,
                label: `${p.code} — ${p.name}`,
              }))}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
              Batch
            </Typography.Text>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: '100%' }}
              placeholder="All Batches"
              value={batchId}
              onChange={(val) => {
                setBatchId(val);
                setSectionId(undefined);
              }}
              options={filteredBatches.map((b: any) => ({
                value: b.id,
                label: b.name,
              }))}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
              Group / Shift (Section)
            </Typography.Text>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: '100%' }}
              placeholder="Select Group / Shift"
              value={sectionId}
              onChange={setSectionId}
              options={sections.map((s: any) => ({
                value: s.id,
                label: `${s.name} (${s.shift}${s.time_slot ? `, ${s.time_slot}` : ''}) — ${s.batch_name}`,
              }))}
            />
          </Col>
        </Row>

        <Row gutter={[12, 12]} style={{ marginTop: 12 }} align="bottom">
          <Col xs={24} md={12}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
              Attendance Date (AD &amp; BS)
            </Typography.Text>
            <DualDatePicker value={dateDual} onChange={setDateDual} />
          </Col>
          <Col xs={24} md={12}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
              Quick Filter
            </Typography.Text>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Search student, roll, or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
        </Row>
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
              title: 'Program / Batch / Shift',
              render: (_: any, st: any) => (
                <div style={{ fontSize: 12 }}>
                  <div style={{ fontWeight: 500, color: '#1E293B' }}>
                    {st.program_code || st.program_name || '—'}
                  </div>
                  <div style={{ color: '#64748B' }}>
                    {st.batch_name || '—'}
                    {st.section_name ? ` • ${st.section_name}` : ''}
                    {st.shift ? ` (${st.shift})` : ''}
                  </div>
                </div>
              ),
            },
            {
              title: 'Attendance Status',
              width: 175,
              render: (_: any, st: any) => (
                <AttendanceStatusSelector
                  value={records[st.student_profile_id]?.status || 'present'}
                  options={['present', 'absent', 'late', 'excused']}
                  onChange={(val) =>
                    setRecords((prev) => ({
                      ...prev,
                      [st.student_profile_id]: {
                        status: val,
                        remarks: prev[st.student_profile_id]?.remarks || '',
                      },
                    }))
                  }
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
            {
              title: 'App Device',
              width: 130,
              render: (_: any, st: any) => (
                <Button
                  size="small"
                  type={st.registered_device ? 'default' : 'dashed'}
                  icon={<MobileOutlined style={{ color: st.registered_device ? '#16A34A' : undefined }} />}
                  onClick={() =>
                    setDeviceTarget({
                      personId: st.person_id,
                      memberName: st.full_name_en,
                      memberCode: st.student_number,
                      existingDevice: st.registered_device,
                    })
                  }
                >
                  {st.registered_device ? 'Device' : 'Register'}
                </Button>
              ),
            },
          ]}
        />
      </AnimatedCard>

      <AttendanceDeviceModal
        open={Boolean(deviceTarget)}
        onClose={() => setDeviceTarget(null)}
        personId={deviceTarget?.personId}
        personType="student"
        memberName={deviceTarget?.memberName}
        memberCode={deviceTarget?.memberCode}
        existingDevice={deviceTarget?.existingDevice}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ['tenant-attendance'] });
          void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-devices'] });
        }}
      />
    </AnimatedPage>
  );
};
