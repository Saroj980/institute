import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudDownloadOutlined,
  DeleteOutlined,
  SaveOutlined,
  SearchOutlined,
  TeamOutlined,
  UserAddOutlined,
} from '@ant-design/icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Checkbox,
  Collapse,
  Empty,
  Input,
  InputNumber,
  Modal,
  Segmented,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { notify } from '../../widgets';

export interface SubjectSetupRow {
  course_id: number;
  course_code: string;
  course_name: string;
  course_type: string;
  is_optional: boolean;
  semester_id?: number | null;
  semester_name?: string | null;
  semester_number?: number | null;
  display_order: number;
  credit_hours: number;
  theory_credit_hours: number;
  practical_credit_hours: number;
  theory_full_marks: number;
  theory_pass_marks: number;
  pr_enabled: boolean;
  practical_full_marks: number;
  practical_pass_marks: number;
  include_in_result: boolean;
  assigned_student_ids?: number[];
  assigned_students_count?: number;
}

interface EnrolledStudent {
  student_profile_id: number;
  person_id?: number;
  student_number: string;
  iemis_id?: string | null;
  full_name_en: string;
  primary_phone?: string | null;
  semester_name?: string | null;
  batch_name?: string | null;
  intake_name?: string | null;
  session_name?: string | null;
}

interface Props {
  offeringId: number;
  setupData: any;
  loading?: boolean;
  saveButtonLabel?: string;
}

const formatCleanNumber = (val?: number | string | null): string => {
  if (val === undefined || val === null || val === '') return '';
  const n = Number(val);
  return Number.isNaN(n) ? '' : String(Number(n.toFixed(2)));
};

