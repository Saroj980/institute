import React, { useMemo, useState } from 'react';
import { PrinterOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Button, Empty, Segmented, Select, Space, Table, Tag, Typography } from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, notify } from '../../widgets';

export const TenantExamMarkSlipsPage: React.FC = () => {
  const [examId, setExamId] = useState<number | undefined>();
  const [sessionId, setSessionId] = useState<number | undefined>();
  const [programId, setProgramId] = useState<number | undefined>();
  const [semesterId, setSemesterId] = useState<number | undefined>();
  const [batchId, setBatchId] = useState<number | undefined>();
  const [sectionId, setSectionId] = useState<number | undefined>();
  const [subjectId, setSubjectId] = useState<number | undefined>();
  const [slipMode, setSlipMode] = useState<'filled' | 'blank'>('filled');
  const [printing, setPrinting] = useState(false);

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

  const slipsQuery = useQuery({
    queryKey: ['tenant-exam-mark-slips', examId, sessionId, programId, semesterId, batchId, sectionId, subjectId],
    enabled: Boolean(examId),
    queryFn: async () =>
      (
        await tenantClient.get<{ data: { exam: any; subjects: any[]; slips: any[] } }>(`/tenant/exams/${examId}/mark-slips`, {
          params: {
            ...(sessionId ? { academic_session_id: sessionId } : {}),
            ...(programId ? { program_id: programId } : {}),
            ...(semesterId ? { semester_id: semesterId } : {}),
            ...(batchId ? { batch_id: batchId } : {}),
            ...(sectionId ? { section_id: sectionId } : {}),
            ...(subjectId ? { exam_subject_id: subjectId } : {}),
          },
        })
      ).data.data,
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

  const handlePrintPdf = async (onlySubjectId?: number) => {
    if (!examId) return;
    try {
      setPrinting(true);
      const res = await tenantClient.get<{ url: string }>(`/tenant/exams/${examId}/mark-slips-pdf-url`, {
        params: {
          blank: slipMode === 'blank' ? '1' : '0',
          ...(sessionId ? { academic_session_id: sessionId } : {}),
          ...(programId ? { program_id: programId } : {}),
          ...(semesterId ? { semester_id: semesterId } : {}),
          ...(batchId ? { batch_id: batchId } : {}),
          ...(sectionId ? { section_id: sectionId } : {}),
          ...(onlySubjectId || subjectId ? { exam_subject_id: onlySubjectId || subjectId } : {}),
        },
      });
      if (res.data?.url) {
        window.open(res.data.url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      notify.error('PDF Error', err?.response?.data?.message || 'Could not generate mark slips PDF.');
    } finally {
      setPrinting(false);
    }
  };

  const slips = slipsQuery.data?.slips || [];
  const allSubjects = slipsQuery.data?.subjects || [];

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={4} style={{ margin: 0, color: '#0F172A' }}>
              Subject-Wise Mark Slips
            </Typography.Title>
            <Typography.Text type="secondary">
              View &amp; print subject-wise TH / PR mark slips with setup marks or blank entry boxes.
            </Typography.Text>
          </div>
          <Space wrap>
            <Segmented
              value={slipMode}
              onChange={(v) => setSlipMode(v as 'filled' | 'blank')}
              options={[
                { label: 'Entered Marks', value: 'filled' },
                { label: 'Blank Entry Slip', value: 'blank' },
              ]}
            />
            <Button
              type="primary"
              icon={<PrinterOutlined />}
              loading={printing}
              disabled={!examId || !slips.length}
              onClick={() => handlePrintPdf()}
            >
              Print All Slips (mPDF)
            </Button>
          </Space>
        </div>

        <AnimatedCard>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Select Exam *"
              style={{ width: 260 }}
              value={examId}
              onChange={(v) => {
                setExamId(v);
                setSubjectId(undefined);
                const ex = (examsQuery.data || []).find((e: any) => e.id === v);
                if (ex?.academic_session_id) setSessionId(ex.academic_session_id);
                if (ex?.program_id) setProgramId(ex.program_id);
              }}
              options={(examsQuery.data || []).map((e: any) => ({ value: e.id, label: e.name }))}
            />
            <Select
              allowClear
              placeholder="All Sessions"
              style={{ width: 170 }}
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
              allowClear
              placeholder="All Programs"
              style={{ width: 205 }}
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
            <Select
              allowClear
              placeholder="All Subjects"
              style={{ width: 220 }}
              disabled={!examId}
              value={subjectId}
              onChange={setSubjectId}
              options={allSubjects.map((s: any) => ({ value: s.id, label: `${s.course_code} — ${s.course_name}` }))}
            />
          </div>
        </AnimatedCard>

        {!examId ? (
          <AnimatedCard>
            <Empty description="Select an Exam to load subject-wise mark slips." />
          </AnimatedCard>
        ) : (
          slips.map((slip: any) => (
            <AnimatedCard
              key={slip.exam_subject_id}
              title={
                <Space wrap>
                  <Tag color="blue">{slip.course_code}</Tag>
                  <span>{slip.course_name}</span>
                  <Tag color="geekblue">
                    TH: {slip.theory_full_marks} (Pass {slip.theory_pass_marks})
                  </Tag>
                  {slip.pr_enabled && (
                    <Tag color="purple">
                      PR: {slip.practical_full_marks} (Pass {slip.practical_pass_marks})
                    </Tag>
                  )}
                </Space>
              }
              extra={
                <Button size="small" icon={<PrinterOutlined />} onClick={() => handlePrintPdf(slip.exam_subject_id)}>
                  Print This Subject
                </Button>
              }
            >
              <Table
                rowKey="student_profile_id"
                size="small"
                bordered
                loading={slipsQuery.isLoading}
                dataSource={slip.students || []}
                pagination={false}
                scroll={{ x: 720 }}
                columns={[
                  { title: 'Roll', dataIndex: 'roll_number', width: 70, align: 'center' },
                  { title: 'Code', dataIndex: 'student_number', width: 150, render: (v: string) => <code>{v}</code> },
                  { title: 'Student Name', dataIndex: 'full_name_en', render: (v: string) => <strong>{v}</strong> },
                  {
                    title: `TH (${slip.theory_full_marks})`,
                    key: 'th',
                    width: 110,
                    align: 'center',
                    render: (_: unknown, st: any) =>
                      slipMode === 'blank' ? (
                        <div style={{ height: 22, border: '1px dashed #CBD5E1', borderRadius: 4 }} />
                      ) : st.is_theory_absent ? (
                        <Tag color="red">ABS</Tag>
                      ) : (
                        <strong>{st.theory_obtained ?? '—'}</strong>
                      ),
                  },
                  ...(slip.pr_enabled
                    ? [
                        {
                          title: `PR (${slip.practical_full_marks})`,
                          key: 'pr',
                          width: 110,
                          align: 'center' as const,
                          render: (_: unknown, st: any) =>
                            slipMode === 'blank' ? (
                              <div style={{ height: 22, border: '1px dashed #CBD5E1', borderRadius: 4 }} />
                            ) : st.is_practical_absent ? (
                              <Tag color="red">ABS</Tag>
                            ) : (
                              <strong>{st.practical_obtained ?? '—'}</strong>
                            ),
                        },
                      ]
                    : []),
                  {
                    title: 'Total',
                    dataIndex: 'total_obtained',
                    width: 90,
                    align: 'center',
                    render: (v: number | null) =>
                      slipMode === 'blank' ? '' : <strong>{v !== null ? v : '—'}</strong>,
                  },
                  {
                    title: 'Grade',
                    dataIndex: 'grade_letter',
                    width: 80,
                    align: 'center',
                    render: (g: string | null, st: any) =>
                      slipMode === 'blank' ? '' : g ? <Tag color={st.is_passed ? 'green' : 'red'}>{g}</Tag> : '—',
                  },
                ]}
              />
            </AnimatedCard>
          ))
        )}
      </div>
    </AnimatedPage>
  );
};
