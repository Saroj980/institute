import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FilePdfOutlined,
  SaveOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Empty,
  Input,
  InputNumber,
  Select,
  Space,
  Spin,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, notify } from '../../widgets';

interface Props {
  exams: any[];
  onDownloadMarksheetPdf?: (examId: number, studentProfileId: number) => void;
}

interface CellMark {
  theory_obtained?: number | null;
  practical_obtained?: number | null;
  is_absent: boolean;
  is_theory_absent: boolean;
  is_practical_absent: boolean;
}

const fmt = (val?: number | string | null): string => {
  if (val === undefined || val === null || val === '') return '';
  const n = Number(val);
  return Number.isNaN(n) ? '' : String(Number(n.toFixed(2)));
};

export const ExcelMarksEntrySheet: React.FC<Props> = ({ exams, onDownloadMarksheetPdf }) => {
  const queryClient = useQueryClient();
  const gridRef = useRef<HTMLDivElement>(null);

  const [sessionId, setSessionId] = useState<number | undefined>();
  const [programId, setProgramId] = useState<number | undefined>();
  const [offeringId, setOfferingId] = useState<number | undefined>();
  const [semesterId, setSemesterId] = useState<number | undefined>();
  const [intakeId, setIntakeId] = useState<number | undefined>();
  const [batchId, setBatchId] = useState<number | undefined>();
  const [sectionId, setSectionId] = useState<number | undefined>();
  const [studentSearch, setStudentSearch] = useState('');
  const [activeRowId, setActiveRowId] = useState<number | null>(null);
  const [savingRowId, setSavingRowId] = useState<number | null>(null);
  const [cellMap, setCellMap] = useState<Record<string, CellMark>>({});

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
      setSessionId(picked.academic_session_id ? Number(picked.academic_session_id) : undefined);
      setProgramId(picked.program_id ? Number(picked.program_id) : undefined);
      setSemesterId(picked.semester_id ? Number(picked.semester_id) : undefined);
      setIntakeId(undefined);
      setBatchId(undefined);
    }
  };

  useEffect(() => {
    if (filteredOfferings.length > 0 && !filteredOfferings.some((o: any) => o.id === offeringId)) {
      const first = filteredOfferings[0];
      setOfferingId(first.id);
      if (!sessionId && first.academic_session_id) setSessionId(Number(first.academic_session_id));
      if (!programId && first.program_id) setProgramId(Number(first.program_id));
    } else if (filteredOfferings.length === 0) {
      setOfferingId(undefined);
    }
  }, [filteredOfferings, offeringId, sessionId, programId]);

  const selectedOffering = allOfferings.find((o: any) => o.id === offeringId) || null;
  const activeExamId = selectedOffering?.exam_id ?? exams[0]?.id;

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

  const matrixQuery = useQuery({
    queryKey: [
      'tenant-exam-marks-matrix',
      activeExamId,
      offeringId,
      sessionId,
      programId,
      semesterId,
      intakeId,
      batchId,
      sectionId,
    ],
    enabled: Boolean(activeExamId),
    queryFn: async () =>
      (
        await tenantClient.get<{ data: { subjects: any[]; students: any[]; marks: Record<string, any> } }>(
          `/tenant/exams/${activeExamId}/marks-matrix`,
          {
            params: {
              exam_offering_id: offeringId,
              academic_session_id: sessionId,
              program_id: programId,
              semester_id: semesterId,
              intake_id: intakeId,
              batch_id: batchId,
              section_id: sectionId,
            },
          }
        )
      ).data.data,
  });

  useEffect(() => {
    if (matrixQuery.data?.marks) {
      const next: Record<string, CellMark> = {};
      Object.entries(matrixQuery.data.marks).forEach(([key, val]: [string, any]) => {
        next[key] = {
          theory_obtained: val.theory_obtained,
          practical_obtained: val.practical_obtained,
          is_absent: Boolean(val.is_absent),
          is_theory_absent: Boolean(val.is_theory_absent ?? val.is_absent),
          is_practical_absent: Boolean(val.is_practical_absent ?? val.is_absent),
        };
      });
      setCellMap(next);
    } else {
      setCellMap({});
    }
  }, [matrixQuery.data]);

  const subjects = matrixQuery.data?.subjects || [];
  const students = matrixQuery.data?.students || [];

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (st: any) =>
        (st.full_name_en || '').toLowerCase().includes(q) ||
        (st.student_number || '').toLowerCase().includes(q) ||
        String(st.roll_number || '').toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const isSubjectAssignedToStudent = (sub: any, studentProfileId: number) => {
    if (!sub.is_optional) return true;
    const assigned: number[] = sub.assigned_student_ids || [];
    if (assigned.length === 0) return true;
    return assigned.includes(studentProfileId);
  };

  const updateCell = (studentId: number, subjectId: number, patch: Partial<CellMark>) => {
    const key = `${studentId}_${subjectId}`;
    setCellMap((prev) => {
      const cur = prev[key] || { is_absent: false, is_theory_absent: false, is_practical_absent: false };
      const nextThAbs = patch.is_theory_absent ?? cur.is_theory_absent;
      const nextPrAbs = patch.is_practical_absent ?? cur.is_practical_absent;
      return {
        ...prev,
        [key]: {
          ...cur,
          ...patch,
          is_theory_absent: nextThAbs,
          is_practical_absent: nextPrAbs,
          is_absent: patch.is_absent ?? (nextThAbs && nextPrAbs),
        },
      };
    });
  };

  const saveEntriesMutation = useMutation({
    mutationFn: async (entries: any[]) =>
      (await tenantClient.post(`/tenant/exams/${activeExamId}/marks-matrix`, { entries })).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      setSavingRowId(null);
      await queryClient.invalidateQueries({ queryKey: ['tenant-exam-marks-matrix'] });
    },
    onError: (err: any) => {
      setSavingRowId(null);
      notify.error('Marks Save Error', err?.response?.data?.message || 'Unable to save marks');
    },
  });

  const buildEntriesForStudents = (targetStudents: any[]) => {
    const entries: any[] = [];
    targetStudents.forEach((st: any) => {
      subjects.forEach((sub: any) => {
        if (!isSubjectAssignedToStudent(sub, st.student_profile_id)) return;
        const key = `${st.student_profile_id}_${sub.id}`;
        const cell = cellMap[key];
        if (!cell) return;
        if (
          cell.is_absent ||
          cell.is_theory_absent ||
          cell.is_practical_absent ||
          (cell.theory_obtained !== undefined && cell.theory_obtained !== null) ||
          (cell.practical_obtained !== undefined && cell.practical_obtained !== null)
        ) {
          entries.push({
            student_profile_id: st.student_profile_id,
            exam_subject_id: sub.id,
            theory_obtained: cell.is_theory_absent || cell.is_absent ? null : (cell.theory_obtained ?? null),
            practical_obtained:
              sub.pr_enabled && !cell.is_practical_absent && !cell.is_absent
                ? (cell.practical_obtained ?? null)
                : null,
            is_absent: Boolean(cell.is_absent),
            is_theory_absent: Boolean(cell.is_theory_absent || cell.is_absent),
            is_practical_absent: Boolean(cell.is_practical_absent || cell.is_absent),
          });
        }
      });
    });
    return entries;
  };

  const handleSaveStudentRow = (st: any) => {
    const entries = buildEntriesForStudents([st]);
    if (entries.length === 0) {
      notify.info('No Marks Entered', `Enter marks for ${st.full_name_en} before saving.`);
      return;
    }
    setSavingRowId(st.student_profile_id);
    saveEntriesMutation.mutate(entries);
  };

  const hasInvalidMarks = filteredStudents.some((st) =>
    subjects.some((sub) => {
      const cell = cellMap[`${st.student_profile_id}_${sub.id}`];
      if (!cell) return false;
      const thAbs = Boolean(cell.is_absent || cell.is_theory_absent);
      const prAbs = Boolean(cell.is_absent || cell.is_practical_absent);
      const thFull = Number(sub.theory_full_marks ?? 0);
      const prFull = Number(sub.practical_full_marks ?? 0);
      const thBad =
        !thAbs &&
        cell.theory_obtained !== null &&
        cell.theory_obtained !== undefined &&
        (Number(cell.theory_obtained) < 0 || (thFull > 0 && Number(cell.theory_obtained) > thFull));
      const prBad =
        !prAbs &&
        sub.pr_enabled &&
        cell.practical_obtained !== null &&
        cell.practical_obtained !== undefined &&
        (Number(cell.practical_obtained) < 0 || (prFull > 0 && Number(cell.practical_obtained) > prFull));
      return thBad || prBad;
    })
  );

  const handleSaveAll = () => {
    if (hasInvalidMarks) {
      notify.error('Invalid Marks', 'Some marks exceed the maximum full marks or are below 0. Fix highlighted cells first.');
      return;
    }
    const entries = buildEntriesForStudents(filteredStudents);
    if (entries.length === 0) {
      notify.info('No Marks Entered', 'Enter marks in at least one cell before saving.');
      return;
    }
    saveEntriesMutation.mutate(entries);
  };

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    colIndex: number
  ) => {
    const container = gridRef.current;
    if (!container) return;

    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const step = e.shiftKey ? -1 : 1;
      for (let r = rowIndex + step; r >= 0 && r < filteredStudents.length; r += step) {
        const target = container.querySelector<HTMLInputElement>(
          `input[data-mrow="${r}"][data-mcol="${colIndex}"]:not(:disabled)`
        );
        if (target) {
          target.focus();
          target.select();
          return;
        }
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      for (let r = rowIndex - 1; r >= 0; r--) {
        const target = container.querySelector<HTMLInputElement>(
          `input[data-mrow="${r}"][data-mcol="${colIndex}"]:not(:disabled)`
        );
        if (target) {
          target.focus();
          target.select();
          return;
        }
      }
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const step = e.key === 'ArrowRight' ? 1 : -1;
      const maxCol = subjects.length * 2 - 1;
      for (let c = colIndex + step; c >= 0 && c <= maxCol; c += step) {
        const target = container.querySelector<HTMLInputElement>(
          `input[data-mrow="${rowIndex}"][data-mcol="${c}"]:not(:disabled)`
        );
        if (target) {
          e.preventDefault();
          target.focus();
          target.select();
          return;
        }
      }
    }
  };

  return (
    <AnimatedCard
      title="Excel Matrix Marks Entry"
      extra={
        <Space wrap>
          <Input
            allowClear
            size="middle"
            prefix={<SearchOutlined />}
            placeholder="Search student / roll..."
            value={studentSearch}
            onChange={(e) => setStudentSearch(e.target.value)}
            style={{ width: 200 }}
          />
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={saveEntriesMutation.isPending && savingRowId === null}
            disabled={!activeExamId || filteredStudents.length === 0 || subjects.length === 0 || hasInvalidMarks}
            onClick={handleSaveAll}
          >
            Save All Marks
          </Button>
        </Space>
      }
    >
      {/* Cascading Academic Filters — Wide Responsive Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 12,
          marginBottom: 14,
          padding: 14,
          borderRadius: 10,
          background: '#F8FAFC',
          border: '1px solid #E2E8F0',
        }}
      >
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 4, textTransform: 'uppercase' }}>
            Academic Year
          </div>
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
            }}
            options={sessions.map((s: any) => ({ value: s.id, label: `${s.name}${s.is_current ? ' (Current)' : ''}` }))}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 4, textTransform: 'uppercase' }}>
            Program / Course
          </div>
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
            }}
            options={programs.map((p: any) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 4, textTransform: 'uppercase' }}>
            Exam Offering
          </div>
          <Select
            popupMatchSelectWidth={false}
            style={{ width: '100%' }}
            placeholder="Select Exam Offering"
            value={offeringId}
            onChange={handleSelectOffering}
            options={allOfferings.map((o: any) => ({
              value: o.id,
              label: `${o.exam_name} — ${o.program_code}${o.session_name ? ` [${o.session_name}]` : ''}`,
            }))}
          />
        </div>
        {programSemesters.length > 0 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 4, textTransform: 'uppercase' }}>
              Semester / Phase
            </div>
            <Select
              allowClear
              popupMatchSelectWidth={false}
              style={{ width: '100%' }}
              placeholder="All Semesters / Phases"
              value={semesterId}
              onChange={setSemesterId}
              options={programSemesters.map((s: any) => ({ value: s.id, label: s.name }))}
            />
          </div>
        )}
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 4, textTransform: 'uppercase' }}>
            Intake
          </div>
          <Select
            allowClear
            popupMatchSelectWidth={false}
            style={{ width: '100%' }}
            placeholder="All Intakes"
            value={intakeId}
            onChange={setIntakeId}
            options={programIntakes.map((i: any) => ({ value: i.id, label: i.name }))}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 4, textTransform: 'uppercase' }}>
            Batch &amp; Shift
          </div>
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
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 4, textTransform: 'uppercase' }}>
            Shift Group
          </div>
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
      </div>

      <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 10 }}>
        Excel Navigation: <strong>Enter / ↓</strong> next student • <strong>↑ / Shift+Enter</strong> previous student •{' '}
        <strong>← / →</strong> move across Theory &amp; Practical subjects. Scroll horizontally to enter all subjects.
      </Typography.Text>

      <Spin spinning={matrixQuery.isLoading}>
        {subjects.length === 0 || filteredStudents.length === 0 ? (
          <Empty description="Select Exam Offering / Semester above with configured subjects and enrolled students." />
        ) : (
          <div
            ref={gridRef}
            className="exam-setup-grid"
            style={{
              overflowX: 'auto',
              border: '1px solid #CBD5E1',
              borderRadius: 8,
              background: '#FFFFFF',
            }}
          >
            <table
              style={{
                width: 'max-content',
                minWidth: '100%',
                borderCollapse: 'separate',
                borderSpacing: 0,
                fontSize: 12.5,
              }}
            >
              <thead>
                <tr style={{ background: '#F8FAFC' }}>
                  <th
                    style={{
                      position: 'sticky',
                      left: 0,
                      zIndex: 3,
                      background: '#F1F5F9',
                      borderBottom: '1px solid #CBD5E1',
                      borderRight: '1px solid #CBD5E1',
                      padding: '10px 10px',
                      minWidth: 54,
                      textAlign: 'center',
                      color: '#021D6E',
                      fontWeight: 700,
                    }}
                  >
                    S.No.
                  </th>
                  <th
                    style={{
                      position: 'sticky',
                      left: 54,
                      zIndex: 3,
                      background: '#F1F5F9',
                      borderBottom: '1px solid #CBD5E1',
                      borderRight: '2px solid #CBD5E1',
                      padding: '10px 12px',
                      minWidth: 195,
                      textAlign: 'left',
                      color: '#021D6E',
                      fontWeight: 700,
                    }}
                  >
                    Student Details
                  </th>

                  {subjects.map((sub: any) => {
                    const thF = Number(sub.theory_full_marks ?? 0);
                    const thP = Number(sub.theory_pass_marks ?? 0);
                    const prF = Number(sub.practical_full_marks ?? 0);
                    const prP = Number(sub.practical_pass_marks ?? 0);
                    const totF = thF + (sub.pr_enabled ? prF : 0);
                    const totP = thP + (sub.pr_enabled ? prP : 0);

                    return (
                      <th
                        key={sub.id}
                        style={{
                          minWidth: 205,
                          borderBottom: '1px solid #CBD5E1',
                          borderRight: '1px solid #CBD5E1',
                          padding: '10px 14px',
                          textAlign: 'center',
                          verticalAlign: 'bottom',
                          background: '#F8FAFC',
                        }}
                      >
                        <div
                          style={{
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: '#DC2626',
                            marginBottom: 6,
                            paddingBottom: 5,
                            borderBottom: '1px dashed #E2E8F0',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          F.M : {fmt(totF)} &nbsp;&nbsp;|&nbsp;&nbsp; P.M : {fmt(totP)}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'center',
                            gap: 24,
                            fontSize: 11,
                            color: '#334155',
                            lineHeight: 1.4,
                            marginBottom: 8,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, color: '#0F172A' }}>Th.</div>
                            <div>F.M : {fmt(thF)}</div>
                            <div>P.M : {fmt(thP)}</div>
                          </div>
                          {sub.pr_enabled ? (
                            <div>
                              <div style={{ fontWeight: 700, color: '#0F172A' }}>Pr.</div>
                              <div>F.M : {fmt(prF)}</div>
                              <div>P.M : {fmt(prP)}</div>
                            </div>
                          ) : (
                            <div style={{ color: '#94A3B8' }}>
                              <div style={{ fontWeight: 700 }}>Pr.</div>
                              <div>—</div>
                            </div>
                          )}
                        </div>
                        <div style={{ fontWeight: 700, color: '#021D6E', fontSize: 12.5, lineHeight: 1.3 }}>
                          {sub.course_name}{' '}
                          {sub.is_optional ? (
                            <Tag color="orange" style={{ marginInlineEnd: 0, fontSize: 10 }}>
                              Opt
                            </Tag>
                          ) : null}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748B', fontWeight: 500, marginTop: 2 }}>
                          {sub.course_code}
                        </div>
                      </th>
                    );
                  })}

                  <th
                    style={{
                      position: 'sticky',
                      right: 0,
                      zIndex: 3,
                      background: '#F1F5F9',
                      borderBottom: '1px solid #CBD5E1',
                      borderLeft: '2px solid #CBD5E1',
                      padding: '10px 12px',
                      minWidth: 108,
                      textAlign: 'center',
                      color: '#021D6E',
                      fontWeight: 700,
                    }}
                  >
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map((st: any, rowIndex: number) => {
                  const isActive = activeRowId === st.student_profile_id;
                  const rowBg = isActive ? '#EFF6FF' : rowIndex % 2 === 0 ? '#FFFFFF' : '#FAFCFF';

                  return (
                    <tr key={st.student_profile_id} style={{ background: rowBg }}>
                      <td
                        style={{
                          position: 'sticky',
                          left: 0,
                          zIndex: 2,
                          background: isActive ? '#EFF6FF' : '#F8FAFC',
                          borderBottom: '1px solid #E2E8F0',
                          borderRight: '1px solid #CBD5E1',
                          padding: '8px 10px',
                          textAlign: 'center',
                          fontWeight: 600,
                          color: '#334155',
                        }}
                      >
                        {rowIndex + 1}
                      </td>
                      <td
                        style={{
                          position: 'sticky',
                          left: 54,
                          zIndex: 2,
                          background: isActive ? '#EFF6FF' : '#F8FAFC',
                          borderBottom: '1px solid #E2E8F0',
                          borderRight: '2px solid #CBD5E1',
                          padding: '8px 12px',
                        }}
                      >
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{st.full_name_en}</div>
                        <div style={{ fontSize: 11.5, color: '#475569' }}>
                          Roll No : <code>{st.roll_number || st.student_number}</code>
                        </div>
                        <div style={{ fontSize: 11, color: '#64748B' }}>
                          {[st.intake_name, st.batch_name, st.semester_name].filter(Boolean).join(' • ') || st.student_number}
                        </div>
                      </td>

                      {subjects.map((sub: any, subIdx: number) => {
                        const assigned = isSubjectAssignedToStudent(sub, st.student_profile_id);
                        const key = `${st.student_profile_id}_${sub.id}`;
                        const cell = cellMap[key] || {
                          is_absent: false,
                          is_theory_absent: false,
                          is_practical_absent: false,
                        };
                        const thDisabledByAbs = cell.is_theory_absent || cell.is_absent;
                        const prDisabledByAbs = cell.is_practical_absent || cell.is_absent;
                        const thFull = Number(sub.theory_full_marks ?? 0);
                        const prFull = Number(sub.practical_full_marks ?? 0);
                        const thOver = !thDisabledByAbs && thFull > 0 && cell.theory_obtained !== null && cell.theory_obtained !== undefined && Number(cell.theory_obtained) > thFull;
                        const prOver = !prDisabledByAbs && prFull > 0 && cell.practical_obtained !== null && cell.practical_obtained !== undefined && Number(cell.practical_obtained) > prFull;

                        if (!assigned) {
                          return (
                            <td
                              key={sub.id}
                              style={{
                                borderBottom: '1px solid #E2E8F0',
                                borderRight: '1px solid #E2E8F0',
                                padding: '8px',
                                textAlign: 'center',
                                color: '#94A3B8',
                                background: '#F8FAFC',
                              }}
                            >
                              <Tag style={{ margin: 0, fontSize: 10.5 }}>Not Assigned</Tag>
                            </td>
                          );
                        }

                        return (
                          <td
                            key={sub.id}
                            style={{
                              borderBottom: '1px solid #E2E8F0',
                              borderRight: '1px solid #E2E8F0',
                              padding: '8px 10px',
                              textAlign: 'center',
                              verticalAlign: 'middle',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                                <Tooltip title={thDisabledByAbs ? 'Theory Marked Absent' : thOver ? `Max TH: ${fmt(thFull)}` : `Theory (Max ${fmt(thFull)})`}>
                                  <InputNumber
                                    size="small"
                                    controls={false}
                                    min={0}
                                    disabled={thDisabledByAbs || (thFull <= 0 && sub.pr_enabled)}
                                    className={thOver ? 'excel-input-error' : undefined}
                                    placeholder={thDisabledByAbs ? 'AB' : 'Th.'}
                                    style={{ width: 68 }}
                                    value={thDisabledByAbs ? null : cell.theory_obtained}
                                    data-mrow={rowIndex}
                                    data-mcol={subIdx * 2}
                                    onFocus={() => setActiveRowId(st.student_profile_id)}
                                    onKeyDown={(e) => handleCellKeyDown(e, rowIndex, subIdx * 2)}
                                    onChange={(v) =>
                                      updateCell(st.student_profile_id, sub.id, {
                                        theory_obtained: v,
                                        is_theory_absent: false,
                                        is_absent: false,
                                      })
                                    }
                                  />
                                </Tooltip>
                                {thFull > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCell(st.student_profile_id, sub.id, {
                                        is_theory_absent: !thDisabledByAbs,
                                        theory_obtained: !thDisabledByAbs ? null : cell.theory_obtained,
                                      })
                                    }
                                    style={{
                                      border: thDisabledByAbs ? '1px solid #FCA5A5' : '1px solid #CBD5E1',
                                      background: thDisabledByAbs ? '#FEE2E2' : '#F8FAFC',
                                      color: thDisabledByAbs ? '#B91C1C' : '#475569',
                                      borderRadius: 4,
                                      fontSize: 10,
                                      fontWeight: 700,
                                      padding: '1px 7px',
                                      cursor: 'pointer',
                                      lineHeight: '15px',
                                    }}
                                  >
                                    Th: {thDisabledByAbs ? 'AB' : 'P'}
                                  </button>
                                )}
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                                <Tooltip
                                  title={
                                    !sub.pr_enabled
                                      ? 'Practical Disabled'
                                      : prDisabledByAbs
                                        ? 'Practical Marked Absent'
                                        : prOver
                                          ? `Max PR: ${fmt(prFull)}`
                                          : `Practical (Max ${fmt(prFull)})`
                                  }
                                >
                                  <InputNumber
                                    size="small"
                                    controls={false}
                                    min={0}
                                    disabled={!sub.pr_enabled || prDisabledByAbs}
                                    className={prOver ? 'excel-input-error' : undefined}
                                    placeholder={prDisabledByAbs && sub.pr_enabled ? 'AB' : 'Pr.'}
                                    style={{ width: 68 }}
                                    value={!sub.pr_enabled || prDisabledByAbs ? null : cell.practical_obtained}
                                    data-mrow={rowIndex}
                                    data-mcol={subIdx * 2 + 1}
                                    onFocus={() => setActiveRowId(st.student_profile_id)}
                                    onKeyDown={(e) => handleCellKeyDown(e, rowIndex, subIdx * 2 + 1)}
                                    onChange={(v) =>
                                      updateCell(st.student_profile_id, sub.id, {
                                        practical_obtained: v,
                                        is_practical_absent: false,
                                        is_absent: false,
                                      })
                                    }
                                  />
                                </Tooltip>
                                {sub.pr_enabled && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCell(st.student_profile_id, sub.id, {
                                        is_practical_absent: !prDisabledByAbs,
                                        practical_obtained: !prDisabledByAbs ? null : cell.practical_obtained,
                                      })
                                    }
                                    style={{
                                      border: prDisabledByAbs ? '1px solid #FCA5A5' : '1px solid #CBD5E1',
                                      background: prDisabledByAbs ? '#FEE2E2' : '#F8FAFC',
                                      color: prDisabledByAbs ? '#B91C1C' : '#475569',
                                      borderRadius: 4,
                                      fontSize: 10,
                                      fontWeight: 700,
                                      padding: '1px 7px',
                                      cursor: 'pointer',
                                      lineHeight: '15px',
                                    }}
                                  >
                                    Pr: {prDisabledByAbs ? 'AB' : 'P'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>
                        );
                      })}

                      <td
                        style={{
                          position: 'sticky',
                          right: 0,
                          zIndex: 2,
                          background: isActive ? '#EFF6FF' : '#FFFFFF',
                          borderBottom: '1px solid #E2E8F0',
                          borderLeft: '2px solid #CBD5E1',
                          padding: '8px 10px',
                          textAlign: 'center',
                        }}
                      >
                        <Space direction="vertical" size={4}>
                          <Button
                            size="small"
                            type="primary"
                            style={{
                              background: '#16A34A',
                              borderColor: '#16A34A',
                              fontWeight: 600,
                              minWidth: 74,
                            }}
                            loading={saveEntriesMutation.isPending && savingRowId === st.student_profile_id}
                            onClick={() => handleSaveStudentRow(st)}
                          >
                            Save
                          </Button>
                          {onDownloadMarksheetPdf && activeExamId && (
                            <Button
                              size="small"
                              icon={<FilePdfOutlined />}
                              onClick={() => onDownloadMarksheetPdf(activeExamId, st.student_profile_id)}
                            >
                              Sheet
                            </Button>
                          )}
                        </Space>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Spin>
    </AnimatedCard>
  );
};
