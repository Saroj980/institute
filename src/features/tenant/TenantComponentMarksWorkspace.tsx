import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircleOutlined,
  LockOutlined,
  RollbackOutlined,
  SaveOutlined,
  SendOutlined,
  UnlockOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Empty,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Timeline,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { StatusBadge, notify } from '../../widgets';

interface Props {
  exams: any[];
  selectedExamId?: number;
  onSelectExam?: (id: number) => void;
}

export const TenantComponentMarksWorkspace: React.FC<Props> = ({ exams, selectedExamId, onSelectExam }) => {
  const queryClient = useQueryClient();
  const [examId, setExamId] = useState<number | undefined>(selectedExamId ?? exams[0]?.id);
  const [sessionId, setSessionId] = useState<number | undefined>();
  const [programId, setProgramId] = useState<number | undefined>();
  const [offeringId, setOfferingId] = useState<number | undefined>();
  const [semesterId, setSemesterId] = useState<number | undefined>();
  const [intakeId, setIntakeId] = useState<number | undefined>();
  const [batchId, setBatchId] = useState<number | undefined>();
  const [sectionId, setSectionId] = useState<number | undefined>();
  const [subjectId, setSubjectId] = useState<number | undefined>();
  const [componentId, setComponentId] = useState<number | undefined>();
  const [draftEdits, setDraftEdits] = useState<Record<number, { attendance_status: string; obtained_marks: number | null; assessment_remark?: string }>>({});
  const [actionModal, setActionModal] = useState<{ type: 'return_verify' | 'return_approve' | 'reopen'; open: boolean }>({
    type: 'reopen',
    open: false,
  });
  const [reasonText, setReasonText] = useState('');

  useEffect(() => {
    if (selectedExamId) setExamId(selectedExamId);
  }, [selectedExamId]);

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sessions')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });

  const semestersQuery = useQuery({
    queryKey: ['tenant-semesters'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/semesters')).data.data,
  });

  const intakesQuery = useQuery({
    queryKey: ['tenant-intakes'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/intakes')).data.data,
  });

  const offeringsQuery = useQuery({
    queryKey: ['tenant-exam-offerings'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams/offerings')).data.data,
  });

  const sectionsQuery = useQuery({
    queryKey: ['tenant-class-sections'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sections')).data.data,
  });

  const sessions = sessionsQuery.data || [];
  const programs = programsQuery.data || [];
  const allSemesters = semestersQuery.data || [];
  const allIntakes = intakesQuery.data || [];
  const allOfferings = offeringsQuery.data || [];
  const allSections = sectionsQuery.data || [];

  const filteredOfferings = useMemo(() => {
    return allOfferings.filter((o: any) => {
      if (sessionId && Number(o.academic_session_id) !== Number(sessionId)) return false;
      if (programId && Number(o.program_id) !== Number(programId)) return false;
      return true;
    });
  }, [allOfferings, sessionId, programId]);

  const handleSelectOffering = (id: number | undefined) => {
    setOfferingId(id);
    if (!id) return;
    const picked = allOfferings.find((o: any) => o.id === id);
    if (picked) {
      setExamId(picked.exam_id);
      onSelectExam?.(picked.exam_id);
      setSessionId(picked.academic_session_id ? Number(picked.academic_session_id) : undefined);
      setProgramId(picked.program_id ? Number(picked.program_id) : undefined);
      setSemesterId(picked.semester_id ? Number(picked.semester_id) : undefined);
      setIntakeId(undefined);
      setBatchId(undefined);
      setSectionId(undefined);
    }
  };

  const selectedOffering = allOfferings.find((o: any) => o.id === offeringId) || null;
  const programSemesters = useMemo(() => {
    const pid = programId || selectedOffering?.program_id;
    return pid ? allSemesters.filter((s: any) => Number(s.program_id) === Number(pid)) : [];
  }, [allSemesters, programId, selectedOffering]);

  const programIntakes = useMemo(() => {
    const pid = programId || selectedOffering?.program_id;
    return allIntakes.filter((i: any) => {
      if (pid && Number(i.program_id) !== Number(pid)) return false;
      if (sessionId && i.academic_session_id && Number(i.academic_session_id) !== Number(sessionId)) return false;
      return true;
    });
  }, [allIntakes, programId, selectedOffering, sessionId]);

  const programBatches = useMemo(() => {
    const pid = programId || selectedOffering?.program_id;
    const prog = programs.find((p: any) => Number(p.id) === Number(pid));
    const batches = prog?.batches || [];
    return batches.filter((b: any) => {
      if (sessionId && b.academic_session_id && Number(b.academic_session_id) !== Number(sessionId)) return false;
      return true;
    });
  }, [programs, programId, selectedOffering, sessionId]);

  const programSections = useMemo(() => {
    const pid = programId || selectedOffering?.program_id;
    return allSections.filter((sec: any) => {
      if (pid && Number(sec.program_id) !== Number(pid)) return false;
      if (batchId && sec.batch_id && Number(sec.batch_id) !== Number(batchId)) return false;
      return true;
    });
  }, [allSections, programId, selectedOffering, batchId]);

  const operationsQuery = useQuery({
    queryKey: ['tenant-exam-operations', examId],
    enabled: Boolean(examId),
    queryFn: async () => (await tenantClient.get<{ data: any }>(`/tenant/exams/${examId}/operations`)).data.data,
  });

  const subjects = operationsQuery.data?.subjects || [];
  const selectedSubject = subjects.find((s: any) => s.id === subjectId) || subjects[0];
  const components = selectedSubject?.components || [];
  const activeComponentId = componentId && components.some((c: any) => c.id === componentId) ? componentId : components[0]?.id;

  useEffect(() => {
    if (subjects.length > 0 && !subjects.some((s: any) => s.id === subjectId)) {
      setSubjectId(subjects[0].id);
    }
  }, [subjects, subjectId]);

  const marksQuery = useQuery({
    queryKey: [
      'tenant-component-marks',
      examId,
      activeComponentId,
      offeringId,
      sessionId,
      programId,
      semesterId,
      intakeId,
      batchId,
      sectionId,
    ],
    enabled: Boolean(examId && activeComponentId),
    queryFn: async () =>
      (
        await tenantClient.get<{ data: any }>(`/tenant/exams/${examId}/component-marks`, {
          params: {
            exam_subject_component_id: activeComponentId,
            exam_offering_id: offeringId,
            academic_session_id: sessionId,
            program_id: programId,
            semester_id: semesterId,
            intake_id: intakeId,
            batch_id: batchId,
            section_id: sectionId,
          },
        })
      ).data.data,
  });

  useEffect(() => {
    if (marksQuery.data?.rows) {
      const next: Record<number, { attendance_status: string; obtained_marks: number | null; assessment_remark?: string }> = {};
      for (const r of marksQuery.data.rows) {
        next[r.exam_candidate_id] = {
          attendance_status: r.attendance_status || 'present',
          obtained_marks: r.obtained_marks,
          assessment_remark: r.assessment_remark || '',
        };
      }
      setDraftEdits(next);
    }
  }, [marksQuery.data]);

  const refreshMarks = async () => {
    await queryClient.invalidateQueries({ queryKey: ['tenant-component-marks', examId, activeComponentId] });
  };

  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      const entries = Object.entries(draftEdits).map(([cid, val]) => ({
        exam_candidate_id: Number(cid),
        attendance_status: val.attendance_status,
        obtained_marks: val.attendance_status === 'present' ? val.obtained_marks : null,
        assessment_remark: val.assessment_remark || null,
      }));
      return (
        await tenantClient.post(`/tenant/exams/${examId}/component-marks/draft`, {
          exam_subject_component_id: activeComponentId,
          entries,
        })
      ).data;
    },
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await refreshMarks();
    },
    onError: (err: any) => notify.error('Save Error', err?.response?.data?.message || 'Unable to save draft marks'),
  });

  const submitMutation = useMutation({
    mutationFn: async () =>
      (await tenantClient.post(`/tenant/exams/${examId}/component-marks/submit`, { exam_subject_component_id: activeComponentId })).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await refreshMarks();
    },
    onError: (err: any) => notify.error('Submit Error', err?.response?.data?.message || 'Unable to submit marks'),
  });

  const verifyMutation = useMutation({
    mutationFn: async ({ decision, comments }: { decision: 'verified' | 'returned'; comments?: string }) =>
      (
        await tenantClient.post(`/tenant/exams/${examId}/component-marks/verify`, {
          exam_subject_component_id: activeComponentId,
          decision,
          comments,
        })
      ).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      setActionModal({ type: 'reopen', open: false });
      setReasonText('');
      await refreshMarks();
    },
    onError: (err: any) => notify.error('Verify Error', err?.response?.data?.message || 'Verification failed'),
  });

  const approveMutation = useMutation({
    mutationFn: async ({ decision, comments }: { decision: 'approved' | 'returned'; comments?: string }) =>
      (
        await tenantClient.post(`/tenant/exams/${examId}/component-marks/approve`, {
          exam_subject_component_id: activeComponentId,
          decision,
          comments,
        })
      ).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      setActionModal({ type: 'reopen', open: false });
      setReasonText('');
      await refreshMarks();
    },
    onError: (err: any) => notify.error('Approval Error', err?.response?.data?.message || 'Approval failed'),
  });

  const reopenMutation = useMutation({
    mutationFn: async (reason: string) =>
      (
        await tenantClient.post(`/tenant/exams/${examId}/component-marks/reopen`, {
          exam_subject_component_id: activeComponentId,
          reason,
        })
      ).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      setActionModal({ type: 'reopen', open: false });
      setReasonText('');
      await refreshMarks();
    },
    onError: (err: any) => notify.error('Reopen Error', err?.response?.data?.message || 'Reopen failed'),
  });

  const component = marksQuery.data?.component;
  const rows = marksQuery.data?.rows || [];
  const approvals = marksQuery.data?.approvals || [];
  const isLocked = rows.some((r: any) => r.entry_status === 'locked' || r.entry_status === 'approved');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 12,
          padding: 14,
          borderRadius: 10,
          background: '#F8FAFC',
          border: '1px solid #E2E8F0',
        }}
      >
        <Select
          allowClear
          popupMatchSelectWidth={false}
          style={{ width: '100%' }}
          placeholder="All Academic Years"
          value={sessionId}
          onChange={(v) => {
            setSessionId(v);
            setIntakeId(undefined);
            setBatchId(undefined);
            setSectionId(undefined);
          }}
          options={sessions.map((s: any) => ({ value: s.id, label: `${s.name}${s.is_current ? ' (Current)' : ''}` }))}
        />
        <Select
          allowClear
          popupMatchSelectWidth={false}
          style={{ width: '100%' }}
          placeholder="All Programs / Courses"
          value={programId}
          onChange={(v) => {
            setProgramId(v);
            setSemesterId(undefined);
            setIntakeId(undefined);
            setBatchId(undefined);
            setSectionId(undefined);
          }}
          options={programs.map((p: any) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
        />
        <Select
          allowClear
          popupMatchSelectWidth={false}
          style={{ width: '100%' }}
          placeholder="Exam Offering (Optional)"
          value={offeringId}
          onChange={handleSelectOffering}
          options={filteredOfferings.map((o: any) => ({
            value: o.id,
            label: `${o.exam_name} — ${o.program_code}${o.session_name ? ` [${o.session_name}]` : ''}`,
          }))}
        />
        {programSemesters.length > 0 && (
          <Select
            allowClear
            popupMatchSelectWidth={false}
            style={{ width: '100%' }}
            placeholder="All Semesters / Phases"
            value={semesterId}
            onChange={setSemesterId}
            options={programSemesters.map((s: any) => ({ value: s.id, label: s.name }))}
          />
        )}
        <Select
          allowClear
          popupMatchSelectWidth={false}
          style={{ width: '100%' }}
          placeholder="All Intakes"
          value={intakeId}
          onChange={setIntakeId}
          options={programIntakes.map((i: any) => ({ value: i.id, label: i.name }))}
        />
        <Select
          allowClear
          popupMatchSelectWidth={false}
          style={{ width: '100%' }}
          placeholder="All Batches & Shifts"
          value={batchId}
          onChange={(v) => {
            setBatchId(v);
            setSectionId(undefined);
          }}
          options={programBatches.map((b: any) => ({ value: b.id, label: `${b.name} (${b.shift})` }))}
        />
        <Select
          allowClear
          popupMatchSelectWidth={false}
          style={{ width: '100%' }}
          placeholder="All Shift Groups"
          value={sectionId}
          onChange={setSectionId}
          options={programSections.map((sec: any) => ({ value: sec.id, label: `${sec.name} (${sec.shift})` }))}
        />
      </div>

      <Space wrap>
        <Select
          style={{ width: 240 }}
          placeholder="Select Exam"
          value={examId}
          onChange={(v) => {
            setExamId(v);
            onSelectExam?.(v);
          }}
          options={exams.map((e: any) => ({ value: e.id, label: `${e.name} (${e.code})` }))}
        />
        <Select
          style={{ width: 240 }}
          placeholder="Select Subject"
          value={selectedSubject?.id}
          onChange={(v) => {
            setSubjectId(v);
            setComponentId(undefined);
          }}
          options={subjects.map((s: any) => ({
            value: s.id,
            label: `${s.subject_code_snapshot || s.course_code} — ${s.subject_name_snapshot || s.course_name}`,
          }))}
        />
        <Select
          style={{ width: 240 }}
          placeholder="Select Component"
          value={activeComponentId}
          onChange={setComponentId}
          options={components.map((c: any) => ({
            value: c.id,
            label: `${c.name_snapshot} (Max ${Number(c.maximum_marks)})`,
          }))}
        />
      </Space>

      {!activeComponentId ? (
        <Empty description="Snapshot subjects and components under Exam Operations first to enter component-wise marks." />
      ) : (
        <>
          {component && (
            <Alert
              type={isLocked ? 'success' : 'info'}
              showIcon
              message={
                <Space wrap>
                  <strong>{component.name_snapshot}</strong>
                  <Tag color="blue">{component.category}</Tag>
                  <Tag color="geekblue">{component.stage}</Tag>
                  <span>Max: <strong>{Number(component.maximum_marks)}</strong></span>
                  {component.minimum_pass_marks != null && (
                    <span>Pass: <strong>{Number(component.minimum_pass_marks)}</strong></span>
                  )}
                  {isLocked && <Tag icon={<LockOutlined />} color="green">Locked</Tag>}
                </Space>
              }
            />
          )}

          <Space wrap>
            <Button
              icon={<SaveOutlined />}
              disabled={isLocked || rows.length === 0}
              loading={saveDraftMutation.isPending}
              onClick={() => saveDraftMutation.mutate()}
            >
              Save Draft
            </Button>
            <Button
              type="primary"
              ghost
              icon={<SendOutlined />}
              disabled={isLocked || rows.length === 0}
              loading={submitMutation.isPending}
              onClick={() => submitMutation.mutate()}
            >
              Submit (Teacher)
            </Button>
            <Button
              type="primary"
              ghost
              icon={<CheckCircleOutlined />}
              disabled={isLocked || rows.length === 0}
              loading={verifyMutation.isPending}
              onClick={() => verifyMutation.mutate({ decision: 'verified' })}
            >
              Verify (Exam Officer)
            </Button>
            <Button
              danger
              icon={<RollbackOutlined />}
              disabled={isLocked || rows.length === 0}
              onClick={() => setActionModal({ type: 'return_verify', open: true })}
            >
              Return
            </Button>
            <Button
              type="primary"
              icon={<LockOutlined />}
              disabled={isLocked || rows.length === 0}
              loading={approveMutation.isPending}
              onClick={() => approveMutation.mutate({ decision: 'approved' })}
            >
              Approve & Lock (Admin)
            </Button>
            {isLocked && (
              <Button
                icon={<UnlockOutlined />}
                onClick={() => setActionModal({ type: 'reopen', open: true })}
              >
                Reopen Locked Marks
              </Button>
            )}
          </Space>

          <Table
            rowKey="exam_candidate_id"
            size="small"
            loading={marksQuery.isLoading}
            dataSource={rows}
            pagination={false}
            columns={[
              { title: 'Roll No.', dataIndex: 'roll_number', width: 140, render: (r: string) => <code>{r}</code> },
              {
                title: 'Student',
                render: (_: any, r: any) => (
                  <div>
                    <strong>{r.full_name_en}</strong>
                    <div style={{ fontSize: 12, color: '#64748B' }}>{r.student_number}</div>
                  </div>
                ),
              },
              {
                title: 'Attendance',
                width: 155,
                render: (_: any, r: any) => {
                  const current = draftEdits[r.exam_candidate_id] || { attendance_status: 'present', obtained_marks: null };
                  return (
                    <Select
                      size="small"
                      disabled={isLocked}
                      style={{ width: 140 }}
                      value={current.attendance_status}
                      onChange={(val) =>
                        setDraftEdits((prev) => ({
                          ...prev,
                          [r.exam_candidate_id]: {
                            ...current,
                            attendance_status: val,
                            obtained_marks: val === 'present' ? current.obtained_marks : null,
                          },
                        }))
                      }
                      options={[
                        { value: 'present', label: 'Present' },
                        { value: 'absent', label: 'Absent' },
                        { value: 'excused', label: 'Excused' },
                        { value: 'withheld', label: 'Withheld' },
                        { value: 'not_applicable', label: 'N/A' },
                      ]}
                    />
                  );
                },
              },
              {
                title: `Obtained (Max ${component ? Number(component.maximum_marks) : ''})`,
                width: 150,
                render: (_: any, r: any) => {
                  const current = draftEdits[r.exam_candidate_id] || { attendance_status: 'present', obtained_marks: null };
                  return (
                    <InputNumber
                      size="small"
                      disabled={isLocked || current.attendance_status !== 'present'}
                      min={0}
                      max={component ? Number(component.maximum_marks) : 100}
                      step={0.5}
                      style={{ width: '100%' }}
                      value={current.attendance_status === 'present' ? current.obtained_marks : null}
                      onChange={(val) =>
                        setDraftEdits((prev) => ({
                          ...prev,
                          [r.exam_candidate_id]: {
                            ...current,
                            obtained_marks: val === null ? null : Number(val),
                          },
                        }))
                      }
                    />
                  );
                },
              },
              {
                title: 'Remark',
                render: (_: any, r: any) => {
                  const current = draftEdits[r.exam_candidate_id] || { attendance_status: 'present', obtained_marks: null };
                  return (
                    <Input
                      size="small"
                      disabled={isLocked}
                      placeholder="Optional"
                      value={current.assessment_remark || ''}
                      onChange={(e) =>
                        setDraftEdits((prev) => ({
                          ...prev,
                          [r.exam_candidate_id]: {
                            ...current,
                            assessment_remark: e.target.value,
                          },
                        }))
                      }
                    />
                  );
                },
              },
              {
                title: 'Workflow Status',
                dataIndex: 'entry_status',
                width: 120,
                render: (st: string) => <StatusBadge status={st} />,
              },
            ]}
          />

          {approvals.length > 0 && (
            <div>
              <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                Approval & Audit Timeline
              </Typography.Text>
              <Timeline
                items={approvals.map((a: any) => ({
                  children: (
                    <div>
                      <strong>{a.stage.replace('_', ' ').toUpperCase()}</strong> — <Tag>{a.decision}</Tag>{' '}
                      by <strong>{a.actor_name || `User #${a.acted_by}`}</strong> at {a.acted_at}
                      {a.comments ? <div style={{ color: '#64748B', fontSize: 12 }}>{a.comments}</div> : null}
                    </div>
                  ),
                }))}
              />
            </div>
          )}
        </>
      )}

      <Modal
        title={actionModal.type === 'reopen' ? 'Reopen Locked Marks' : 'Return Marks for Correction'}
        open={actionModal.open}
        onCancel={() => setActionModal({ ...actionModal, open: false })}
        onOk={() => {
          if (!reasonText.trim()) {
            notify.error('Reason Required', 'Please provide a reason.');
            return;
          }
          if (actionModal.type === 'reopen') {
            reopenMutation.mutate(reasonText.trim());
          } else if (actionModal.type === 'return_verify') {
            verifyMutation.mutate({ decision: 'returned', comments: reasonText.trim() });
          } else {
            approveMutation.mutate({ decision: 'returned', comments: reasonText.trim() });
          }
        }}
      >
        <Input.TextArea
          rows={3}
          placeholder="Enter mandatory reason / comment..."
          value={reasonText}
          onChange={(e) => setReasonText(e.target.value)}
        />
      </Modal>
    </div>
  );
};
