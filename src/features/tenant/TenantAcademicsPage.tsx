import React, { useEffect, useState } from 'react';
import {
  BankOutlined,
  BookOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  RightOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Collapse,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, DualDatePicker, StatusBadge, notify } from '../../widgets';
import { AcademicsSectionsRoutinesTab } from './AcademicsSectionsRoutinesTab';
import { EnrolledStudentsTable } from './EnrolledStudentsTable';

interface Props {
  defaultTab?: 'sessions' | 'semesters' | 'courses' | 'intakes' | 'batches' | 'sections';
  dedicated?: boolean;
}

const ACADEMIC_HEADERS: Record<string, { title: string; subtitle: string }> = {
  sessions: { title: 'Academic Years (Sessions)', subtitle: 'Configure BS/AD academic years used across Programs, Intakes, and Batches.' },
  semesters: { title: 'Semesters & Phases', subtitle: 'Configure program-wise semesters, terms, or training phases.' },
  courses: { title: 'Curriculum & Subjects', subtitle: 'Manage program subjects, credit hours, and theory/practical structure.' },
  intakes: { title: 'Intakes (Admission Cycles)', subtitle: 'Create admission intakes linked to a Program and Academic Year.' },
  batches: { title: 'Batches', subtitle: 'Manage program batches with academic year, intake cycle, and seat capacity.' },
  sections: { title: 'Shifts & Student Groups', subtitle: 'Manage parallel class shifts (Morning/Day/Evening), student groups, and weekly routines.' },
};

