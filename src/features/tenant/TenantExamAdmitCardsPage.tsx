import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarOutlined,
  ClearOutlined,
  IdcardOutlined,
  PrinterOutlined,
  SaveOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Empty,
  Input,
  Segmented,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import {
  AnimatedCard,
  AnimatedPage,
  DualDatePicker,
  TimePickerInput,
  notify,
} from '../../widgets';

interface RoutineRow {
  exam_subject_id: number;
  course_id: number;
  course_code: string;
  course_name: string;
  schedule_id?: number | null;
  exam_date_ad?: string | null;
  exam_date_bs?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  venue?: string | null;
  exam_mode?: string | null;
  instructions?: string | null;
}

export const TenantExamAdmitCardsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'admit-cards' | 'routine'>('admit-cards');
  const [examId, setExamId] = useState<number | undefined>();
  const [sessionId, setSessionId] = useState<number | undefined>();
  const [programId, setProgramId] = useState<number | undefined>();
  const [semesterId, setSemesterId] = useState<number | undefined>();
  const [batchId, setBatchId] = useState<number | undefined>();
  const [sectionId, setSectionId] = useState<number | undefined>();
  const [studentSearch, setStudentSearch] = useState('');
  const [withRoutine, setWithRoutine] = useState<boolean>(true);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [printing, setPrinting] = useState(false);
  const [routineDraft, setRoutineDraft] = useState<RoutineRow[]>([]);
  const [commonStartTime, setCommonStartTime] = useState<string>('10:00');
  const [commonEndTime, setCommonEndTime] = useState<string>('13:00');
  const [commonVenue, setCommonVenue] = useState<string>('');

  const examsQuery = useQuery({
    queryKey: ['tenant-exams'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams')).data.data,
  });

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () =>
      (await tenantClient.get<{ data: Array<{ id: number; name: string; is_current?: boolean }> }>('/tenant/academics/sessions')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () =>
      (
        await tenantClient.get<{
          data: Array<{
            id: number;
            code: string;
            name: string;
            batches?: Array<{ id: number; name: string; program_id?: number; academic_session_id?: number }>;
          }>;
        }>('/tenant/programs')
      ).data.data,
  });

  const semestersQuery = useQuery({
    queryKey: ['tenant-program-semesters'],
    queryFn: async () =>
      (await tenantClient.get<{ data: Array<{ id: number; name: string; program_id?: number }> }>('/tenant/academics/semesters')).data.data,
  });

  const sectionsQuery = useQuery({
    queryKey: ['tenant-class-sections'],
    queryFn: async () =>
      (await tenantClient.get<{ data: Array<{ id: number; name: string; program_id?: number; batch_id?: number }> }>('/tenant/academics/sections')).data.data,
  });

  const filteredBatches = useMemo(() => {
    const all = (programsQuery.data || []).flatMap((p) =>
      (p.batches || []).map((b) => ({ ...b, program_id: b.program_id ?? p.id })),
    );
    return all.filter((b) => {
      if (sessionId && b.academic_session_id && b.academic_session_id !== sessionId) return false;
      if (programId && b.program_id && b.program_id !== programId) return false;
      return true;
    });
  }, [programsQuery.data, sessionId, programId]);

  const filteredSemesters = useMemo(() => {
    const all = semestersQuery.data || [];
    return programId ? all.filter((s) => !s.program_id || s.program_id === programId) : all;
  }, [semestersQuery.data, programId]);

  const filteredSections = useMemo(() => {
    return (sectionsQuery.data || []).filter((s) => {
      if (programId && s.program_id && s.program_id !== programId) return false;
      if (batchId && s.batch_id && s.batch_id !== batchId) return false;
      return true;
    });
  }, [sectionsQuery.data, programId, batchId]);

  const admitCardsQuery = useQuery({
    queryKey: ['tenant-exam-admit-cards', examId, sessionId, programId, semesterId, batchId, sectionId],
    enabled: Boolean(examId),
    queryFn: async () =>
      (
        await tenantClient.get<{ data: { exam: any; students: any[]; schedules: any[] } }>(
          `/tenant/exams/${examId}/admit-cards`,
          {
            params: {
              ...(sessionId ? { academic_session_id: sessionId } : {}),
              ...(programId ? { program_id: programId } : {}),
              ...(semesterId ? { semester_id: semesterId } : {}),
              ...(batchId ? { batch_id: batchId } : {}),
              ...(sectionId ? { section_id: sectionId } : {}),
            },
          },
        )
      ).data.data,
  });

  const routineQuery = useQuery({
    queryKey: ['tenant-exam-routine', examId, sessionId, programId, semesterId, batchId, sectionId],
    enabled: Boolean(examId),
    queryFn: async () =>
      (
        await tenantClient.get<{ data: { exam: any; rows: RoutineRow[]; schedules: any[] } }>(
          `/tenant/exams/${examId}/routine`,
          {
            params: {
              ...(sessionId ? { academic_session_id: sessionId } : {}),
              ...(programId ? { program_id: programId } : {}),
              ...(semesterId ? { semester_id: semesterId } : {}),
              ...(batchId ? { batch_id: batchId } : {}),
              ...(sectionId ? { section_id: sectionId } : {}),
            },
          },
        )
      ).data.data,
  });

  useEffect(() => {
    if (routineQuery.data?.rows) {
      setRoutineDraft(routineQuery.data.rows.map((r) => ({ ...r })));
    } else {
      setRoutineDraft([]);
    }
  }, [routineQuery.data]);

  const saveRoutineMutation = useMutation({
    mutationFn: async () => {
      if (!examId) throw new Error('Select an Exam first.');
      if (!sessionId || !programId) {
        throw new Error('Please select Academic Session and Program before saving routine.');
      }
      return (
        await tenantClient.post(`/tenant/exams/${examId}/routine`, {
          academic_session_id: sessionId,
          program_id: programId,
          semester_id: semesterId ?? null,
          batch_id: batchId ?? null,
          section_id: sectionId ?? null,
          items: routineDraft.map((r) => ({
            exam_subject_id: r.exam_subject_id,
            exam_date_ad: r.exam_date_ad || null,
            exam_date_bs: r.exam_date_bs || null,
            start_time: r.start_time || null,
            end_time: r.end_time || null,
            venue: r.venue || null,
            exam_mode: r.exam_mode || 'written',
            instructions: r.instructions || null,
          })),
        })
      ).data;
    },
    onSuccess: (res: any) => {
      notify.success('Routine Saved', res?.message || 'Exam routine updated.');
      queryClient.invalidateQueries({ queryKey: ['tenant-exam-routine'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-exam-admit-cards'] });
    },
    onError: (err: any) => {
      notify.error('Save Failed', err?.response?.data?.message || err?.message || 'Could not save routine.');
    },
  });

  const handlePrintPdf = async (studentIds?: number[]) => {
    if (!examId) return;
    try {
      setPrinting(true);
      const res = await tenantClient.get<{ url: string }>(`/tenant/exams/${examId}/admit-cards-pdf-url`, {
        params: {
          with_routine: withRoutine ? '1' : '0',
          ...(sessionId ? { academic_session_id: sessionId } : {}),
          ...(programId ? { program_id: programId } : {}),
          ...(semesterId ? { semester_id: semesterId } : {}),
          ...(batchId ? { batch_id: batchId } : {}),
          ...(sectionId ? { section_id: sectionId } : {}),
          ...(studentIds && studentIds.length ? { student_profile_ids: studentIds.join(',') } : {}),
        },
      });
      if (res.data?.url) {
        window.open(res.data.url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      notify.error('PDF Error', err?.response?.data?.message || 'Could not generate admit cards PDF.');
    } finally {
      setPrinting(false);
    }
  };

  const allStudents: any[] = admitCardsQuery.data?.students || [];
  const schedules: any[] = admitCardsQuery.data?.schedules || [];
  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return allStudents;
    return allStudents.filter((st) =>
      `${st.full_name_en || ''} ${st.student_number || ''} ${st.roll_number || ''} ${st.symbol_number || ''}`
        .toLowerCase()
        .includes(q),
    );
  }, [allStudents, studentSearch]);

  const updateDraftRow = (subjectId: number, patch: Partial<RoutineRow>) => {
    setRoutineDraft((prev) =>
      prev.map((row) => (row.exam_subject_id === subjectId ? { ...row, ...patch } : row)),
    );
  };

  const scopeBar = (requireScopeForRoutine: boolean) => (
    <AnimatedCard>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <Select
          showSearch
          optionFilterProp="label"
          placeholder="Select Exam *"
          style={{ width: 250 }}
          value={examId}
          onChange={(v) => {
            setExamId(v);
            setSelectedRowKeys([]);
            const ex = (examsQuery.data || []).find((e: any) => e.id === v);
            if (ex?.academic_session_id) setSessionId(ex.academic_session_id);
            if (ex?.program_id) setProgramId(ex.program_id);
          }}
          options={(examsQuery.data || []).map((e: any) => ({ value: e.id, label: e.name }))}
        />
        <Select
          allowClear={!requireScopeForRoutine}
          placeholder={requireScopeForRoutine ? 'Session *' : 'All Sessions'}
          style={{ width: 175 }}
          value={sessionId}
          onChange={(v) => {
            setSessionId(v);
            setBatchId(undefined);
          }}
          options={(sessionsQuery.data || []).map((s) => ({
            value: s.id,
            label: s.is_current ? `${s.name} (Current)` : s.name,
          }))}
        />
        <Select
          allowClear={!requireScopeForRoutine}
          placeholder={requireScopeForRoutine ? 'Program / Course *' : 'All Programs'}
          style={{ width: 210 }}
          value={programId}
          onChange={(v) => {
            setProgramId(v);
            setSemesterId(undefined);
            setBatchId(undefined);
            setSectionId(undefined);
          }}
          options={(programsQuery.data || []).map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
        />
        <Select
          allowClear
          placeholder="All Semesters / Phases"
          style={{ width: 185 }}
          value={semesterId}
          onChange={setSemesterId}
          options={filteredSemesters.map((s) => ({ value: s.id, label: s.name }))}
        />
        <Select
          allowClear
          placeholder="All Batches"
          style={{ width: 165 }}
          value={batchId}
          onChange={(v) => {
            setBatchId(v);
            setSectionId(undefined);
          }}
          options={filteredBatches.map((b) => ({ value: b.id, label: b.name }))}
        />
        <Select
          allowClear
          placeholder="All Shift Groups"
          style={{ width: 165 }}
          value={sectionId}
          onChange={setSectionId}
          options={filteredSections.map((s) => ({ value: s.id, label: s.name }))}
        />
        {!requireScopeForRoutine && (
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: '#94A3B8' }} />}
            placeholder="Search student name, roll, or code..."
            style={{ width: 245 }}
            value={studentSearch}
            onChange={(e) => setStudentSearch(e.target.value)}
          />
        )}
      </div>
    </AnimatedCard>
  );

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={4} style={{ margin: 0, color: '#0F172A' }}>
              Admit Cards &amp; Exam Routine
            </Typography.Title>
            <Typography.Text type="secondary">
              Configure subject-wise exam routine by session, program, batch &amp; shift, and print student admit cards (with or without routine).
            </Typography.Text>
          </div>
          {activeTab === 'admit-cards' ? (
            <Space wrap>
              <Segmented
                value={withRoutine ? 'with' : 'without'}
                onChange={(v) => setWithRoutine(v === 'with')}
                options={[
                  { label: 'With Routine', value: 'with' },
                  { label: 'Without Routine', value: 'without' },
                ]}
              />
              {selectedRowKeys.length > 0 && (
                <Button
                  icon={<PrinterOutlined />}
                  loading={printing}
                  onClick={() => handlePrintPdf(selectedRowKeys.map(Number))}
                >
                  Print Selected ({selectedRowKeys.length})
                </Button>
              )}
              <Button
                type="primary"
                icon={<PrinterOutlined />}
                loading={printing}
                disabled={!examId || !filteredStudents.length}
                onClick={() => handlePrintPdf(studentSearch.trim() ? filteredStudents.map((s) => s.student_profile_id) : undefined)}
              >
                Print All Admit Cards (mPDF)
              </Button>
            </Space>
          ) : (
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={saveRoutineMutation.isPending}
              disabled={!examId || !routineDraft.length}
              onClick={() => saveRoutineMutation.mutate()}
            >
              Save Exam Routine
            </Button>
          )}
        </div>

        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as 'admit-cards' | 'routine')}
          items={[
            {
              key: 'admit-cards',
              label: (
                <Space size={6}>
                  <IdcardOutlined />
                  <span>Print Admit Cards</span>
                </Space>
              ),
              children: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {scopeBar(false)}
                  {!examId ? (
                    <AnimatedCard>
                      <Empty description="Select an Exam to load students for admit card printing." />
                    </AnimatedCard>
                  ) : (
                    <>
                      {withRoutine && schedules.length === 0 && (
                        <Alert
                          type="warning"
                          showIcon
                          message="No exam routine configured for this scope yet."
                          description="Switch to the Exam Routine Setup tab to add dates and timings, or switch to 'Without Routine' to print admit cards without a schedule table."
                          action={
                            <Button size="small" type="primary" onClick={() => setActiveTab('routine')}>
                              Set Up Routine
                            </Button>
                          }
                        />
                      )}
                      {withRoutine && schedules.length > 0 && (
                        <Alert
                          type="info"
                          showIcon
                          message={`Routine Ready: ${schedules.length} subject(s) scheduled for this scope.`}
                        />
                      )}
                      <AnimatedCard title={`Eligible Students (${filteredStudents.length})`}>
                        <Table
                          rowKey="student_profile_id"
                          size="small"
                          bordered
                          loading={admitCardsQuery.isLoading}
                          dataSource={filteredStudents}
                          pagination={{ pageSize: 25, showSizeChanger: true }}
                          rowSelection={{
                            selectedRowKeys,
                            onChange: setSelectedRowKeys,
                          }}
                          scroll={{ x: 820 }}
                          columns={[
                            { title: 'Roll', dataIndex: 'roll_number', width: 70, align: 'center' },
                            { title: 'Student Code', dataIndex: 'student_number', width: 155, render: (v: string) => <code>{v}</code> },
                            { title: 'Student Name', dataIndex: 'full_name_en', render: (v: string) => <strong>{v}</strong> },
                            { title: 'Program', dataIndex: 'program_name', render: (v: string, r: any) => v || r.program_code || '—' },
                            { title: 'Semester', dataIndex: 'semester_name', width: 145, render: (v: string) => v || '—' },
                            { title: 'Batch', dataIndex: 'batch_name', width: 110, render: (v: string) => v || '—' },
                            { title: 'Shift', dataIndex: 'section_name', width: 110, render: (v: string) => v ? <Tag>{v}</Tag> : '—' },
                            {
                              title: 'Action',
                              key: 'action',
                              width: 110,
                              align: 'center',
                              render: (_: unknown, r: any) => (
                                <Button
                                  size="small"
                                  icon={<PrinterOutlined />}
                                  onClick={() => handlePrintPdf([r.student_profile_id])}
                                >
                                  Print
                                </Button>
                              ),
                            },
                          ]}
                        />
                      </AnimatedCard>
                    </>
                  )}
                </div>
              ),
            },
            {
              key: 'routine',
              label: (
                <Space size={6}>
                  <CalendarOutlined />
                  <span>Exam Routine Setup</span>
                </Space>
              ),
              children: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {scopeBar(true)}
                  {!examId ? (
                    <AnimatedCard>
                      <Empty description="Select an Exam, Session, and Program to configure the exam routine." />
                    </AnimatedCard>
                  ) : (
                    <AnimatedCard title="Subject-Wise Exam Routine">
                      {(!sessionId || !programId) && (
                        <Alert
                          type="warning"
                          showIcon
                          style={{ marginBottom: 12 }}
                          message="Session and Program are required to save the routine."
                        />
                      )}
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: 10,
                          padding: '10px 12px',
                          marginBottom: 12,
                          borderRadius: 8,
                          background: '#F8FAFC',
                          border: '1px solid #E2E8F0',
                        }}
                      >
                        <Typography.Text strong style={{ fontSize: 12.5, color: '#163B8C' }}>
                          Common Time Slot:
                        </Typography.Text>
                        <TimePickerInput
                          size="small"
                          placeholder="Start Time"
                          value={commonStartTime}
                          onChange={setCommonStartTime}
                          style={{ width: 120 }}
                        />
                        <span style={{ color: '#64748B' }}>to</span>
                        <TimePickerInput
                          size="small"
                          placeholder="End Time"
                          value={commonEndTime}
                          onChange={setCommonEndTime}
                          style={{ width: 120 }}
                        />
                        <Input
                          size="small"
                          placeholder="Common Room / Venue (optional)"
                          value={commonVenue}
                          onChange={(e) => setCommonVenue(e.target.value)}
                          style={{ width: 210 }}
                        />
                        <Button
                          size="small"
                          type="default"
                          disabled={!routineDraft.length || !commonStartTime || !commonEndTime}
                          onClick={() => {
                            setRoutineDraft((prev) =>
                              prev.map((row) => ({
                                ...row,
                                start_time: commonStartTime,
                                end_time: commonEndTime,
                                ...(commonVenue.trim() ? { venue: commonVenue.trim() } : {}),
                              })),
                            );
                            notify.success('Applied', 'Common time slot applied to all subjects.');
                          }}
                        >
                          Apply to All Subjects
                        </Button>
                      </div>
                      <Table
                        rowKey="exam_subject_id"
                        size="small"
                        bordered
                        loading={routineQuery.isLoading}
                        dataSource={routineDraft}
                        pagination={false}
                        scroll={{ x: 980 }}
                        columns={[
                          {
                            title: 'Subject',
                            key: 'subject',
                            width: 220,
                            render: (_: unknown, r: RoutineRow) => (
                              <div>
                                <Tag color="blue">{r.course_code}</Tag>
                                <div style={{ fontWeight: 600, marginTop: 2 }}>{r.course_name}</div>
                              </div>
                            ),
                          },
                          {
                            title: 'Exam Date (AD & BS)',
                            key: 'date',
                            width: 260,
                            render: (_: unknown, r: RoutineRow) => (
                              <DualDatePicker
                                value={{ ad: r.exam_date_ad || null, bs: r.exam_date_bs || null }}
                                onChange={(val) =>
                                  updateDraftRow(r.exam_subject_id, {
                                    exam_date_ad: val.ad || null,
                                    exam_date_bs: val.bs || null,
                                  })
                                }
                              />
                            ),
                          },
                          {
                            title: 'Start Time',
                            key: 'start_time',
                            width: 130,
                            render: (_: unknown, r: RoutineRow) => (
                              <TimePickerInput
                                size="small"
                                value={r.start_time || ''}
                                onChange={(v) => updateDraftRow(r.exam_subject_id, { start_time: v || null })}
                              />
                            ),
                          },
                          {
                            title: 'End Time',
                            key: 'end_time',
                            width: 130,
                            render: (_: unknown, r: RoutineRow) => (
                              <TimePickerInput
                                size="small"
                                value={r.end_time || ''}
                                onChange={(v) => updateDraftRow(r.exam_subject_id, { end_time: v || null })}
                              />
                            ),
                          },
                          {
                            title: 'Mode',
                            key: 'mode',
                            width: 120,
                            render: (_: unknown, r: RoutineRow) => (
                              <Select
                                size="small"
                                style={{ width: '100%' }}
                                value={r.exam_mode || 'written'}
                                onChange={(v) => updateDraftRow(r.exam_subject_id, { exam_mode: v })}
                                options={[
                                  { value: 'written', label: 'Written' },
                                  { value: 'practical', label: 'Practical' },
                                  { value: 'oral', label: 'Oral / Viva' },
                                  { value: 'online', label: 'Online' },
                                  { value: 'other', label: 'Other' },
                                ]}
                              />
                            ),
                          },
                          {
                            title: 'Room / Venue',
                            key: 'venue',
                            width: 150,
                            render: (_: unknown, r: RoutineRow) => (
                              <Input
                                size="small"
                                placeholder="e.g. Hall A / Room 102"
                                value={r.venue || ''}
                                onChange={(e) => updateDraftRow(r.exam_subject_id, { venue: e.target.value })}
                              />
                            ),
                          },
                          {
                            title: '',
                            key: 'clear',
                            width: 60,
                            align: 'center',
                            render: (_: unknown, r: RoutineRow) => (
                              <Button
                                size="small"
                                type="text"
                                danger
                                icon={<ClearOutlined />}
                                title="Clear routine row"
                                onClick={() =>
                                  updateDraftRow(r.exam_subject_id, {
                                    exam_date_ad: null,
                                    exam_date_bs: null,
                                    start_time: null,
                                    end_time: null,
                                    venue: null,
                                  })
                                }
                              />
                            ),
                          },
                        ]}
                      />
                    </AnimatedCard>
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>
    </AnimatedPage>
  );
};
