import React, { useMemo, useState } from 'react';
import { DownloadOutlined, PrinterOutlined, SearchOutlined, TrophyOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Button, Col, Empty, Input, Row, Select, Space, Table, Tag, Typography } from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, notify } from '../../widgets';

export const TenantExamMarkLedgerPage: React.FC = () => {
  const [examId, setExamId] = useState<number | undefined>();
  const [sessionId, setSessionId] = useState<number | undefined>();
  const [programId, setProgramId] = useState<number | undefined>();
  const [semesterId, setSemesterId] = useState<number | undefined>();
  const [batchId, setBatchId] = useState<number | undefined>();
  const [sectionId, setSectionId] = useState<number | undefined>();
  const [rankBy, setRankBy] = useState<'gpa' | 'percentage'>('gpa');
  const [studentSearch, setStudentSearch] = useState('');
  const [printing, setPrinting] = useState(false);
  const [exporting, setExporting] = useState(false);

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

  const ledgerQuery = useQuery({
    queryKey: ['tenant-exam-mark-ledger', examId, sessionId, programId, semesterId, batchId, sectionId, rankBy],
    enabled: Boolean(examId),
    queryFn: async () =>
      (
        await tenantClient.get<{ data: any }>(`/tenant/exams/${examId}/mark-ledger`, {
          params: {
            ...(sessionId ? { academic_session_id: sessionId } : {}),
            ...(programId ? { program_id: programId } : {}),
            ...(semesterId ? { semester_id: semesterId } : {}),
            ...(batchId ? { batch_id: batchId } : {}),
            ...(sectionId ? { section_id: sectionId } : {}),
            rank_by: rankBy,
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

  const handlePrintPdf = async () => {
    if (!examId) return;
    try {
      setPrinting(true);
      const res = await tenantClient.get<{ url: string }>(`/tenant/exams/${examId}/mark-ledger-pdf-url`, {
        params: {
          ...(sessionId ? { academic_session_id: sessionId } : {}),
          ...(programId ? { program_id: programId } : {}),
          ...(semesterId ? { semester_id: semesterId } : {}),
          ...(batchId ? { batch_id: batchId } : {}),
          ...(sectionId ? { section_id: sectionId } : {}),
          rank_by: rankBy,
        },
      });
      if (res.data?.url) {
        window.open(res.data.url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      notify.error('PDF Error', err?.response?.data?.message || 'Could not generate mark ledger PDF.');
    } finally {
      setPrinting(false);
    }
  };

  const handleExportExcel = async () => {
    if (!examId) return;
    try {
      setExporting(true);
      const res = await tenantClient.get<{ url: string }>(`/tenant/exams/${examId}/mark-ledger-excel-url`, {
        params: {
          ...(sessionId ? { academic_session_id: sessionId } : {}),
          ...(programId ? { program_id: programId } : {}),
          ...(semesterId ? { semester_id: semesterId } : {}),
          ...(batchId ? { batch_id: batchId } : {}),
          ...(sectionId ? { section_id: sectionId } : {}),
          rank_by: rankBy,
        },
      });
      if (res.data?.url) {
        const link = document.createElement('a');
        link.href = res.data.url;
        link.setAttribute('download', '');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err: any) {
      notify.error('Excel Error', err?.response?.data?.message || 'Could not export mark ledger.');
    } finally {
      setExporting(false);
    }
  };

  const ledger = ledgerQuery.data;
  const subjects: any[] = ledger?.subjects || [];
  const rawRows: any[] = ledger?.rows || [];
  const rows = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return rawRows;
    return rawRows.filter((r: any) =>
      `${r.full_name_en || ''} ${r.roll_number || ''} ${r.student_number || ''}`.toLowerCase().includes(q),
    );
  }, [rawRows, studentSearch]);
  const subjectSummaries: any[] = ledger?.subject_summaries || [];
  const summary = ledger?.summary || { total_students: 0, passed_count: 0, ng_fail_count: 0, pass_pct: 0, highest_pct: 0 };

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={4} style={{ margin: 0, color: '#0F172A' }}>
              Detailed Mark Ledger &amp; Ranking
            </Typography.Title>
            <Typography.Text type="secondary">
              Complete exam ledger with student ranking, NG/Fail counts, and subject-wise pass percentage analytics.
            </Typography.Text>
          </div>
          <Space>
            <Button
              icon={<PrinterOutlined />}
              loading={printing}
              disabled={!examId || !rows.length}
              onClick={handlePrintPdf}
            >
              Print Ledger (mPDF)
            </Button>
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              loading={exporting}
              disabled={!examId || !rows.length}
              onClick={handleExportExcel}
            >
              Export Excel (.xlsx)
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
              style={{ width: 185 }}
              value={rankBy}
              onChange={(v) => setRankBy(v)}
              options={[
                { value: 'gpa', label: 'Rank by GPA (Tie: %)' },
                { value: 'percentage', label: 'Rank by Total %' },
              ]}
            />
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: '#94A3B8' }} />}
              placeholder="Search student name, roll, or code..."
              style={{ width: 250 }}
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
            />
          </div>
        </AnimatedCard>

        {!examId ? (
          <AnimatedCard>
            <Empty description="Select an Exam to generate the detailed mark ledger." />
          </AnimatedCard>
        ) : (
          <>
            <Row gutter={[12, 12]}>
              <Col xs={12} sm={8} md={5}>
                <AnimatedCard>
                  <div style={{ fontSize: 12, color: '#64748B' }}>Total Students</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#0F172A' }}>{summary.total_students}</div>
                </AnimatedCard>
              </Col>
              <Col xs={12} sm={8} md={5}>
                <AnimatedCard>
                  <div style={{ fontSize: 12, color: '#15803D' }}>Passed</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#15803D' }}>{summary.passed_count}</div>
                </AnimatedCard>
              </Col>
              <Col xs={12} sm={8} md={5}>
                <AnimatedCard>
                  <div style={{ fontSize: 12, color: '#B91C1C' }}>NG / Fail</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#B91C1C' }}>{summary.ng_fail_count}</div>
                </AnimatedCard>
              </Col>
              <Col xs={12} sm={12} md={5}>
                <AnimatedCard>
                  <div style={{ fontSize: 12, color: '#163B8C' }}>Overall Pass %</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#163B8C' }}>{summary.pass_pct}%</div>
                </AnimatedCard>
              </Col>
              <Col xs={24} sm={12} md={4}>
                <AnimatedCard>
                  <div style={{ fontSize: 12, color: '#7C3AED' }}>Highest %</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#7C3AED' }}>{summary.highest_pct}%</div>
                </AnimatedCard>
              </Col>
            </Row>

            <AnimatedCard title="Student Mark Ledger & Ranking">
              <Table
                rowKey="student_profile_id"
                bordered
                size="small"
                loading={ledgerQuery.isLoading}
                dataSource={rows}
                pagination={{ pageSize: 25, showSizeChanger: true }}
                scroll={{ x: 'max-content' }}
                columns={[
                  { title: 'Roll', dataIndex: 'roll_number', fixed: 'left', width: 65, align: 'center' },
                  {
                    title: 'Student',
                    key: 'student',
                    fixed: 'left',
                    width: 195,
                    render: (_: unknown, r: any) => (
                      <div>
                        <div style={{ fontWeight: 600, color: '#0F172A' }}>{r.full_name_en}</div>
                        <div style={{ fontSize: 11, color: '#64748B' }}>{r.student_number}</div>
                      </div>
                    ),
                  },
                  ...subjects.map((sub: any) => {
                    const thOn = Number(sub.theory_full_marks || 0) > 0;
                    return {
                      title: (
                        <div style={{ textAlign: 'center', whiteSpace: 'normal', lineHeight: 1.2 }}>
                          <div style={{ fontWeight: 700 }}>{sub.course_code}</div>
                          <div style={{ fontSize: 10.5, color: '#64748B', fontWeight: 400 }}>{sub.course_name}</div>
                        </div>
                      ),
                      children: [
                        ...(thOn
                          ? [
                              {
                                title: `TH (${sub.theory_full_marks})`,
                                key: `th_${sub.id}`,
                                width: 58,
                                align: 'center' as const,
                                onCell: (r: any) => {
                                  const c = r.subject_cells?.[String(sub.id)];
                                  const bad = c?.applicable && (c.is_th_absent || c.is_th_passed === false || (!c.is_passed && c.th === null));
                                  return bad ? { style: { backgroundColor: '#FEE2E2', color: '#B91C1C', fontWeight: 700 } } : {};
                                },
                                render: (_: unknown, r: any) => {
                                  const c = r.subject_cells?.[String(sub.id)];
                                  if (!c?.applicable) return '—';
                                  return c.is_th_absent ? 'AB.' : (c.th ?? '—');
                                },
                              },
                            ]
                          : []),
                        ...(sub.pr_enabled
                          ? [
                              {
                                title: `PR (${sub.practical_full_marks})`,
                                key: `pr_${sub.id}`,
                                width: 58,
                                align: 'center' as const,
                                onCell: (r: any) => {
                                  const c = r.subject_cells?.[String(sub.id)];
                                  const bad = c?.applicable && (c.is_pr_absent || c.is_pr_passed === false || (!c.is_passed && c.pr === null));
                                  return bad ? { style: { backgroundColor: '#FEE2E2', color: '#B91C1C', fontWeight: 700 } } : {};
                                },
                                render: (_: unknown, r: any) => {
                                  const c = r.subject_cells?.[String(sub.id)];
                                  if (!c?.applicable) return '—';
                                  return c.is_pr_absent ? 'AB.' : (c.pr ?? '—');
                                },
                              },
                            ]
                          : []),
                        {
                          title: `TOT (${(thOn ? Number(sub.theory_full_marks || 0) : 0) + (sub.pr_enabled ? Number(sub.practical_full_marks || 0) : 0)})`,
                          key: `tot_${sub.id}`,
                          width: 62,
                          align: 'center' as const,
                          onCell: (r: any) => {
                            const c = r.subject_cells?.[String(sub.id)];
                            const bad = c?.applicable && !c.is_passed;
                            return bad ? { style: { backgroundColor: '#FEE2E2', color: '#B91C1C', fontWeight: 700 } } : {};
                          },
                          render: (_: unknown, r: any) => {
                            const c = r.subject_cells?.[String(sub.id)];
                            if (!c?.applicable) return '—';
                            if ((!thOn || c.is_th_absent) && (!sub.pr_enabled || c.is_pr_absent)) return 'AB.';
                            return <strong>{c.total ?? '—'}</strong>;
                          },
                        },
                        {
                          title: 'GR',
                          key: `gr_${sub.id}`,
                          width: 55,
                          align: 'center' as const,
                          render: (_: unknown, r: any) => {
                            const c = r.subject_cells?.[String(sub.id)];
                            if (!c?.applicable) return '—';
                            return <Tag color={c.is_passed ? 'green' : 'red'} style={{ margin: 0 }}>{c.grade_letter}</Tag>;
                          },
                        },
                      ],
                    };
                  }),
                  {
                    title: 'Total',
                    dataIndex: 'total_obtained',
                    width: 75,
                    align: 'center',
                    render: (v: number, r: any) => (
                      <strong>
                        {v} / {r.total_full_marks}
                      </strong>
                    ),
                  },
                  { title: '%', dataIndex: 'percentage', width: 70, align: 'center', render: (v: number) => `${v}%` },
                  {
                    title: 'GPA',
                    dataIndex: 'gpa',
                    width: 65,
                    align: 'center',
                    render: (v: number, r: any) => (r.is_passed_all ? v.toFixed(2) : '—'),
                  },
                  {
                    title: 'NG / Fail',
                    dataIndex: 'ng_fail_count',
                    width: 75,
                    align: 'center',
                    render: (v: number) => (v > 0 ? <Tag color="red">{v} Sub</Tag> : <Tag color="green">0</Tag>),
                  },
                  {
                    title: 'Rank',
                    dataIndex: 'rank',
                    width: 75,
                    align: 'center',
                    render: (rank: number | null) =>
                      rank ? (
                        <Tag color={rank === 1 ? 'gold' : 'blue'} icon={rank <= 3 ? <TrophyOutlined /> : undefined}>
                          #{rank}
                        </Tag>
                      ) : (
                        '—'
                      ),
                  },
                  {
                    title: 'Result',
                    dataIndex: 'overall_result',
                    width: 95,
                    align: 'center',
                    render: (res: string, r: any) => <Tag color={r.is_passed_all ? 'green' : 'red'}>{res}</Tag>,
                  },
                ]}
              />
            </AnimatedCard>

            <AnimatedCard title="Subject-Wise Pass / NG Summary">
              <Table
                rowKey="exam_subject_id"
                bordered
                size="small"
                pagination={false}
                dataSource={subjectSummaries}
                scroll={{ x: 820 }}
                columns={[
                  { title: 'Code', dataIndex: 'course_code', width: 100, render: (v: string) => <code>{v}</code> },
                  { title: 'Subject Name', dataIndex: 'course_name', render: (v: string) => <strong>{v}</strong> },
                  { title: 'Full Marks', dataIndex: 'full_marks', width: 95, align: 'center' },
                  { title: 'Pass Marks', dataIndex: 'pass_marks', width: 95, align: 'center' },
                  { title: 'Appeared', dataIndex: 'appeared_count', width: 90, align: 'center' },
                  {
                    title: 'Passed',
                    dataIndex: 'pass_count',
                    width: 85,
                    align: 'center',
                    render: (v: number) => <Tag color="green">{v}</Tag>,
                  },
                  {
                    title: 'NG / Fail',
                    dataIndex: 'ng_fail_count',
                    width: 85,
                    align: 'center',
                    render: (v: number) => <Tag color="red">{v}</Tag>,
                  },
                  { title: 'Absent', dataIndex: 'absent_count', width: 80, align: 'center' },
                  {
                    title: 'Pass %',
                    dataIndex: 'pass_pct',
                    width: 90,
                    align: 'center',
                    render: (v: number) => <strong style={{ color: '#163B8C' }}>{v}%</strong>,
                  },
                  { title: 'Highest', dataIndex: 'highest_marks', width: 85, align: 'center' },
                  { title: 'Average', dataIndex: 'average_marks', width: 85, align: 'center' },
                ]}
              />
            </AnimatedCard>
          </>
        )}
      </div>
    </AnimatedPage>
  );
};