export const TenantAcademicsPage: React.FC<Props> = ({ defaultTab = 'sessions', dedicated = true }) => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'sessions' | 'semesters' | 'courses' | 'intakes' | 'batches' | 'sections'>(defaultTab);
  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);
  const [programFilter, setProgramFilter] = useState<number | undefined>();
  const [semesterFilter, setSemesterFilter] = useState<number | undefined>();
  const [cycleFilter, setCycleFilter] = useState<string | undefined>();
  const [courseSessionFilter, setCourseSessionFilter] = useState<string | number>('all');

  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<any | null>(null);
  const [semModalOpen, setSemModalOpen] = useState(false);
  const [editingSemester, setEditingSemester] = useState<any | null>(null);
  const [editSemForm] = Form.useForm();
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<any | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<any | null>(null);
  const [intakeModalOpen, setIntakeModalOpen] = useState(false);
  const [editingIntake, setEditingIntake] = useState<any | null>(null);
  const [summaryBatch, setSummaryBatch] = useState<any | null>(null);
  const [subjectsDrawerSemester, setSubjectsDrawerSemester] = useState<any | null>(null);
  const [viewingSemester, setViewingSemester] = useState<any | null>(null);
  const [viewingIntake, setViewingIntake] = useState<any | null>(null);
  const [generateModalOpen, setGenerateModalOpen] = useState(false);

  const [sessionForm] = Form.useForm();
  const [intakeForm] = Form.useForm();
  const [semForm] = Form.useForm();
  const [courseForm] = Form.useForm();
  const [batchForm] = Form.useForm();
  const [generateForm] = Form.useForm();

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sessions')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });

  const coursesQuery = useQuery({
    queryKey: ['tenant-courses', programFilter],
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/academics/courses', { params: { program_id: programFilter } })).data.data,
  });

  const semestersQuery = useQuery({
    queryKey: ['tenant-semesters', programFilter],
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/academics/semesters', { params: { program_id: programFilter } })).data.data,
  });

  const instructorsQuery = useQuery({
    queryKey: ['tenant-persons-instructors'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/persons', { params: { category: 'instructor' } })).data.data,
  });

  const intakesQuery = useQuery({
    queryKey: ['tenant-intakes'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/intakes')).data.data,
  });

  const saveSessionMutation = useMutation({
    mutationFn: async (vals: any) => {
      const payload = {
        ...vals,
        start_date_ad: vals.start_dual?.ad || null,
        start_date_bs: vals.start_dual?.bs || null,
        end_date_ad: vals.end_dual?.ad || null,
        end_date_bs: vals.end_dual?.bs || null,
      };
      delete payload.start_dual;
      delete payload.end_dual;
      if (editingSession) {
        return (await tenantClient.put(`/tenant/academics/sessions/${editingSession.id}`, payload)).data;
      }
      return (await tenantClient.post('/tenant/academics/sessions', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setSessionModalOpen(false);
      setEditingSession(null);
      sessionForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-academic-sessions'] });
    },
    onError: (err: any) => notify.error('Session Error', err?.response?.data?.message || 'Unable to save session'),
  });

  const saveCourseMutation = useMutation({
    mutationFn: async (vals: any) => {
      const prog = programs.find((p: any) => p.id === vals.program_id);
      const slug = String(vals.name || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 14);
      const payload = {
        ...vals,
        code: vals.code?.trim() ? vals.code.trim() : `${prog?.code || 'SUB'}-${slug || Date.now().toString().slice(-4)}`,
      };
      if (editingCourse) {
        return (await tenantClient.put(`/tenant/academics/courses/${editingCourse.id}`, payload)).data;
      }
      return (await tenantClient.post('/tenant/academics/courses', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setCourseModalOpen(false);
      setEditingCourse(null);
      courseForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-courses'] });
    },
    onError: (err: any) => notify.error('Course Error', err?.response?.data?.message || 'Unable to save course'),
  });

  const deleteCourseMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/academics/courses/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-courses'] });
    },
    onError: (err: any) => notify.error('Delete Error', err?.response?.data?.message || 'Unable to delete course'),
  });

  const saveBatchMutation = useMutation({
    mutationFn: async (vals: any) => {
      const prog = programs.find((p: any) => p.id === vals.program_id);
      const slug = String(vals.name || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 20);
      const autoCode = `${prog?.code || 'BATCH'}-${slug || Date.now().toString().slice(-4)}`;
      const payload = {
        ...vals,
        batch_code: vals.batch_code?.trim() ? vals.batch_code.trim() : autoCode,
        start_date_ad: vals.start_dual?.ad || null,
        start_date_bs: vals.start_dual?.bs || null,
        end_date_ad: vals.end_dual?.ad || null,
        end_date_bs: vals.end_dual?.bs || null,
      };
      delete payload.start_dual;
      delete payload.end_dual;
      if (editingBatch) {
        return (await tenantClient.put(`/tenant/programs/batches/${editingBatch.id}`, payload)).data;
      }
      return (await tenantClient.post('/tenant/programs/batches', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setBatchModalOpen(false);
      setEditingBatch(null);
      batchForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-class-sections'] });
    },
    onError: (err: any) => notify.error('Batch Error', err?.response?.data?.message || 'Unable to save batch'),
  });

  const deleteBatchMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/programs/batches/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-class-sections'] });
    },
    onError: (err: any) => notify.error('Delete Error', err?.response?.data?.message || 'Unable to delete batch'),
  });

  const generateBatchesMutation = useMutation({
    mutationFn: async (vals: any) => (await tenantClient.post('/tenant/programs/batches/generate', vals)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setGenerateModalOpen(false);
      generateForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
    },
    onError: (err: any) => notify.error('Generate Error', err?.response?.data?.message || 'Unable to generate batches'),
  });

  const generateSemestersMutation = useMutation({
    mutationFn: async (vals: any) => (await tenantClient.post('/tenant/academics/semesters/generate', vals)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setSemModalOpen(false);
      semForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-semesters'] });
    },
    onError: (err: any) => notify.error('Semester Error', err?.response?.data?.message || 'Unable to generate semesters'),
  });

  const updateSemesterMutation = useMutation({
    mutationFn: async ({ id, vals }: { id: number; vals: any }) =>
      (await tenantClient.put(`/tenant/academics/semesters/${id}`, vals)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setEditingSemester(null);
      editSemForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-semesters'] });
    },
    onError: (err: any) => notify.error('Update Error', err?.response?.data?.message || 'Unable to update semester'),
  });

  const deleteSemesterMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/academics/semesters/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-semesters'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-courses'] });
    },
    onError: (err: any) => notify.error('Delete Error', err?.response?.data?.message || 'Unable to delete semester'),
  });

  const deleteProgramMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/programs/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-semesters'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-courses'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-intakes'] });
    },
    onError: (err: any) => notify.error('Delete Error', err?.response?.data?.message || 'Unable to delete program'),
  });

  const saveIntakeMutation = useMutation({
    mutationFn: async (vals: any) => {
      const payload = {
        ...vals,
        admission_start_ad: vals.adm_start_dual?.ad || null,
        admission_start_bs: vals.adm_start_dual?.bs || null,
        admission_end_ad: vals.adm_end_dual?.ad || null,
        admission_end_bs: vals.adm_end_dual?.bs || null,
        class_start_ad: vals.class_start_dual?.ad || null,
        class_start_bs: vals.class_start_dual?.bs || null,
      };
      delete payload.adm_start_dual;
      delete payload.adm_end_dual;
      delete payload.class_start_dual;
      if (editingIntake) {
        return (await tenantClient.put(`/tenant/academics/intakes/${editingIntake.id}`, payload)).data;
      }
      return (await tenantClient.post('/tenant/academics/intakes', payload)).data;
    },
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      if (res?.data) {
        queryClient.setQueryData(['tenant-intakes'], (old: any[] | undefined) => {
          const list = Array.isArray(old) ? old : [];
          const exists = list.some((item) => Number(item.id) === Number(res.data.id));
          return exists
            ? list.map((item) => (Number(item.id) === Number(res.data.id) ? res.data : item))
            : [res.data, ...list];
        });
      }
      setIntakeModalOpen(false);
      setEditingIntake(null);
      intakeForm.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['tenant-intakes'] });
      await intakesQuery.refetch();
    },
    onError: (err: any) => notify.error('Intake Error', err?.response?.data?.message || 'Unable to save intake'),
  });

  const deleteIntakeMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/academics/intakes/${id}`)).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await queryClient.invalidateQueries({ queryKey: ['tenant-intakes'] });
      await queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
      await intakesQuery.refetch();
    },
    onError: (err: any) => notify.error('Delete Error', err?.response?.data?.message || 'Unable to delete intake'),
  });

  const sessions = sessionsQuery.data || [];
  const programs = programsQuery.data || [];
  const semesters = semestersQuery.data || [];
  const courses = coursesQuery.data || [];
  const intakes = intakesQuery.data || [];
  const instructors = instructorsQuery.data || [];
  const allBatches = programs
    .flatMap((p: any) => (p.batches || []).map((b: any) => ({ ...b, program_name: p.name, program_code: p.code })))
    .filter((b: any) => !cycleFilter || (b.intake_cycle || 'yearly') === cycleFilter);
  const filteredCourses = courses.filter((c: any) => {
    if (programFilter && c.program_id !== programFilter) return false;
    if (semesterFilter && c.semester_id !== semesterFilter) return false;
    if (courseSessionFilter === 'default') return !c.academic_session_id;
    if (typeof courseSessionFilter === 'number') {
      return !c.academic_session_id || Number(c.academic_session_id) === courseSessionFilter;
    }
    return true;
  });
  const watchedCourseProgramId = Form.useWatch('program_id', courseForm);
  const watchedCourseType = Form.useWatch('course_type', courseForm) || 'both';
  const watchedThFull = Number(Form.useWatch('theory_full_marks', courseForm) ?? 75);
  const watchedThPass = Number(Form.useWatch('theory_pass_marks', courseForm) ?? 30);
  const watchedPrFull = Number(Form.useWatch('practical_full_marks', courseForm) ?? 25);
  const watchedPrPass = Number(Form.useWatch('practical_pass_marks', courseForm) ?? 10);
  const modalSemesters = semesters.filter((s: any) => !watchedCourseProgramId || s.program_id === watchedCourseProgramId);
  const watchedBatchProgramId = Form.useWatch('program_id', batchForm);
  const watchedBatchProgram = programs.find((p: any) => p.id === watchedBatchProgramId);

  const renderCourseTypeTag = (type: string) => {
    const map: Record<string, { short: string; full: string; color: string }> = {
      theory: { short: 'TH', full: 'Theory', color: 'blue' },
      practical: { short: 'PR', full: 'Practical', color: 'cyan' },
      both: { short: 'TH+PR', full: 'Theory + Practical', color: 'geekblue' },
      project: { short: 'PRJ', full: 'Project', color: 'green' },
    };
    const meta = map[type] || { short: type.toUpperCase(), full: type, color: 'default' };
    return (
      <Tooltip title={meta.full}>
        <Tag color={meta.color} style={{ fontSize: 11, lineHeight: '18px', marginInlineEnd: 0 }}>
          {meta.short}
        </Tag>
      </Tooltip>
    );
  };
  const isBatchProgramSemester =
    watchedBatchProgram?.structure_type === 'semester' ||
    watchedBatchProgram?.structure_type === 'phase' ||
    watchedBatchProgram?.duration_unit === 'semesters';

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {ACADEMIC_HEADERS[activeTab]?.title || 'Academic Management'}
          </Typography.Title>
          <Typography.Text type="secondary">
            {ACADEMIC_HEADERS[activeTab]?.subtitle || 'Manage BS/AD academic sessions, program courses/subjects, and cohort batches.'}
          </Typography.Text>
        </div>

        <Space wrap>
          {activeTab === 'sessions' && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingSession(null);
                sessionForm.resetFields();
                sessionForm.setFieldsValue({ status: 'active', is_current: false });
                setSessionModalOpen(true);
              }}
            >
              Add Academic Session
            </Button>
          )}
          {activeTab === 'semesters' && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                semForm.resetFields();
                semForm.setFieldsValue({ program_id: programs[0]?.id, count: 6, label_prefix: 'Semester', duration_months: 6 });
                setSemModalOpen(true);
              }}
            >
              Generate Semesters / Terms
            </Button>
          )}
          {activeTab === 'courses' && (
            <>
              <Select
                allowClear
                placeholder="Filter by Program / Course"
                style={{ width: 220 }}
                value={programFilter}
                onChange={(v) => {
                  setProgramFilter(v);
                  setSemesterFilter(undefined);
                }}
                options={programs.map((p: any) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
              />
              <Select
                allowClear
                placeholder="Filter by Semester / Phase"
                style={{ width: 200 }}
                value={semesterFilter}
                onChange={setSemesterFilter}
                options={semesters
                  .filter((s: any) => !programFilter || s.program_id === programFilter)
                  .map((s: any) => ({ value: s.id, label: `${s.program_code} — ${s.name}` }))}
              />
              <Select
                style={{ width: 220 }}
                value={courseSessionFilter}
                onChange={setCourseSessionFilter}
                options={[
                  { value: 'all', label: 'All Sessions (Default + Overrides)' },
                  { value: 'default', label: 'Default Curriculum Only' },
                  ...sessions.map((s: any) => ({
                    value: s.id,
                    label: `${s.name}${s.is_current ? ' (Current)' : ''} + Default`,
                  })),
                ]}
              />
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setEditingCourse(null);
                  courseForm.resetFields();
                  courseForm.setFieldsValue({
                    program_id: programFilter || undefined,
                    semester_id: semesterFilter || undefined,
                    academic_session_id: typeof courseSessionFilter === 'number' ? courseSessionFilter : undefined,
                    course_type: 'both',
                    is_optional: false,
                    is_active: true,
                  });
                  setCourseModalOpen(true);
                }}
              >
                Add Subject / Module
              </Button>
            </>
          )}
          {activeTab === 'intakes' && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingIntake(null);
                intakeForm.resetFields();
                intakeForm.setFieldsValue({
                  program_id: programs[0]?.id,
                  academic_session_id: sessions.find((s: any) => s.is_current)?.id || sessions[0]?.id,
                  status: 'open',
                });
                setIntakeModalOpen(true);
              }}
            >
              Add Intake
            </Button>
          )}
          {activeTab === 'batches' && (
            <>
              <Select
                allowClear
                placeholder="Filter by Cycle"
                style={{ width: 170 }}
                value={cycleFilter}
                onChange={setCycleFilter}
                options={[
                  { value: 'monthly', label: 'Monthly' },
                  { value: 'quarterly', label: 'Quarterly' },
                  { value: 'half_yearly', label: 'Half-Yearly' },
                  { value: 'yearly', label: 'Yearly' },
                  { value: 'custom', label: 'Custom' },
                ]}
              />
              <Button
                icon={<CalendarOutlined />}
                onClick={() => {
                  generateForm.resetFields();
                  generateForm.setFieldsValue({
                    program_id: programs[0]?.id,
                    academic_session_id: sessions.find((s: any) => s.is_current)?.id,
                    intake_cycle: 'quarterly',
                    year_label: '2082',
                    shift: 'morning',
                  });
                  setGenerateModalOpen(true);
                }}
              >
                Auto-Generate Cycle Batches
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setEditingBatch(null);
                  batchForm.resetFields();
                  batchForm.setFieldsValue({
                    program_id: programs[0]?.id,
                    academic_session_id: sessions.find((s: any) => s.is_current)?.id,
                    intake_cycle: 'yearly',
                    shift: 'morning',
                    status: 'open_for_admission',
                  });
                  setBatchModalOpen(true);
                }}
              >
                Add Batch / Intake
              </Button>
            </>
          )}
        </Space>
      </div>

      <Tabs
        activeKey={activeTab}
        renderTabBar={dedicated ? () => <></> : undefined}
        onChange={(k) => setActiveTab(k as 'sessions' | 'semesters' | 'courses' | 'intakes' | 'batches' | 'sections')}
        items={[
          {
            key: 'sessions',
            label: (
              <span>
                <CalendarOutlined /> Academic Sessions ({sessions.length})
              </span>
            ),
            children: (
              <AnimatedCard>
                <Table
                  rowKey="id"
                  loading={sessionsQuery.isLoading}
                  dataSource={sessions}
                  columns={[
                    {
                      title: 'Session',
                      render: (_: any, s: any) => (
                        <div>
                          <strong>{s.name}</strong>{' '}
                          {Boolean(s.is_current) && (
                            <Tag color="green" icon={<CheckCircleOutlined />}>
                              Current
                            </Tag>
                          )}
                          <div style={{ fontSize: 12, color: '#64748B' }}>
                            <code>{s.code}</code> {s.name_np ? `• ${s.name_np}` : ''}
                          </div>
                        </div>
                      ),
                    },
                    {
                      title: 'Start (BS / AD)',
                      render: (_: any, s: any) => `${s.start_date_bs || '—'} BS / ${s.start_date_ad || '—'}`,
                    },
                    {
                      title: 'End (BS / AD)',
                      render: (_: any, s: any) => `${s.end_date_bs || '—'} BS / ${s.end_date_ad || '—'}`,
                    },
                    { title: 'Status', dataIndex: 'status', render: (st: string) => <StatusBadge status={st} /> },
                    {
                      title: 'Action',
                      render: (_: any, s: any) => (
                        <Button
                          size="small"
                          icon={<EditOutlined />}
                          onClick={() => {
                            setEditingSession(s);
                            sessionForm.setFieldsValue({
                              ...s,
                              start_dual: { ad: s.start_date_ad, bs: s.start_date_bs },
                              end_dual: { ad: s.end_date_ad, bs: s.end_date_bs },
                            });
                            setSessionModalOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                      ),
                    },
                  ]}
                />
              </AnimatedCard>
            ),
          },
          {
            key: 'semesters',
            label: `Semesters / Phases (${semesters.length})`,
            children: (
              <AnimatedCard>
                {programs.length === 0 && semesters.length === 0 ? (
                  <Empty description="No programs or semesters configured yet." />
                ) : (
                  <Collapse
                    accordion={false}
                    defaultActiveKey={programs.slice(0, 1).map((p: any) => String(p.id))}
                    items={(programs.length > 0
                      ? programs.map((p: any) => ({
                          program_id: p.id,
                          program_name: p.name,
                          program_code: p.code,
                          rows: semesters.filter((s: any) => s.program_id === p.id),
                        }))
                      : Array.from(
                          semesters.reduce((acc: Map<number, any>, s: any) => {
                            if (!acc.has(s.program_id)) {
                              acc.set(s.program_id, {
                                program_id: s.program_id,
                                program_name: s.program_name,
                                program_code: s.program_code,
                                rows: [],
                              });
                            }
                            acc.get(s.program_id).rows.push(s);
                            return acc;
                          }, new Map()).values()
                        )
                    ).map((group: any) => ({
                      key: String(group.program_id),
                      label: (
                        <strong style={{ color: '#021D6E', fontSize: 14.5 }}>{group.program_name}</strong>
                      ),
                      extra: (
                        <Space size={8} onClick={(e) => e.stopPropagation()}>
                          <Tag style={{ borderRadius: 6, margin: 0 }}>
                            {group.rows.length} {group.rows.length === 1 ? 'Term' : 'Terms'}
                          </Tag>
                          <Button
                            size="small"
                            type="primary"
                            ghost
                            icon={<PlusOutlined />}
                            onClick={() => {
                              semForm.resetFields();
                              semForm.setFieldsValue({
                                program_id: group.program_id,
                                count: 6,
                                label_prefix: 'Semester',
                                duration_months: 6,
                              });
                              setSemModalOpen(true);
                            }}
                          >
                            Generate
                          </Button>
                          <Popconfirm
                            title="Delete this program &amp; all its semesters?"
                            okText="Delete"
                            okButtonProps={{ danger: true }}
                            onConfirm={() => deleteProgramMutation.mutate(group.program_id)}
                          >
                            <Button
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              loading={deleteProgramMutation.isPending}
                            />
                          </Popconfirm>
                        </Space>
                      ),
                      children: (
                        <Table
                          rowKey="id"
                          size="small"
                          loading={semestersQuery.isLoading}
                          dataSource={group.rows}
                          pagination={false}
                          locale={{ emptyText: 'No semesters/phases yet. Click Generate above to add.' }}
                          columns={[
                            { title: 'Semester / Phase', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
                            {
                              title: 'Subjects',
                              width: 120,
                              render: (_: any, s: any) => {
                                const count = courses.filter((c: any) => c.semester_id === s.id).length;
                                return <Tag color={count > 0 ? 'blue' : 'default'}>{count} subjects</Tag>;
                              },
                            },
                            {
                              title: 'Enrolled',
                              width: 120,
                              render: (_: any, s: any) => (
                                <Tag color={(s.enrolled_count || 0) > 0 ? 'green' : 'default'}>
                                  {s.enrolled_count || 0} students
                                </Tag>
                              ),
                            },
                            { title: 'Duration', dataIndex: 'duration_months', width: 120, render: (m: number) => (m ? `${m} months` : '—') },
                            { title: 'Status', dataIndex: 'is_active', width: 110, render: (a: boolean) => <StatusBadge status={a ? 'active' : 'disabled'} /> },
                            {
                              title: 'Actions',
                              width: 245,
                              render: (_: any, s: any) => (
                                <Space>
                                  <Button
                                    size="small"
                                    icon={<EyeOutlined />}
                                    title="View Enrolled Breakdown"
                                    onClick={() => setViewingSemester(s)}
                                  />
                                  <Button
                                    size="small"
                                    icon={<BookOutlined />}
                                    onClick={() => setSubjectsDrawerSemester(s)}
                                  >
                                    Subjects
                                  </Button>
                                  <Button
                                    size="small"
                                    icon={<EditOutlined />}
                                    onClick={() => {
                                      setEditingSemester(s);
                                      editSemForm.setFieldsValue({
                                        code: s.code,
                                        name: s.name,
                                        duration_months: s.duration_months,
                                        is_active: Boolean(s.is_active),
                                      });
                                    }}
                                  />
                                  <Popconfirm
                                    title="Delete this semester/phase &amp; its subjects?"
                                    okText="Delete"
                                    okButtonProps={{ danger: true }}
                                    onConfirm={() => deleteSemesterMutation.mutate(s.id)}
                                  >
                                    <Button
                                      size="small"
                                      danger
                                      icon={<DeleteOutlined />}
                                      loading={deleteSemesterMutation.isPending}
                                    />
                                  </Popconfirm>
                                </Space>
                              ),
                            },
                          ]}
                        />
                      ),
                    }))}
                  />
                )}
              </AnimatedCard>
            ),
          },
          {
            key: 'courses',
            label: `Subjects / Modules (${filteredCourses.length})`,
            children: (
              <AnimatedCard>
                {programs.length === 0 && filteredCourses.length === 0 ? (
                  <Empty description="No subjects or modules configured yet." />
                ) : (
                  <Collapse
                    accordion={false}
                    defaultActiveKey={programs.slice(0, 1).map((p: any) => String(p.id))}
                    items={programs
                      .filter((p: any) => !programFilter || p.id === programFilter)
                      .map((p: any) => {
                      const progCourses = filteredCourses.filter((c: any) => c.program_id === p.id);
                      const progSemesters = semesters.filter(
                        (s: any) => s.program_id === p.id && (!semesterFilter || s.id === semesterFilter)
                      );
                      const unassignedCourses = progCourses.filter((c: any) => !c.semester_id);

                      const renderCoursesTable = (rows: any[], showSemesterCol = false) => (
                        <Table
                          rowKey="id"
                          size="small"
                          loading={coursesQuery.isLoading}
                          dataSource={rows}
                          pagination={false}
                          locale={{ emptyText: 'No subjects yet. Click Add Subject above to create one.' }}
                          columns={[
                            {
                              title: 'Subject / Module',
                              render: (_: any, c: any) => (
                                <div>
                                  <Space size={6} wrap>
                                    <strong style={{ color: '#021D6E' }}>{c.name}</strong>
                                    {Boolean(c.is_optional) && <Tag color="orange">Optional</Tag>}
                                    {c.academic_session_name && <Tag color="purple">{c.academic_session_name}</Tag>}
                                  </Space>
                                  <div style={{ fontSize: 12, color: '#64748B', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                    <code>{c.code}</code>
                                    {renderCourseTypeTag(c.course_type)}
                                    {c.name_np ? <span>• {c.name_np}</span> : null}
                                  </div>
                                </div>
                              ),
                            },
                            ...(showSemesterCol
                              ? [
                                  {
                                    title: 'Semester / Phase',
                                    render: (_: any, c: any) => (
                                      <span style={{ color: '#032DA1', fontWeight: 500 }}>
                                        {c.semester_name || c.unit_label || 'All Phases'}
                                      </span>
                                    ),
                                  },
                                ]
                              : []),
                            {
                              title: 'Credits',
                              dataIndex: 'credit_hours',
                              width: 80,
                              render: (v: number | string | null) => (v != null ? Number(v) : '—'),
                            },
                            {
                              title: 'Marks (Full / Pass)',
                              width: 140,
                              render: (_: any, c: any) => `${c.full_marks ?? 100} / ${c.pass_marks ?? 40}`,
                            },
                            {
                              title: 'Instructor',
                              dataIndex: 'instructor_name',
                              render: (n: string) => n || 'Unassigned',
                            },
                            {
                              title: 'Action',
                              width: 110,
                              render: (_: any, c: any) => (
                                <Space size={6}>
                                  <Button
                                    size="small"
                                    icon={<EditOutlined />}
                                    onClick={() => {
                                      setEditingCourse(c);
                                      courseForm.setFieldsValue(c);
                                      setCourseModalOpen(true);
                                    }}
                                  />
                                  <Popconfirm
                                    title="Delete this subject?"
                                    okText="Delete"
                                    okButtonProps={{ danger: true }}
                                    onConfirm={() => deleteCourseMutation.mutate(c.id)}
                                  >
                                    <Button
                                      size="small"
                                      danger
                                      icon={<DeleteOutlined />}
                                      loading={deleteCourseMutation.isPending}
                                    />
                                  </Popconfirm>
                                </Space>
                              ),
                            },
                          ]}
                        />
                      );

                      const semesterItems = [
                        ...progSemesters.map((sem: any) => {
                          const semCourses = progCourses.filter((c: any) => c.semester_id === sem.id);
                          return {
                            key: String(sem.id),
                            label: (
                              <span style={{ fontWeight: 600, color: '#0F172A' }}>
                                {sem.name}
                              </span>
                            ),
                            extra: (
                              <Space size={8} onClick={(e) => e.stopPropagation()}>
                                <Tag style={{ borderRadius: 6, margin: 0 }}>
                                  {semCourses.length} {semCourses.length === 1 ? 'Subject' : 'Subjects'}
                                </Tag>
                                <Button
                                  size="small"
                                  icon={<PlusOutlined />}
                                  onClick={() => {
                                    setEditingCourse(null);
                                    courseForm.resetFields();
                                    courseForm.setFieldsValue({
                                      program_id: p.id,
                                      semester_id: sem.id,
                                      academic_session_id: typeof courseSessionFilter === 'number' ? courseSessionFilter : undefined,
                                      course_type: 'both',
                                      is_optional: false,
                                      is_active: true,
                                    });
                                    setCourseModalOpen(true);
                                  }}
                                >
                                  Add Subject
                                </Button>
                              </Space>
                            ),
                            children: renderCoursesTable(semCourses),
                          };
                        }),
                        ...(unassignedCourses.length > 0
                          ? [
                              {
                                key: 'unassigned',
                                label: <span style={{ fontWeight: 600, color: '#475569' }}>General / Unassigned Semester</span>,
                                extra: (
                                  <Tag style={{ borderRadius: 6, margin: 0 }}>
                                    {unassignedCourses.length} {unassignedCourses.length === 1 ? 'Subject' : 'Subjects'}
                                  </Tag>
                                ),
                                children: renderCoursesTable(unassignedCourses),
                              },
                            ]
                          : []),
                      ];

                      return {
                        key: String(p.id),
                        label: <strong style={{ color: '#021D6E', fontSize: 14.5 }}>{p.name}</strong>,
                        extra: (
                          <Space size={8} onClick={(e) => e.stopPropagation()}>
                            <Tag style={{ borderRadius: 6, margin: 0 }}>
                              {progCourses.length} {progCourses.length === 1 ? 'Subject' : 'Subjects'}
                            </Tag>
                            <Button
                              size="small"
                              type="primary"
                              ghost
                              icon={<PlusOutlined />}
                              onClick={() => {
                                setEditingCourse(null);
                                courseForm.resetFields();
                                courseForm.setFieldsValue({
                                  program_id: p.id,
                                  semester_id: semesterFilter || undefined,
                                  course_type: 'both',
                                  is_optional: false,
                                  is_active: true,
                                });
                                setCourseModalOpen(true);
                              }}
                            >
                              Add Subject
                            </Button>
                          </Space>
                        ),
                        children:
                          progSemesters.length > 0 ? (
                            <Collapse
                              size="small"
                              accordion={false}
                              defaultActiveKey={progSemesters.slice(0, 1).map((s: any) => String(s.id))}
                              items={semesterItems}
                            />
                          ) : (
                            renderCoursesTable(progCourses, true)
                          ),
                      };
                    })}
                  />
                )}
              </AnimatedCard>
            ),
          },
          {
            key: 'intakes',
            label: `Intakes (${intakes.length})`,
            children: (
              <AnimatedCard>
                {programs.length === 0 && intakes.length === 0 ? (
                  <Empty description="No programs or intakes configured yet." />
                ) : (
                  <Collapse
                    accordion={false}
                    defaultActiveKey={programs.slice(0, 1).map((p: any) => String(p.id))}
                    items={programs
                      .filter((p: any) => !programFilter || p.id === programFilter)
                      .map((p: any) => {
                      const progIntakes = intakes.filter((i: any) => Number(i.program_id) === Number(p.id));
                      return {
                        key: String(p.id),
                        label: <strong style={{ color: '#021D6E', fontSize: 14.5 }}>{p.name}</strong>,
                        extra: (
                          <Space size={8} onClick={(e) => e.stopPropagation()}>
                            <Tag style={{ borderRadius: 6, margin: 0 }}>
                              {progIntakes.length} {progIntakes.length === 1 ? 'Intake' : 'Intakes'}
                            </Tag>
                            <Button
                              size="small"
                              type="primary"
                              ghost
                              icon={<PlusOutlined />}
                              onClick={() => {
                                setEditingIntake(null);
                                intakeForm.resetFields();
                                intakeForm.setFieldsValue({
                                  program_id: p.id,
                                  academic_session_id: sessions.find((s: any) => s.is_current)?.id || sessions[0]?.id,
                                  status: 'open',
                                });
                                setIntakeModalOpen(true);
                              }}
                            >
                              Add Intake
                            </Button>
                          </Space>
                        ),
                        children: (
                          <Table
                            rowKey="id"
                            size="small"
                            loading={intakesQuery.isLoading}
                            dataSource={progIntakes}
                            pagination={false}
                            locale={{ emptyText: 'No intakes yet. Click Add Intake above to create one.' }}
                            columns={[
                              { title: 'Intake Name', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
                              { title: 'Academic Year', dataIndex: 'session_name', render: (s: string) => s || '—' },
                              {
                                title: 'Admission Period (BS)',
                                render: (_: any, i: any) =>
                                  i.admission_start_bs || i.admission_end_bs
                                    ? `${i.admission_start_bs || '—'} → ${i.admission_end_bs || '—'}`
                                    : '—',
                              },
                              { title: 'Class Start (BS)', dataIndex: 'class_start_bs', render: (d: string) => d || '—' },
                              {
                                title: 'Enrolled',
                                width: 120,
                                render: (_: any, i: any) => (
                                  <Tag color={(i.enrolled_count || 0) > 0 ? 'green' : 'default'}>
                                    {i.enrolled_count || 0} students
                                  </Tag>
                                ),
                              },
                              { title: 'Status', dataIndex: 'status', width: 110, render: (st: string) => <StatusBadge status={st} /> },
                              {
                                title: 'Action',
                                width: 145,
                                render: (_: any, i: any) => (
                                  <Space size={6}>
                                    <Button
                                      size="small"
                                      icon={<EyeOutlined />}
                                      title="View Enrolled Students"
                                      onClick={() => setViewingIntake(i)}
                                    />
                                    <Button
                                      size="small"
                                      icon={<EditOutlined />}
                                      onClick={() => {
                                        setEditingIntake(i);
                                        intakeForm.setFieldsValue({
                                          ...i,
                                          adm_start_dual: { ad: i.admission_start_ad, bs: i.admission_start_bs },
                                          adm_end_dual: { ad: i.admission_end_ad, bs: i.admission_end_bs },
                                          class_start_dual: { ad: i.class_start_ad, bs: i.class_start_bs },
                                        });
                                        setIntakeModalOpen(true);
                                      }}
                                    />
                                    <Popconfirm
                                      title="Delete this intake?"
                                      okText="Delete"
                                      okButtonProps={{ danger: true }}
                                      onConfirm={() => deleteIntakeMutation.mutate(i.id)}
                                    >
                                      <Button size="small" danger icon={<DeleteOutlined />} loading={deleteIntakeMutation.isPending} />
                                    </Popconfirm>
                                  </Space>
                                ),
                              },
                            ]}
                          />
                        ),
                      };
                    })}
                  />
                )}
              </AnimatedCard>
            ),
          },
          {
            key: 'batches',
            label: `Batches & Intakes (${allBatches.length})`,
            children: (
              <AnimatedCard>
                {programs.length === 0 && allBatches.length === 0 ? (
                  <Empty description="No programs or batches configured yet." />
                ) : (
                  <Collapse
                    accordion={false}
                    defaultActiveKey={programs.slice(0, 1).map((p: any) => String(p.id))}
                    items={programs
                      .filter((p: any) => !programFilter || p.id === programFilter)
                      .map((p: any) => {
                      const progBatches = allBatches.filter((b: any) => b.program_id === p.id);
                      const progStudents = p.students || [];

                      const batchesTable = (rows: any[]) => (
                        <Table
                          rowKey="id"
                          size="small"
                          loading={programsQuery.isLoading}
                          dataSource={rows}
                          pagination={false}
                          locale={{ emptyText: 'No batches yet. Click Add Batch above to create one.' }}
                          columns={[
                            { title: 'Batch Name', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
                            {
                              title: 'Intake Cycle',
                              render: (_: any, b: any) => (
                                <Space size={6}>
                                  <Tag color="blue">{(b.intake_cycle || 'yearly').replace('_', '-').toUpperCase()}</Tag>
                                  {b.cycle_label && <span style={{ fontSize: 12, color: '#64748B' }}>{b.cycle_label}</span>}
                                </Space>
                              ),
                            },
                            { title: 'Shift', dataIndex: 'shift', width: 100, render: (s: string) => <Tag>{s}</Tag> },
                            {
                              title: 'Enrolled / Seats',
                              width: 145,
                              render: (_: any, b: any) => (
                                <span>
                                  <Tag color={(b.enrolled_count || 0) > 0 ? 'green' : 'default'}>
                                    {b.enrolled_count || 0} enrolled
                                  </Tag>
                                  {b.seat_capacity ? ` / ${b.seat_capacity}` : ''}
                                </span>
                              ),
                            },
                            { title: 'Status', dataIndex: 'status', width: 140, render: (st: string) => <StatusBadge status={st} /> },
                            {
                              title: 'Action',
                              width: 150,
                              render: (_: any, b: any) => (
                                <Space size={6}>
                                  <Button
                                    size="small"
                                    type="primary"
                                    ghost
                                    icon={<EyeOutlined />}
                                    title="Configuration Summary"
                                    onClick={() => setSummaryBatch(b)}
                                  />
                                  <Button
                                    size="small"
                                    icon={<EditOutlined />}
                                    onClick={() => {
                                      setEditingBatch(b);
                                      batchForm.setFieldsValue({
                                        ...b,
                                        start_dual: { ad: b.start_date_ad, bs: b.start_date_bs },
                                        end_dual: { ad: b.end_date_ad, bs: b.end_date_bs },
                                      });
                                      setBatchModalOpen(true);
                                    }}
                                  />
                                  <Popconfirm
                                    title="Delete this batch &amp; its shift groups?"
                                    okText="Delete"
                                    okButtonProps={{ danger: true }}
                                    onConfirm={() => deleteBatchMutation.mutate(b.id)}
                                  >
                                    <Button
                                      size="small"
                                      danger
                                      icon={<DeleteOutlined />}
                                      loading={deleteBatchMutation.isPending}
                                    />
                                  </Popconfirm>
                                </Space>
                              ),
                            },
                          ]}
                        />
                      );

                      const sessionGroupsMap = new Map<string, { label: string; batches: any[] }>();
                      for (const b of progBatches) {
                        const key = String(b.academic_session_id || 'default');
                        const label = b.session_name || p.academic_session_name || 'Default / Current Session';
                        if (!sessionGroupsMap.has(key)) {
                          sessionGroupsMap.set(key, { label, batches: [] });
                        }
                        sessionGroupsMap.get(key)!.batches.push(b);
                      }
                      const sessionGroups = Array.from(sessionGroupsMap.entries());

                      return {
                        key: String(p.id),
                        label: <strong style={{ color: '#021D6E', fontSize: 14.5 }}>{p.name}</strong>,
                        extra: (
                          <Space size={8} onClick={(e) => e.stopPropagation()}>
                            <Tag color={(p.enrolled_count || 0) > 0 ? 'green' : 'default'} style={{ borderRadius: 6, margin: 0 }}>
                              {p.enrolled_count || 0} Enrolled
                            </Tag>
                            <Tag style={{ borderRadius: 6, margin: 0 }}>
                              {progBatches.length} {progBatches.length === 1 ? 'Batch' : 'Batches'}
                            </Tag>
                            <Button
                              size="small"
                              type="primary"
                              ghost
                              icon={<PlusOutlined />}
                              onClick={() => {
                                setEditingBatch(null);
                                batchForm.resetFields();
                                batchForm.setFieldsValue({
                                  program_id: p.id,
                                  shift: 'morning',
                                  intake_cycle: 'yearly',
                                  status: 'open_for_admission',
                                  auto_create_section: true,
                                  default_section_name: 'Morning Group A',
                                });
                                setBatchModalOpen(true);
                              }}
                            >
                              Add Batch
                            </Button>
                          </Space>
                        ),
                        children:
                          progBatches.length > 0 ? (
                            <Collapse
                              size="small"
                              accordion={false}
                              defaultActiveKey={sessionGroups.map(([k]) => k)}
                              items={sessionGroups.map(([k, grp]) => {
                                const grpEnrolled = grp.batches.reduce((sum, b) => sum + (b.enrolled_count || 0), 0);
                                return {
                                  key: k,
                                  label: <strong style={{ color: '#0F172A' }}>Session Year: {grp.label}</strong>,
                                  extra: (
                                    <Space size={6}>
                                      <Tag color={grpEnrolled > 0 ? 'green' : 'default'}>{grpEnrolled} Enrolled</Tag>
                                      <Tag>{grp.batches.length} {grp.batches.length === 1 ? 'Batch' : 'Batches'}</Tag>
                                    </Space>
                                  ),
                                  children: batchesTable(grp.batches),
                                };
                              })}
                            />
                          ) : (
                            <Collapse
                              size="small"
                              defaultActiveKey={['direct-session']}
                              items={[
                                {
                                  key: 'direct-session',
                                  label: (
                                    <strong style={{ color: '#0F172A' }}>
                                      Session Year: {p.academic_session_name || sessions.find((s: any) => s.is_current)?.name || 'Current / Default Session'}
                                    </strong>
                                  ),
                                  extra: (
                                    <Space size={6}>
                                      <Tag color={progStudents.length > 0 ? 'green' : 'default'}>
                                        {progStudents.length} Enrolled (Direct — No Batch/Shift)
                                      </Tag>
                                    </Space>
                                  ),
                                  children: (
                                    <EnrolledStudentsTable
                                      students={progStudents}
                                      rowKey="enrollment_id"
                                      showBatch={false}
                                      emptyText="No batches or enrolled students yet. Click Add Batch above to create one."
                                    />
                                  ),
                                },
                              ]}
                            />
                          ),
                      };
                    })}
                  />
                )}
              </AnimatedCard>
            ),
          },
          {
            key: 'sections',
            label: 'Shifts, Groups & Routines',
            children: (
              <AcademicsSectionsRoutinesTab
                programs={programs}
                batches={allBatches}
                semesters={semesters}
                courses={courses}
                instructors={instructors}
              />
            ),
          },
        ]}
      />

      {/* Session Modal */}
      <Modal
        title={editingSession ? `Edit Session: ${editingSession.name}` : 'Create Academic Session'}
        open={sessionModalOpen}
        onCancel={() => setSessionModalOpen(false)}
        onOk={() => sessionForm.submit()}
        confirmLoading={saveSessionMutation.isPending}
        width={680}
      >
        <Form form={sessionForm} layout="vertical" onFinish={(v) => saveSessionMutation.mutate(v)}>
          <Row gutter={12}>
            <Col xs={24} md={12}>
              <Form.Item name="name" label="Academic Year (Name)" rules={[{ required: true }]}>
                <Input placeholder="e.g. Academic Year 2083/84 BS" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="name_np" label="Year Name (नेपाली Optional)">
                <Input placeholder="e.g. शैक्षिक सत्र २०८३/८४" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="start_dual" label="Start Date (AD & BS Auto-Sync)">
                <DualDatePicker />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="end_dual" label="End Date (AD & BS Auto-Sync)">
                <DualDatePicker />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="status" label="Status">
                <Select
                  options={[
                    { value: 'upcoming', label: 'Upcoming' },
                    { value: 'active', label: 'Active' },
                    { value: 'completed', label: 'Completed' },
                    { value: 'archived', label: 'Archived' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="is_current" label="Set as Current Session" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Course Modal */}
      <Modal
        title={editingCourse ? `Edit Course: ${editingCourse.name}` : 'Add Course / Subject'}
        open={courseModalOpen}
        onCancel={() => setCourseModalOpen(false)}
        onOk={() => courseForm.submit()}
        confirmLoading={saveCourseMutation.isPending}
        width={680}
      >
        <Form form={courseForm} layout="vertical" onFinish={(v) => saveCourseMutation.mutate(v)}>
          <Row gutter={12}>
            <Col xs={24} md={12}>
              <Form.Item name="program_id" label="Program" rules={[{ required: true }]}>
                <Select
                  disabled={Boolean(editingCourse)}
                  onChange={() => courseForm.setFieldValue('semester_id', undefined)}
                  options={programs.map((p: any) => ({ value: p.id, label: p.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="semester_id" label="Semester / Phase (Filtered by Program)">
                <Select
                  allowClear
                  placeholder="Select Semester or Phase"
                  options={modalSemesters.map((s: any) => ({ value: s.id, label: s.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="name" label="Subject / Course Name" rules={[{ required: true }]}>
                <Input placeholder="e.g. Applied Physics" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="name_np" label="Subject Name (नेपाली Optional)">
                <Input placeholder="e.g. व्यावहारिक भौतिक विज्ञान" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="course_type" label="Type" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'theory', label: 'Theory' },
                    { value: 'practical', label: 'Practical' },
                    { value: 'both', label: 'Theory + Practical' },
                    { value: 'project', label: 'Project' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="unit_label" label="Module / Group (Optional)">
                <Input placeholder="e.g. Core, Elective I, Module 1" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="instructor_profile_id" label="Assigned Instructor">
                <Select
                  allowClear
                  placeholder="Optional"
                  options={instructors.map((i: any) => ({ value: i.instructor_profile_id, label: i.full_name_en }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="academic_session_id"
                label="Session Year (Optional)"
                tooltip="Leave empty for Default Curriculum (all sessions), or pick a session to override/add for that year only."
              >
                <Select
                  allowClear
                  placeholder="Default (All Sessions)"
                  options={sessions.map((s: any) => ({
                    value: s.id,
                    label: `${s.name}${s.is_current ? ' (Current)' : ''}`,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item
                name="is_optional"
                label="Subject Requirement"
                valuePropName="checked"
                style={{ marginBottom: 8 }}
              >
                <Switch checkedChildren="Optional / Elective" unCheckedChildren="Compulsory" />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Collapse
                size="small"
                defaultActiveKey={['marks']}
                items={[
                  {
                    key: 'marks',
                    label:
                      watchedCourseType === 'both'
                        ? `Marks & Credits — Theory + Practical (Total: ${watchedThFull + watchedPrFull} / ${watchedThPass + watchedPrPass})`
                        : 'Marks & Credits (Optional — defaults to 100 / 40)',
                    children: (
                      <div>
                        <Row gutter={12}>
                          <Col xs={24} md={8}>
                            <Form.Item name="credit_hours" label="Credit / Hours">
                              <InputNumber min={0} style={{ width: '100%' }} placeholder="Optional" />
                            </Form.Item>
                          </Col>
                          {watchedCourseType === 'theory' && (
                            <>
                              <Col xs={12} md={8}>
                                <Form.Item name="theory_full_marks" label="Theory Full Marks">
                                  <InputNumber min={1} style={{ width: '100%' }} placeholder="100" />
                                </Form.Item>
                              </Col>
                              <Col xs={12} md={8}>
                                <Form.Item name="theory_pass_marks" label="Theory Pass Marks">
                                  <InputNumber min={0} style={{ width: '100%' }} placeholder="40" />
                                </Form.Item>
                              </Col>
                            </>
                          )}
                          {watchedCourseType === 'practical' && (
                            <>
                              <Col xs={12} md={8}>
                                <Form.Item name="practical_full_marks" label="Practical Full Marks">
                                  <InputNumber min={1} style={{ width: '100%' }} placeholder="100" />
                                </Form.Item>
                              </Col>
                              <Col xs={12} md={8}>
                                <Form.Item name="practical_pass_marks" label="Practical Pass Marks">
                                  <InputNumber min={0} style={{ width: '100%' }} placeholder="40" />
                                </Form.Item>
                              </Col>
                            </>
                          )}
                          {watchedCourseType === 'project' && (
                            <>
                              <Col xs={12} md={8}>
                                <Form.Item name="project_full_marks" label="Project Full Marks">
                                  <InputNumber min={1} style={{ width: '100%' }} placeholder="100" />
                                </Form.Item>
                              </Col>
                              <Col xs={12} md={8}>
                                <Form.Item name="project_pass_marks" label="Project Pass Marks">
                                  <InputNumber min={0} style={{ width: '100%' }} placeholder="40" />
                                </Form.Item>
                              </Col>
                            </>
                          )}
                        </Row>
                        {watchedCourseType === 'both' && (
                          <Row gutter={12} style={{ marginTop: 4 }}>
                            <Col xs={12} md={6}>
                              <Form.Item name="theory_full_marks" label="Theory Full Marks">
                                <InputNumber min={0} style={{ width: '100%' }} placeholder="75" />
                              </Form.Item>
                            </Col>
                            <Col xs={12} md={6}>
                              <Form.Item name="theory_pass_marks" label="Theory Pass Marks">
                                <InputNumber min={0} style={{ width: '100%' }} placeholder="30" />
                              </Form.Item>
                            </Col>
                            <Col xs={12} md={6}>
                              <Form.Item name="practical_full_marks" label="Practical Full Marks">
                                <InputNumber min={0} style={{ width: '100%' }} placeholder="25" />
                              </Form.Item>
                            </Col>
                            <Col xs={12} md={6}>
                              <Form.Item name="practical_pass_marks" label="Practical Pass Marks">
                                <InputNumber min={0} style={{ width: '100%' }} placeholder="10" />
                              </Form.Item>
                            </Col>
                          </Row>
                        )}
                      </div>
                    ),
                  },
                ]}
              />
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Batch Modal */}
      <Modal
        title={editingBatch ? `Edit Batch: ${editingBatch.name}` : 'Add Batch / Intake'}
        open={batchModalOpen}
        onCancel={() => setBatchModalOpen(false)}
        onOk={() => batchForm.submit()}
        confirmLoading={saveBatchMutation.isPending}
        width={680}
      >
        <Form form={batchForm} layout="vertical" onFinish={(v) => saveBatchMutation.mutate(v)}>
          <Row gutter={12}>
            <Col xs={24} md={12}>
              <Form.Item name="program_id" label="Program" rules={[{ required: true }]}>
                <Select
                  disabled={Boolean(editingBatch)}
                  onChange={() => batchForm.setFieldValue('intake_id', undefined)}
                  options={programs.map((p: any) => ({ value: p.id, label: p.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="intake_id" label="Intake (Optional)">
                <Select
                  allowClear
                  placeholder="Link to an Intake (e.g. January 2083)"
                  options={intakes
                    .filter((i: any) => !watchedBatchProgramId || i.program_id === watchedBatchProgramId)
                    .map((i: any) => ({ value: i.id, label: i.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item name="name" label="Batch Name" rules={[{ required: true }]}>
                <Input placeholder="e.g. 2083 Morning Intake" />
              </Form.Item>
            </Col>

            {!isBatchProgramSemester && (
              <>
                <Col xs={24} md={12}>
                  <Form.Item name="intake_cycle" label="Intake Cycle">
                    <Select
                      options={[
                        { value: 'monthly', label: 'Monthly' },
                        { value: 'quarterly', label: 'Quarterly (3 Months)' },
                        { value: 'half_yearly', label: 'Half-Yearly (6 Months)' },
                        { value: 'yearly', label: 'Yearly (Annual)' },
                        { value: 'custom', label: 'Custom' },
                      ]}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item name="cycle_label" label="Cycle Label (Optional)">
                    <Input placeholder="e.g. 2082 Baisakh / Q1 / H1" />
                  </Form.Item>
                </Col>
              </>
            )}

            <Col xs={8}>
              <Form.Item name="shift" label="Shift">
                <Select
                  options={[
                    { value: 'morning', label: 'Morning' },
                    { value: 'day', label: 'Day' },
                    { value: 'evening', label: 'Evening' },
                    { value: 'weekend', label: 'Weekend' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={8}>
              <Form.Item name="seat_capacity" label="Seat Capacity">
                <InputNumber min={1} style={{ width: '100%' }} placeholder="40" />
              </Form.Item>
            </Col>
            <Col xs={8}>
              <Form.Item name="status" label="Status">
                <Select
                  options={[
                    { value: 'planned', label: 'Planned' },
                    { value: 'open_for_admission', label: 'Open for Admission' },
                    { value: 'running', label: 'Running' },
                    { value: 'completed', label: 'Completed' },
                  ]}
                />
              </Form.Item>
            </Col>

            {!editingBatch && (
              <>
                <Col xs={8}>
                  <Form.Item name="class_start_time" label="Class Start Time">
                    <Input placeholder="e.g. 07:00 AM" />
                  </Form.Item>
                </Col>
                <Col xs={8}>
                  <Form.Item name="class_end_time" label="Class End Time">
                    <Input placeholder="e.g. 09:00 AM" />
                  </Form.Item>
                </Col>
                <Col xs={8}>
                  <Form.Item name="room_label" label="Room / Lab (Optional)">
                    <Input placeholder="e.g. Lab 1" />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item
                    name="auto_create_section"
                    label="Auto-Create Default Shift / Group?"
                    valuePropName="checked"
                    initialValue={true}
                  >
                    <Switch checkedChildren="Yes, Create Group" unCheckedChildren="No, Later" />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item name="default_section_name" label="Default Group Name" initialValue="Morning Group A">
                    <Input placeholder="e.g. Morning Group A" />
                  </Form.Item>
                </Col>
              </>
            )}

            <Col xs={24}>
              <Collapse
                size="small"
                items={[
                  {
                    key: 'advanced',
                    label: 'Schedule, Batch Code & Session (Optional)',
                    children: (
                      <Row gutter={12}>
                        <Col xs={24} md={12}>
                          <Form.Item name="academic_session_id" label="Academic Session">
                            <Select
                              allowClear
                              placeholder="Optional"
                              options={sessions.map((s: any) => ({ value: s.id, label: s.name }))}
                            />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item name="batch_code" label="Batch Code (Auto if blank)">
                            <Input disabled={Boolean(editingBatch)} placeholder="Auto-generated" />
                          </Form.Item>
                        </Col>
                        <Col span={24}>
                          <Form.Item name="start_dual" label="Start Date (AD & BS)">
                            <DualDatePicker />
                          </Form.Item>
                        </Col>
                        <Col span={24}>
                          <Form.Item name="end_dual" label="End Date (AD & BS)">
                            <DualDatePicker />
                          </Form.Item>
                        </Col>
                      </Row>
                    ),
                  },
                ]}
              />
            </Col>
          </Row>
        </Form>
      </Modal>
      {/* Auto-Generate Cycle Batches Modal */}
      <Modal
        title="Auto-Generate Batches by Cycle"
        open={generateModalOpen}
        onCancel={() => setGenerateModalOpen(false)}
        onOk={() => generateForm.submit()}
        confirmLoading={generateBatchesMutation.isPending}
      >
        <Form form={generateForm} layout="vertical" onFinish={(v) => generateBatchesMutation.mutate(v)}>
          <Form.Item name="program_id" label="Program" rules={[{ required: true }]}>
            <Select options={programs.map((p: any) => ({ value: p.id, label: `${p.code} — ${p.name}` }))} />
          </Form.Item>
          <Form.Item name="academic_session_id" label="Academic Session (Optional)">
            <Select allowClear options={sessions.map((s: any) => ({ value: s.id, label: s.name }))} />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="intake_cycle" label="Cycle Frequency" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'monthly', label: 'Monthly (12 Batches)' },
                    { value: 'quarterly', label: 'Quarterly (4 Batches)' },
                    { value: 'half_yearly', label: 'Half-Yearly (2 Batches)' },
                    { value: 'yearly', label: 'Yearly (1 Batch)' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="year_label" label="Year Label (BS/AD)" rules={[{ required: true }]}>
                <Input placeholder="e.g. 2082 or 2026" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="shift" label="Shift">
                <Select
                  options={[
                    { value: 'morning', label: 'Morning' },
                    { value: 'day', label: 'Day' },
                    { value: 'evening', label: 'Evening' },
                    { value: 'weekend', label: 'Weekend' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="seat_capacity" label="Seat Capacity">
                <InputNumber min={1} style={{ width: '100%' }} placeholder="35" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
      {/* Generate Semesters Modal */}
      <Modal
        title="Generate Semesters / Terms for Fixed Program"
        open={semModalOpen}
        onCancel={() => setSemModalOpen(false)}
        onOk={() => semForm.submit()}
        confirmLoading={generateSemestersMutation.isPending}
      >
        <Form form={semForm} layout="vertical" onFinish={(v) => generateSemestersMutation.mutate(v)}>
          <Form.Item name="program_id" label="Program" rules={[{ required: true }]}>
            <Select options={programs.map((p: any) => ({ value: p.id, label: `${p.code} — ${p.name}` }))} />
          </Form.Item>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="count" label="Total Semesters" rules={[{ required: true }]}>
                <InputNumber min={1} max={12} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="label_prefix" label="Label Prefix">
                <Input placeholder="Semester / Year" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="duration_months" label="Months Each">
                <InputNumber min={1} max={24} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
      {/* Edit Semester Modal */}
      <Modal
        title={editingSemester ? `Edit Term: ${editingSemester.name}` : 'Edit Semester / Phase'}
        open={Boolean(editingSemester)}
        onCancel={() => setEditingSemester(null)}
        onOk={() => editSemForm.submit()}
        confirmLoading={updateSemesterMutation.isPending}
      >
        <Form
          form={editSemForm}
          layout="vertical"
          onFinish={(vals) => editingSemester && updateSemesterMutation.mutate({ id: editingSemester.id, vals })}
        >
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item name="code" label="Code" rules={[{ required: true }]}>
                <Input placeholder="e.g. SEM-1" />
              </Form.Item>
            </Col>
            <Col span={14}>
              <Form.Item name="name" label="Semester / Phase Name" rules={[{ required: true }]}>
                <Input placeholder="e.g. Semester 1" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="duration_months" label="Duration (Months)">
                <InputNumber min={1} max={24} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="is_active" label="Active" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
      {/* Intake Modal */}
      <Modal
        title={editingIntake ? `Edit Intake: ${editingIntake.name}` : 'Add Intake (Admission Cycle)'}
        open={intakeModalOpen}
        onCancel={() => {
          setIntakeModalOpen(false);
          setEditingIntake(null);
        }}
        onOk={() => intakeForm.submit()}
        confirmLoading={saveIntakeMutation.isPending}
        width={680}
      >
        <Form form={intakeForm} layout="vertical" onFinish={(v) => saveIntakeMutation.mutate(v)}>
          <Row gutter={12}>
            <Col xs={24} md={12}>
              <Form.Item name="program_id" label="Program" rules={[{ required: true }]}>
                <Select
                  disabled={Boolean(editingIntake)}
                  options={programs.map((p: any) => ({ value: p.id, label: p.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="academic_session_id" label="Academic Year">
                <Select
                  allowClear
                  placeholder="Select Academic Year"
                  options={sessions.map((s: any) => ({ value: s.id, label: s.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={16}>
              <Form.Item name="name" label="Intake Name" rules={[{ required: true }]}>
                <Input placeholder="e.g. January 2083 Intake" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="status" label="Status" initialValue="open">
                <Select
                  options={[
                    { value: 'planned', label: 'Planned' },
                    { value: 'open', label: 'Open' },
                    { value: 'closed', label: 'Closed' },
                    { value: 'completed', label: 'Completed' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="adm_start_dual" label="Admission Start Date">
                <DualDatePicker />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="adm_end_dual" label="Admission End Date">
                <DualDatePicker />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="class_start_dual" label="Class Start Date">
                <DualDatePicker />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Interconnection & Configuration Summary Drawer (Screen 8 Design) */}
      <Drawer
        title={summaryBatch ? `Configuration Summary — ${summaryBatch.name}` : 'Configuration Summary'}
        open={Boolean(summaryBatch)}
        onClose={() => setSummaryBatch(null)}
        width={620}
      >
        {summaryBatch && (() => {
          const prog = programs.find((p: any) => p.id === summaryBatch.program_id);
          const session = sessions.find((s: any) => s.id === (summaryBatch.academic_session_id || prog?.academic_session_id));
          const intake = intakes.find((i: any) => i.id === summaryBatch.intake_id);
          const progSemesters = semesters.filter((s: any) => s.program_id === summaryBatch.program_id);
          const progCourses = courses.filter((c: any) => c.program_id === summaryBatch.program_id);

          const summaryRows = [
            {
              icon: <CalendarOutlined />,
              title: `Academic Year: ${session?.name || 'Not linked'}`,
              subtitle: session ? `${session.start_date_bs || session.start_date_ad || '—'} to ${session.end_date_bs || session.end_date_ad || '—'}` : 'Link an Academic Year in Sessions',
              tab: 'sessions' as const,
            },
            {
              icon: <BankOutlined />,
              title: `Program: ${prog?.name || summaryBatch.program_name}`,
              subtitle: `Duration: ${prog?.duration_value || '—'} ${prog?.duration_unit || ''} • Structure: ${prog?.structure_type || 'single'} (${progSemesters.length} terms)`,
              tab: 'semesters' as const,
            },
            {
              icon: <BookOutlined />,
              title: `Curriculum & Subjects`,
              subtitle: `Total Subjects: ${progCourses.length}`,
              tab: 'courses' as const,
            },
            {
              icon: <CalendarOutlined />,
              title: `Intake: ${intake?.name || 'Direct / No Intake'}`,
              subtitle: intake ? `Admission: ${intake.admission_start_bs || '—'} to ${intake.admission_end_bs || '—'} • Class Start: ${intake.class_start_bs || '—'}` : 'Optional admission intake',
              tab: 'intakes' as const,
            },
            {
              icon: <TeamOutlined />,
              title: `Batch: ${summaryBatch.name}`,
              subtitle: `Shift: ${summaryBatch.shift} • Available Seats: ${summaryBatch.seat_capacity ? `${summaryBatch.available_seats ?? summaryBatch.seat_capacity} / ${summaryBatch.seat_capacity}` : 'Unlimited'}`,
              tab: 'batches' as const,
            },
          ];

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {summaryRows.map((item) => (
                <div
                  key={item.title}
                  onClick={() => {
                    setSummaryBatch(null);
                    setActiveTab(item.tab);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '14px 18px',
                    borderRadius: 12,
                    border: '1px solid #E6ECF8',
                    background: '#ffffff',
                    boxShadow: '0 4px 14px rgba(36, 22, 101, 0.04)',
                    cursor: 'pointer',
                  }}
                >
                  <Space size={14}>
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 10,
                        background: '#EEF3FF',
                        color: '#032DA1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 18,
                      }}
                    >
                      {item.icon}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, color: '#021D6E', fontSize: 14.5 }}>{item.title}</div>
                      <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>{item.subtitle}</div>
                    </div>
                  </Space>
                  <RightOutlined style={{ color: '#94a3b8' }} />
                </div>
              ))}
            </div>
          );
        })()}
      </Drawer>

      {/* Semester Subjects Management Drawer */}
      <Drawer
        title={
          subjectsDrawerSemester
            ? `Subjects — ${subjectsDrawerSemester.name}`
            : 'Semester Subjects'
        }
        open={Boolean(subjectsDrawerSemester)}
        onClose={() => setSubjectsDrawerSemester(null)}
        width={760}
        extra={
          subjectsDrawerSemester ? (
            <Button
              type="primary"
              size="small"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingCourse(null);
                courseForm.resetFields();
                courseForm.setFieldsValue({
                  program_id: subjectsDrawerSemester.program_id,
                  semester_id: subjectsDrawerSemester.id,
                  course_type: 'both',
                  is_optional: false,
                  credit_hours: 4,
                  full_marks: 100,
                  pass_marks: 40,
                  is_active: true,
                });
                setCourseModalOpen(true);
              }}
            >
              Add Subject
            </Button>
          ) : null
        }
      >
        {subjectsDrawerSemester && (
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={courses.filter((c: any) => c.semester_id === subjectsDrawerSemester.id)}
            locale={{ emptyText: 'No subjects in this semester/phase yet. Click Add Subject above.' }}
            columns={[
              {
                title: 'Subject',
                render: (_: any, c: any) => (
                  <div>
                    <Space size={6} wrap>
                      <strong>{c.name}</strong>
                      {Boolean(c.is_optional) && <Tag color="orange">Optional</Tag>}
                      {c.academic_session_name && <Tag color="purple">{c.academic_session_name}</Tag>}
                    </Space>
                    <div style={{ fontSize: 12, color: '#64748B', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <code>{c.code}</code>
                      {renderCourseTypeTag(c.course_type)}
                      {c.name_np ? <span>• {c.name_np}</span> : null}
                    </div>
                  </div>
                ),
              },
              { title: 'Credits', dataIndex: 'credit_hours', width: 80, render: (v: number | string | null) => (v != null ? Number(v) : '—') },
              {
                title: 'Marks (Full / Pass)',
                width: 140,
                render: (_: any, c: any) => `${c.full_marks} / ${c.pass_marks}`,
              },
              {
                title: 'Actions',
                width: 90,
                render: (_: any, c: any) => (
                  <Space size="small">
                    <Button
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => {
                        setEditingCourse(c);
                        courseForm.setFieldsValue(c);
                        setCourseModalOpen(true);
                      }}
                    />
                    <Popconfirm
                      title="Delete this subject?"
                      okText="Delete"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => deleteCourseMutation.mutate(c.id)}
                    >
                      <Button size="small" danger icon={<DeleteOutlined />} loading={deleteCourseMutation.isPending} />
                    </Popconfirm>
                  </Space>
                ),
              },
            ]}
          />
        )}
      </Drawer>
      {/* Semester Enrollment Breakdown Drawer */}
      <Drawer
        title="Semester / Phase Enrollment Breakdown"
        open={Boolean(viewingSemester)}
        onClose={() => setViewingSemester(null)}
        width={740}
      >
        {viewingSemester && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                background: 'linear-gradient(135deg, #021D6E 0%, #032DA1 60%, #1D4ED8 100%)',
                borderRadius: 14,
                padding: '18px 20px',
                color: '#FFFFFF',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <Space size={8} wrap>
                    <Tag color="blue" style={{ margin: 0 }}>{viewingSemester.program_code}</Tag>
                    <Tag color="cyan" style={{ margin: 0 }}>{viewingSemester.code}</Tag>
                  </Space>
                  <Typography.Title level={4} style={{ color: '#FFFFFF', margin: '8px 0 4px' }}>
                    {viewingSemester.name}
                  </Typography.Title>
                  <Typography.Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 13 }}>
                    {viewingSemester.program_name} • {(viewingSemester.batches || []).length} Batches • {(viewingSemester.sections || []).length} Shifts / Groups
                  </Typography.Text>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>ENROLLED STUDENTS</div>
                  <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>{viewingSemester.enrolled_count || 0}</div>
                </div>
              </div>
            </div>

            {(viewingSemester.batches || []).length > 0 && (
              <div>
                <Typography.Title level={5} style={{ margin: '0 0 8px', color: '#021D6E' }}>
                  Batch-wise Students ({viewingSemester.batches.length})
                </Typography.Title>
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={viewingSemester.batches}
                  columns={[
                    { title: 'Batch', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
                    { title: 'Code', dataIndex: 'batch_code', render: (c: string) => <code>{c}</code> },
                    { title: 'Shift', dataIndex: 'shift', render: (sh: string) => <Tag color="blue">{sh || '—'}</Tag> },
                    {
                      title: 'Enrolled / Capacity',
                      render: (_: any, b: any) => (
                        <strong>
                          {b.enrolled_count || 0}
                          {b.seat_capacity ? ` / ${b.seat_capacity}` : ''}
                        </strong>
                      ),
                    },
                  ]}
                />
              </div>
            )}

            {(viewingSemester.sections || []).length > 0 && (
              <div>
                <Typography.Title level={5} style={{ margin: '0 0 8px', color: '#021D6E' }}>
                  Shift &amp; Group-wise Students ({viewingSemester.sections.length})
                </Typography.Title>
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={viewingSemester.sections}
                  columns={[
                    { title: 'Group / Section', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
                    { title: 'Shift', dataIndex: 'shift', render: (sh: string) => <Tag color="purple">{sh}</Tag> },
                    { title: 'Batch', dataIndex: 'batch_name', render: (b: string) => b || '—' },
                    { title: 'Time Slot', dataIndex: 'time_slot', render: (t: string) => t || '—' },
                    {
                      title: 'Enrolled / Capacity',
                      render: (_: any, sec: any) => (
                        <strong>
                          {sec.enrolled_count || 0}
                          {sec.capacity ? ` / ${sec.capacity}` : ''}
                        </strong>
                      ),
                    },
                  ]}
                />
              </div>
            )}

            {(viewingSemester.students || []).length > 0 && (
              <div>
                <Typography.Title level={5} style={{ margin: '0 0 8px', color: '#021D6E' }}>
                  Enrolled Students ({viewingSemester.students.length})
                </Typography.Title>
                <EnrolledStudentsTable
                  students={viewingSemester.students}
                  rowKey="id"
                  showSemester={false}
                  onBeforeNavigate={() => setViewingSemester(null)}
                />
              </div>
            )}

            {(viewingSemester.batches || []).length === 0 && (viewingSemester.sections || []).length === 0 && (viewingSemester.students || []).length === 0 && (
              <Empty description="No batches, shift groups, or enrolled students for this semester/phase yet." />
            )}
          </div>
        )}
      </Drawer>
      {/* Intake Enrollment Breakdown Drawer */}
      <Drawer
        title="Intake Enrollment Details"
        open={Boolean(viewingIntake)}
        onClose={() => setViewingIntake(null)}
        width={700}
      >
        {viewingIntake && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                background: 'linear-gradient(135deg, #021D6E 0%, #032DA1 60%, #1D4ED8 100%)',
                borderRadius: 14,
                padding: '18px 20px',
                color: '#FFFFFF',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <Space size={8} wrap>
                    <Tag color="blue" style={{ margin: 0 }}>{viewingIntake.program_code}</Tag>
                    <Tag color="cyan" style={{ margin: 0 }}>{viewingIntake.session_name || 'All Years'}</Tag>
                  </Space>
                  <Typography.Title level={4} style={{ color: '#FFFFFF', margin: '8px 0 4px' }}>
                    {viewingIntake.name}
                  </Typography.Title>
                  <Typography.Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 13 }}>
                    {viewingIntake.program_name}
                  </Typography.Text>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>ENROLLED STUDENTS</div>
                  <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>{viewingIntake.enrolled_count || 0}</div>
                </div>
              </div>
            </div>

            <EnrolledStudentsTable
              students={viewingIntake.students || []}
              rowKey="id"
              showIntake={false}
              emptyText="No students enrolled in this intake yet."
              onBeforeNavigate={() => setViewingIntake(null)}
            />
          </div>
        )}
      </Drawer>
    </AnimatedPage>
  );
};