export const ExamSubjectsSetupPanel: React.FC<Props> = ({
  offeringId,
  setupData,
  loading = false,
  saveButtonLabel = 'Save Subjects, Marks & Order',
}) => {
  const queryClient = useQueryClient();
  const gridRef = useRef<HTMLDivElement>(null);

  const [rows, setRows] = useState<SubjectSetupRow[]>([]);
  const [viewMode, setViewMode] = useState<'semester' | 'all'>('semester');
  const [semesterFilter, setSemesterFilter] = useState<string | number>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'compulsory' | 'optional'>('all');

  // Optional subject student assignment modal state
  const [assignModalRow, setAssignModalRow] = useState<SubjectSetupRow | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [studentSearch, setStudentSearch] = useState('');

  useEffect(() => {
    if (!setupData) {
      setRows([]);
      return;
    }
    const existing = setupData.exam_subjects || [];
    if (existing.length > 0) {
      const mapped: SubjectSetupRow[] = existing.map((es: any, idx: number) => {
        const prFull = Number(es.practical_full_marks ?? 0);
        const prPass = Number(es.practical_pass_marks ?? 0);
        const prEnabled = es.pr_enabled !== undefined ? Boolean(es.pr_enabled) : (prFull > 0 || prPass > 0);
        const totalCr = Number(es.effective_credit_hours ?? es.credit_hours ?? 4);
        const thFull = Number(es.theory_full_marks ?? 75);
        const defaultThCr = !prEnabled
          ? totalCr
          : thFull + prFull > 0
            ? Number((Math.round(totalCr * (thFull / (thFull + prFull)) * 2) / 2).toFixed(2))
            : Number((totalCr / 2).toFixed(2));
        const thCr = es.theory_credit_hours !== null && es.theory_credit_hours !== undefined
          ? Number(es.theory_credit_hours)
          : defaultThCr;
        const prCr = !prEnabled
          ? 0
          : es.practical_credit_hours !== null && es.practical_credit_hours !== undefined
            ? Number(es.practical_credit_hours)
            : Math.max(0, Number((totalCr - thCr).toFixed(2)));
        return {
          course_id: es.course_id,
          course_code: es.subject_code_snapshot || es.course_code,
          course_name: es.subject_name_snapshot || es.course_name,
          course_type: es.course_type || 'both',
          is_optional: Boolean(es.is_optional),
          semester_id: es.semester_id ?? null,
          semester_name: es.semester_name ?? null,
          semester_number: es.semester_number ?? null,
          display_order: Number(es.display_order ?? idx + 1),
          credit_hours: totalCr,
          theory_credit_hours: thCr,
          practical_credit_hours: prCr,
          theory_full_marks: thFull,
          theory_pass_marks: Number(es.theory_pass_marks ?? 27),
          pr_enabled: prEnabled,
          practical_full_marks: prFull,
          practical_pass_marks: prPass,
          include_in_result: es.include_in_result !== undefined ? Boolean(es.include_in_result) : true,
          assigned_student_ids: Array.isArray(es.assigned_student_ids) ? es.assigned_student_ids : [],
          assigned_students_count: Number(es.assigned_students_count ?? 0),
        };
      });
      setRows(mapped);
      const hasSemesters = mapped.some((r) => Boolean(r.semester_name));
      setViewMode(hasSemesters ? 'semester' : 'all');
    } else {
      setRows([]);
    }
  }, [setupData]);

  const loadCurriculumSubjects = () => {
    const courses = setupData?.curriculum_courses || [];
    const mapped: SubjectSetupRow[] = courses.map((c: any, idx: number) => {
      const full = Number(c.full_marks ?? 100);
      const pass = Number(c.pass_marks ?? 40);
      const hasExplicitSplit =
        c.theory_full_marks != null ||
        c.theory_pass_marks != null ||
        c.practical_full_marks != null ||
        c.practical_pass_marks != null;
      let thFull = 0;
      let thPass = 0;
      let prFull = 0;
      let prPass = 0;

      if (hasExplicitSplit) {
        thFull = Number(c.theory_full_marks ?? 0);
        thPass = Number(c.theory_pass_marks ?? 0);
        prFull = Number(c.practical_full_marks ?? 0);
        prPass = Number(c.practical_pass_marks ?? 0);
      } else if (c.course_type === 'theory') {
        thFull = full;
        thPass = pass;
      } else if (c.course_type === 'practical' || c.course_type === 'project') {
        prFull = full;
        prPass = pass;
      } else {
        thFull = Math.round(full * 0.75);
        thPass = Math.round(pass * 0.75);
        prFull = full - thFull;
        prPass = pass - thPass;
      }

      const totalCr = Number(c.credit_hours ?? 4);
      const prEnabled = prFull > 0 || prPass > 0 || c.course_type === 'practical' || c.course_type === 'project' || c.course_type === 'both';
      const thCr = !prEnabled
        ? totalCr
        : thFull + prFull > 0
          ? Number((Math.round(totalCr * (thFull / (thFull + prFull)) * 2) / 2).toFixed(2))
          : Number((totalCr / 2).toFixed(2));
      const prCr = !prEnabled ? 0 : Math.max(0, Number((totalCr - thCr).toFixed(2)));

      return {
        course_id: c.id,
        course_code: c.code,
        course_name: c.name,
        course_type: c.course_type,
        is_optional: Boolean(c.is_optional),
        semester_id: c.semester_id ?? null,
        semester_name: c.semester_name ?? null,
        semester_number: c.semester_number ?? null,
        display_order: idx + 1,
        credit_hours: totalCr,
        theory_credit_hours: thCr,
        practical_credit_hours: prCr,
        theory_full_marks: thFull,
        theory_pass_marks: thPass,
        pr_enabled: prEnabled,
        practical_full_marks: prFull,
        practical_pass_marks: prPass,
        include_in_result: true,
        assigned_student_ids: Array.isArray(c.assigned_student_ids) ? c.assigned_student_ids : [],
        assigned_students_count: Number(c.assigned_students_count ?? 0),
      };
    });
    setRows(mapped);
    const hasSemesters = mapped.some((r) => Boolean(r.semester_name));
    setViewMode(hasSemesters ? 'semester' : 'all');
  };

  const saveSubjectsMutation = useMutation({
    mutationFn: async () =>
      (
        await tenantClient.post(`/tenant/exams/offerings/${offeringId}/subjects`, {
          subjects: rows.map((r) => ({
            ...r,
            practical_full_marks: r.pr_enabled ? r.practical_full_marks : 0,
            practical_pass_marks: r.pr_enabled ? r.practical_pass_marks : 0,
          })),
        })
      ).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await queryClient.invalidateQueries({ queryKey: ['tenant-exam-offering-setup', offeringId] });
      await queryClient.invalidateQueries({ queryKey: ['tenant-exams'] });
    },
    onError: (err: any) => notify.error('Setup Error', err?.response?.data?.message || 'Unable to save subjects setup'),
  });

  const saveOptionalStudentsMutation = useMutation({
    mutationFn: async ({ courseId, studentIds }: { courseId: number; studentIds: number[] }) =>
      (
        await tenantClient.post(`/tenant/exams/offerings/${offeringId}/optional-subjects/${courseId}/students`, {
          student_profile_ids: studentIds,
        })
      ).data,
    onSuccess: async (res, vars) => {
      notify.fromApiResponse(res);
      setRows((prev) =>
        prev.map((r) =>
          r.course_id === vars.courseId
            ? {
                ...r,
                assigned_student_ids: vars.studentIds,
                assigned_students_count: vars.studentIds.length,
              }
            : r
        )
      );
      setAssignModalRow(null);
      await queryClient.invalidateQueries({ queryKey: ['tenant-exam-offering-setup', offeringId] });
    },
    onError: (err: any) =>
      notify.error('Assignment Error', err?.response?.data?.message || 'Unable to assign students'),
  });

  const updateRow = (courseId: number, patch: Partial<SubjectSetupRow>) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.course_id !== courseId) return r;
        const next = { ...r, ...patch };
        // Auto-enable PR if practical marks > 0 are set
        if (
          patch.pr_enabled === undefined &&
          ((patch.practical_full_marks !== undefined && patch.practical_full_marks > 0) ||
            (patch.practical_pass_marks !== undefined && patch.practical_pass_marks > 0))
        ) {
          next.pr_enabled = true;
        }
        return next;
      })
    );
  };

  const handleEnterNav = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const container = gridRef.current;
    if (!container) return;
    const inputs = Array.from(
      container.querySelectorAll<HTMLInputElement>('input.ant-input-number-input:not(:disabled)')
    );
    const currentIndex = inputs.indexOf(e.currentTarget);
    if (currentIndex === -1) return;
    const nextIndex = e.shiftKey ? currentIndex - 1 : currentIndex + 1;
    if (nextIndex >= 0 && nextIndex < inputs.length) {
      const target = inputs[nextIndex];
      target.focus();
      target.select();
    }
  };

  const semesterOptions = useMemo(() => {
    const map = new Map<string, { key: string; label: string; order: number }>();
    rows.forEach((r) => {
      const key = r.semester_name ? String(r.semester_id ?? r.semester_name) : 'unassigned';
      const label = r.semester_name || 'General / Unassigned Semester';
      const order = r.semester_number ?? 9999;
      if (!map.has(key)) {
        map.set(key, { key, label, order });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.order - b.order);
  }, [rows]);

  const filteredRows = useMemo(() => {
    return rows
      .filter((r) => {
        if (semesterFilter !== 'all') {
          const rKey = r.semester_name ? String(r.semester_id ?? r.semester_name) : 'unassigned';
          if (rKey !== String(semesterFilter)) return false;
        }
        if (typeFilter === 'compulsory' && r.is_optional) return false;
        if (typeFilter === 'optional' && !r.is_optional) return false;
        return true;
      })
      .sort((a, b) => a.display_order - b.display_order);
  }, [rows, semesterFilter, typeFilter]);

  const enrolledStudents: EnrolledStudent[] = setupData?.enrolled_students || [];
  const filteredModalStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return enrolledStudents;
    return enrolledStudents.filter(
      (s) =>
        s.full_name_en.toLowerCase().includes(q) ||
        s.student_number.toLowerCase().includes(q) ||
        (s.iemis_id || '').toLowerCase().includes(q) ||
        (s.batch_name || '').toLowerCase().includes(q) ||
        (s.intake_name || '').toLowerCase().includes(q) ||
        (s.semester_name || '').toLowerCase().includes(q) ||
        (s.session_name || '').toLowerCase().includes(q)
    );
  }, [enrolledStudents, studentSearch]);

  const openAssignModal = (row: SubjectSetupRow) => {
    setAssignModalRow(row);
    setSelectedStudentIds(row.assigned_student_ids || []);
    setStudentSearch('');
  };

  const renderSubjectsTable = (data: SubjectSetupRow[]) => (
    <Table
      rowKey="course_id"
      size="small"
      loading={loading}
      dataSource={data}
      pagination={false}
      scroll={{ x: 860 }}
      locale={{
        emptyText: (
          <Empty description="No subjects configured yet. Click 'Load Curriculum Subjects' above." />
        ),
      }}
      columns={[
        {
          title: 'Order',
          width: 70,
          render: (_: any, r: SubjectSetupRow) => (
            <InputNumber
              size="small"
              controls={false}
              min={1}
              style={{ width: 54 }}
              value={r.display_order}
              onKeyDown={handleEnterNav}
              onChange={(v) => updateRow(r.course_id, { display_order: Number(v ?? 1) })}
            />
          ),
        },
        {
          title: 'Subject',
          minWidth: 210,
          render: (_: any, r: SubjectSetupRow) => (
            <div>
              <Space size={6} wrap>
                <strong style={{ color: '#0F172A' }}>{r.course_name}</strong>
                {r.is_optional ? (
                  <Tag color="orange" style={{ marginInlineEnd: 0, fontSize: 11 }}>
                    Optional
                  </Tag>
                ) : null}
              </Space>
              <div style={{ fontSize: 12, color: '#64748B', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                <code>{r.course_code}</code>
                {viewMode === 'all' && r.semester_name ? (
                  <Tag color="blue" style={{ marginInlineEnd: 0, fontSize: 11 }}>
                    {r.semester_name}
                  </Tag>
                ) : null}
              </div>
              {r.is_optional && (
                <div style={{ marginTop: 4 }}>
                  <Tooltip title="View or assign students taking this optional subject">
                    <Button
                      size="small"
                      type={Number(r.assigned_students_count ?? 0) > 0 ? 'default' : 'dashed'}
                      icon={<UserAddOutlined />}
                      onClick={() => openAssignModal(r)}
                      style={{
                        fontSize: 11.5,
                        height: 24,
                        padding: '0 8px',
                        borderColor: Number(r.assigned_students_count ?? 0) > 0 ? '#93C5FD' : '#FDBA74',
                        color: Number(r.assigned_students_count ?? 0) > 0 ? '#032DA1' : '#C2410C',
                        background: Number(r.assigned_students_count ?? 0) > 0 ? '#EFF6FF' : '#FFF7ED',
                      }}
                    >
                      {Number(r.assigned_students_count ?? 0)} Students Assigned
                    </Button>
                  </Tooltip>
                </div>
              )}
            </div>
          ),
        },
        {
          title: 'Credits (Tot / TH / PR)',
          width: 225,
          render: (_: any, r: SubjectSetupRow) => (
            <Space size={6}>
              <Tooltip title="Overall Credit Hours">
                <InputNumber
                  size="small"
                  controls={false}
                  min={0}
                  step={0.5}
                  formatter={formatCleanNumber}
                  style={{ width: 64 }}
                  value={r.credit_hours}
                  onKeyDown={handleEnterNav}
                  onChange={(v) => {
                    const total = Math.max(0, Number(v ?? 0));
                    if (!r.pr_enabled) {
                      updateRow(r.course_id, {
                        credit_hours: total,
                        theory_credit_hours: total,
                        practical_credit_hours: 0,
                      });
                    } else {
                      const thCr = Math.min(total, r.theory_credit_hours);
                      const prCr = Math.max(0, Number((total - thCr).toFixed(2)));
                      updateRow(r.course_id, {
                        credit_hours: total,
                        theory_credit_hours: thCr,
                        practical_credit_hours: prCr,
                      });
                    }
                  }}
                />
              </Tooltip>
              <Tooltip title="Theory Credit (auto-updates PR)">
                <InputNumber
                  size="small"
                  controls={false}
                  min={0}
                  max={r.credit_hours}
                  step={0.5}
                  formatter={formatCleanNumber}
                  style={{ width: 64 }}
                  value={r.theory_credit_hours}
                  onKeyDown={handleEnterNav}
                  onChange={(v) => {
                    const raw = Math.max(0, Number(v ?? 0));
                    if (!r.pr_enabled) {
                      updateRow(r.course_id, {
                        theory_credit_hours: raw,
                        credit_hours: raw,
                        practical_credit_hours: 0,
                      });
                    } else {
                      const thCr = Math.min(r.credit_hours, raw);
                      const prCr = Math.max(0, Number((r.credit_hours - thCr).toFixed(2)));
                      updateRow(r.course_id, {
                        theory_credit_hours: thCr,
                        practical_credit_hours: prCr,
                      });
                    }
                  }}
                />
              </Tooltip>
              <Tooltip title="Practical Credit (auto-updates TH)">
                <InputNumber
                  size="small"
                  controls={false}
                  min={0}
                  max={r.credit_hours}
                  step={0.5}
                  formatter={formatCleanNumber}
                  disabled={!r.pr_enabled}
                  style={{ width: 64 }}
                  value={r.pr_enabled ? r.practical_credit_hours : 0}
                  onKeyDown={handleEnterNav}
                  onChange={(v) => {
                    const prCr = Math.min(r.credit_hours, Math.max(0, Number(v ?? 0)));
                    const thCr = Math.max(0, Number((r.credit_hours - prCr).toFixed(2)));
                    updateRow(r.course_id, {
                      practical_credit_hours: prCr,
                      theory_credit_hours: thCr,
                    });
                  }}
                />
              </Tooltip>
            </Space>
          ),
        },
        {
          title: 'TH Full / Pass',
          width: 168,
          render: (_: any, r: SubjectSetupRow) => (
            <Space size={5}>
              <InputNumber
                size="small"
                controls={false}
                min={0}
                style={{ width: 68 }}
                value={r.theory_full_marks}
                onKeyDown={handleEnterNav}
                onChange={(v) => updateRow(r.course_id, { theory_full_marks: Number(v ?? 0) })}
              />
              <span style={{ color: '#94A3B8' }}>/</span>
              <InputNumber
                size="small"
                controls={false}
                min={0}
                style={{ width: 68 }}
                value={r.theory_pass_marks}
                onKeyDown={handleEnterNav}
                onChange={(v) => updateRow(r.course_id, { theory_pass_marks: Number(v ?? 0) })}
              />
            </Space>
          ),
        },
        {
          title: 'PR (Enable & Full / Pass)',
          width: 218,
          render: (_: any, r: SubjectSetupRow) => (
            <Space size={6}>
              <Tooltip title={r.pr_enabled ? 'Disable Practical' : 'Enable Practical'}>
                <Switch
                  size="small"
                  checked={r.pr_enabled}
                  onChange={(checked) => {
                    const nextPrCr = checked
                      ? (r.practical_credit_hours > 0 ? r.practical_credit_hours : (r.credit_hours >= 2 ? 1 : Number((r.credit_hours / 2).toFixed(2))))
                      : 0;
                    const nextThCr = Math.max(0, Number((r.credit_hours - nextPrCr).toFixed(2)));
                    updateRow(r.course_id, {
                      pr_enabled: checked,
                      theory_credit_hours: nextThCr,
                      practical_credit_hours: nextPrCr,
                      ...(checked
                        ? {
                            practical_full_marks: r.practical_full_marks > 0 ? r.practical_full_marks : 25,
                            practical_pass_marks: r.practical_pass_marks > 0 ? r.practical_pass_marks : 10,
                          }
                        : { practical_full_marks: 0, practical_pass_marks: 0 }),
                    });
                  }}
                />
              </Tooltip>
              <InputNumber
                size="small"
                controls={false}
                min={0}
                disabled={!r.pr_enabled}
                style={{ width: 66 }}
                value={r.pr_enabled ? r.practical_full_marks : 0}
                onKeyDown={handleEnterNav}
                onChange={(v) => updateRow(r.course_id, { practical_full_marks: Number(v ?? 0) })}
              />
              <span style={{ color: '#94A3B8' }}>/</span>
              <InputNumber
                size="small"
                controls={false}
                min={0}
                disabled={!r.pr_enabled}
                style={{ width: 66 }}
                value={r.pr_enabled ? r.practical_pass_marks : 0}
                onKeyDown={handleEnterNav}
                onChange={(v) => updateRow(r.course_id, { practical_pass_marks: Number(v ?? 0) })}
              />
            </Space>
          ),
        },
        {
          title: 'Result',
          width: 68,
          render: (_: any, r: SubjectSetupRow) => (
            <Switch
              size="small"
              checked={r.include_in_result}
              onChange={(checked) => updateRow(r.course_id, { include_in_result: checked })}
            />
          ),
        },
        {
          title: '',
          width: 44,
          render: (_: any, r: SubjectSetupRow) => (
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => setRows((prev) => prev.filter((x) => x.course_id !== r.course_id))}
            />
          ),
        },
      ]}
    />
  );

  const renderGroupedByCompulsoryOptional = (list: SubjectSetupRow[]) => {
    const compulsory = list.filter((r) => !r.is_optional);
    const optional = list.filter((r) => r.is_optional);

    if (compulsory.length > 0 && optional.length > 0) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Tag color="blue" style={{ fontWeight: 600, margin: 0 }}>
                Compulsory Subjects ({compulsory.length})
              </Tag>
            </div>
            {renderSubjectsTable(compulsory)}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Tag color="orange" style={{ fontWeight: 600, margin: 0 }}>
                Optional / Elective Subjects ({optional.length})
              </Tag>
            </div>
            {renderSubjectsTable(optional)}
          </div>
        </div>
      );
    }

    return renderSubjectsTable(list);
  };

  return (
    <div ref={gridRef} className="exam-setup-grid" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Top Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <Space wrap size={8}>
          <Button icon={<CloudDownloadOutlined />} onClick={loadCurriculumSubjects}>
            Load Curriculum Subjects ({(setupData?.curriculum_courses || []).length})
          </Button>
          <Segmented
            value={viewMode}
            onChange={(v) => setViewMode(v as 'semester' | 'all')}
            options={[
              { label: 'Semester-wise', value: 'semester' },
              { label: 'All Subjects', value: 'all' },
            ]}
          />
          {semesterOptions.length > 1 && (
            <Select
              size="middle"
              style={{ width: 200 }}
              value={semesterFilter}
              onChange={setSemesterFilter}
              options={[
                { value: 'all', label: 'All Semesters / Phases' },
                ...semesterOptions.map((s) => ({ value: s.key, label: s.label })),
              ]}
            />
          )}
          <Select
            size="middle"
            style={{ width: 155 }}
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'all', label: 'All Types' },
              { value: 'compulsory', label: 'Compulsory Only' },
              { value: 'optional', label: 'Optional Only' },
            ]}
          />
        </Space>

        <Button
          type="primary"
          icon={<SaveOutlined />}
          disabled={rows.length === 0}
          loading={saveSubjectsMutation.isPending}
          onClick={() => saveSubjectsMutation.mutate()}
        >
          {saveButtonLabel}
        </Button>
      </div>

      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        Tip: Press <strong>Enter</strong> (or <strong>Shift+Enter</strong>) to jump to the next input box. Toggle{' '}
        <strong>PR</strong> to enable/disable Practical marks (auto-enabled if PR marks &gt; 0).
      </Typography.Text>

      {filteredRows.length === 0 ? (
        <Empty description="No subjects configured yet. Click 'Load Curriculum Subjects' above." />
      ) : viewMode === 'semester' && semesterOptions.length > 0 ? (
        <Collapse
          defaultActiveKey={semesterOptions.map((s) => s.key)}
          items={semesterOptions
            .filter((s) => semesterFilter === 'all' || s.key === String(semesterFilter))
            .map((sem) => {
              const semRows = filteredRows.filter(
                (r) => (r.semester_name ? String(r.semester_id ?? r.semester_name) : 'unassigned') === sem.key
              );
              const totalCredits = semRows.reduce((acc, r) => acc + Number(r.credit_hours || 0), 0);
              const optionalCount = semRows.filter((r) => r.is_optional).length;
              return {
                key: sem.key,
                label: (
                  <Space size={8} wrap>
                    <strong style={{ color: '#021D6E' }}>{sem.label}</strong>
                    <Tag color="geekblue">{semRows.length} Subjects</Tag>
                    <Tag>{formatCleanNumber(totalCredits)} Cr</Tag>
                    {optionalCount > 0 && <Tag color="orange">{optionalCount} Optional</Tag>}
                  </Space>
                ),
                children: renderGroupedByCompulsoryOptional(semRows),
              };
            })
            .filter((item) => {
              const semRows = filteredRows.filter(
                (r) => (r.semester_name ? String(r.semester_id ?? r.semester_name) : 'unassigned') === item.key
              );
              return semRows.length > 0;
            })}
        />
      ) : (
        renderGroupedByCompulsoryOptional(filteredRows)
      )}

      {/* Optional Subject Student Assignment Modal */}
      <Modal
        title={
          assignModalRow ? (
            <span>
              <TeamOutlined /> Assign Students — {assignModalRow.course_name} ({assignModalRow.course_code})
            </span>
          ) : (
            'Assign Students'
          )
        }
        open={Boolean(assignModalRow)}
        onCancel={() => setAssignModalRow(null)}
        onOk={() => {
          if (!assignModalRow) return;
          saveOptionalStudentsMutation.mutate({
            courseId: assignModalRow.course_id,
            studentIds: selectedStudentIds,
          });
        }}
        okText={`Save (${selectedStudentIds.length} Selected)`}
        confirmLoading={saveOptionalStudentsMutation.isPending}
        width={920}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Search name, ID, IEMIS, session, intake, semester, or batch..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              style={{ width: 340 }}
            />
            <Space>
              <Button
                size="small"
                onClick={() =>
                  setSelectedStudentIds(
                    Array.from(new Set([...selectedStudentIds, ...filteredModalStudents.map((s) => s.student_profile_id)]))
                  )
                }
              >
                Select All ({filteredModalStudents.length})
              </Button>
              <Button size="small" onClick={() => setSelectedStudentIds([])}>
                Clear
              </Button>
            </Space>
          </div>

          {enrolledStudents.length === 0 ? (
            <Empty description="No active enrolled students found for this program / offering batches." />
          ) : (
            <Table
              rowKey="student_profile_id"
              size="small"
              dataSource={filteredModalStudents}
              pagination={{ pageSize: 8 }}
              scroll={{ x: 760 }}
              columns={[
                {
                  title: '',
                  width: 44,
                  render: (_: any, s: EnrolledStudent) => (
                    <Checkbox
                      checked={selectedStudentIds.includes(s.student_profile_id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedStudentIds((prev) =>
                            prev.includes(s.student_profile_id) ? prev : [...prev, s.student_profile_id]
                          );
                        } else {
                          setSelectedStudentIds((prev) => prev.filter((id) => id !== s.student_profile_id));
                        }
                      }}
                    />
                  ),
                },
                {
                  title: 'Student / ID',
                  render: (_: any, s: EnrolledStudent) => (
                    <div>
                      <strong>{s.full_name_en}</strong>
                      <div style={{ fontSize: 12, color: '#64748B', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <code>{s.student_number}</code>
                        {s.iemis_id ? <span>• IEMIS: {s.iemis_id}</span> : null}
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Contact',
                  dataIndex: 'primary_phone',
                  width: 115,
                  render: (v: string | null) => v || '—',
                },
                {
                  title: 'Session Year',
                  dataIndex: 'session_name',
                  width: 105,
                  render: (v: string | null) => (v ? <Tag color="blue" style={{ margin: 0 }}>{v}</Tag> : '—'),
                },
                {
                  title: 'Intake',
                  dataIndex: 'intake_name',
                  width: 130,
                  render: (v: string | null) => v || '—',
                },
                {
                  title: 'Semester',
                  dataIndex: 'semester_name',
                  width: 155,
                  render: (v: string | null) => v || '—',
                },
                {
                  title: 'Batch',
                  dataIndex: 'batch_name',
                  width: 115,
                  render: (v: string | null) => v || '—',
                },
              ]}
            />
          )}
        </div>
      </Modal>
    </div>
  );
};
