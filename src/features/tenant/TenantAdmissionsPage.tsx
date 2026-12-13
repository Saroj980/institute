import React, { useEffect, useState } from 'react';
import {
  AppstoreOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Col,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
  Row,
  Select,
  Space,
  Steps,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, DualDatePicker, StatusBadge, formatBsCompact, notify } from '../../widgets';
import { CourseCurriculumDrawer } from './CourseCurriculumDrawer';
import { EnrolledStudentsTable } from './EnrolledStudentsTable';

interface Props {
  defaultTab?: 'admissions' | 'programs' | 'batches';
  dedicated?: boolean;
}

const ADMISSION_HEADERS: Record<string, { title: string; subtitle: string }> = {
  admissions: { title: 'Student Admissions', subtitle: 'End-to-end applicant review, document verification, and student enrollment.' },
  programs: { title: 'Programs & Curriculum', subtitle: 'Manage General Private Training and CTEVT-Affiliated programs.' },
  batches: { title: 'Batches & Intakes', subtitle: 'Manage program cohorts and admission capacities.' },
};

export const TenantAdmissionsPage: React.FC<Props> = ({ defaultTab = 'admissions', dedicated = true }) => {
  const navigate = useNavigate();
  const [appStep, setAppStep] = useState(0);
  const [progStep, setProgStep] = useState(0);
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'admissions' | 'programs' | 'batches'>(defaultTab);
  const [search, setSearch] = useState('');
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [progModalOpen, setProgModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');
  const [viewTarget, setViewTarget] = useState<any | null>(null);
  const [selectedProgramId, setSelectedProgramId] = useState<number | undefined>();
  const [selectedBatchId, setSelectedBatchId] = useState<number | undefined>();
  const [curriculumProgram, setCurriculumProgram] = useState<any | null>(null);
  const [viewingProgram, setViewingProgram] = useState<any | null>(null);
  const [editingProgram, setEditingProgram] = useState<any | null>(null);

  const [appForm] = Form.useForm();
  const [progForm] = Form.useForm();
  const [batchForm] = Form.useForm();

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });

  const applicationsQuery = useQuery({
    queryKey: ['tenant-admissions', search],
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/admissions', { params: { search: search || undefined } })).data.data,
  });

  const sectionsQuery = useQuery({
    queryKey: ['tenant-class-sections'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sections')).data.data,
  });

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sessions')).data.data,
  });

  const createAppMutation = useMutation({
    mutationFn: async (vals: any) => {
      const dobAd = vals.dob_dual?.ad || null;
      const dobBs = vals.dob_dual?.bs || (dobAd ? formatBsCompact(dobAd) : null);
      const payload = {
        ...vals,
        dob_ad: dobAd,
        dob_bs: dobBs,
        applied_at_bs: formatBsCompact(new Date()),
      };
      delete payload.dob_dual;
      return (await tenantClient.post('/tenant/admissions', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setAppModalOpen(false);
      appForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-admissions'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-class-sections'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-persons'] });
    },
    onError: (err: any) => notify.error('Submit Failed', err?.response?.data?.message || 'Unable to submit application'),
  });

  const approveMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.post(`/tenant/admissions/${id}/approve`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-admissions'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-persons'] });
    },
    onError: (err: any) => notify.error('Approval Error', err?.response?.data?.message || 'Unable to approve'),
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, notes }: { id: number; notes: string }) =>
      (await tenantClient.post(`/tenant/admissions/${id}/reject`, { review_notes: notes })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setRejectTarget(null);
      setRejectNotes('');
      queryClient.invalidateQueries({ queryKey: ['tenant-admissions'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-class-sections'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-persons'] });
    },
    onError: (err: any) => notify.error('Reject Error', err?.response?.data?.message || 'Unable to reject'),
  });

  const createProgramMutation = useMutation({
    mutationFn: async (vals: any) =>
      editingProgram
        ? (await tenantClient.put(`/tenant/programs/${editingProgram.id}`, vals)).data
        : (await tenantClient.post('/tenant/programs', vals)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setProgModalOpen(false);
      setEditingProgram(null);
      progForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-semesters'] });
    },
    onError: (err: any) => notify.error('Program Error', err?.response?.data?.message || 'Unable to save program'),
  });

  const deleteProgramMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/programs/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-semesters'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-courses'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-admissions'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-class-sections'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-persons'] });
    },
    onError: (err: any) => notify.error('Delete Error', err?.response?.data?.message || 'Unable to delete program'),
  });

  const createBatchMutation = useMutation({
    mutationFn: async (vals: any) => (await tenantClient.post('/tenant/programs/batches', vals)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setBatchModalOpen(false);
      batchForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
    },
    onError: (err: any) => notify.error('Batch Error', err?.response?.data?.message || 'Unable to create batch'),
  });

  const programs = programsQuery.data || [];
  const applications = applicationsQuery.data || [];
  const allBatches = programs.flatMap((p: any) =>
    (p.batches || []).map((b: any) => ({ ...b, program_name: p.name, program_code: p.code }))
  );

  const selectedProgram = programs.find((p: any) => p.id === selectedProgramId);
  const watchedProgMode = Form.useWatch('program_mode', progForm);
  const watchedStructureType = Form.useWatch('structure_type', progForm) || 'semester';
  const watchedAutoGen = Form.useWatch('auto_generate_semesters', progForm) ?? true;
  const watchedSemCount = Number(Form.useWatch('semester_count', progForm) || 0);
  const watchedSemPrefix = Form.useWatch('semester_prefix', progForm) || (watchedStructureType === 'phase' ? 'Phase' : 'Semester');
  const watchedSemMonths = Number(Form.useWatch('semester_duration_months', progForm) || 6);
  const watchedDurationValue = Number(Form.useWatch('duration_value', progForm) || 0);
  const watchedDurationUnit = Form.useWatch('duration_unit', progForm) || 'months';

  const formatMonthsLabel = (months: number) => {
    if (months >= 12 && months % 12 === 0) {
      const yrs = months / 12;
      return `${months} months (${yrs} ${yrs === 1 ? 'year' : 'years'})`;
    }
    return `${months} ${months === 1 ? 'month' : 'months'}`;
  };

  const durationMismatch = React.useMemo(() => {
    if (editingProgram || !watchedAutoGen || watchedSemCount <= 0 || watchedDurationValue <= 0) {
      return null;
    }
    const termTotalMonths = watchedSemCount * watchedSemMonths;
    if (watchedDurationUnit === 'years' || watchedDurationUnit === 'months') {
      const programMonths = watchedDurationUnit === 'years' ? watchedDurationValue * 12 : watchedDurationValue;
      if (termTotalMonths !== programMonths) {
        const suggestedCount = Math.min(12, Math.max(1, Math.round(programMonths / Math.max(1, watchedSemMonths))));
        const canFitEvenly = programMonths % Math.max(1, watchedSemMonths) === 0 && suggestedCount <= 12;
        const termUnitLabel = watchedSemPrefix.trim() || 'Semester';
        const progLabel = `${watchedDurationValue} ${watchedDurationValue === 1 ? watchedDurationUnit.slice(0, -1) : watchedDurationUnit}`;
        return {
          message: `${watchedSemCount} ${termUnitLabel}${watchedSemCount > 1 ? 's' : ''} × ${watchedSemMonths} month${watchedSemMonths > 1 ? 's' : ''} each make ${formatMonthsLabel(termTotalMonths)}, but you have set Program Duration to ${progLabel} (${programMonths} months).`,
          suggestedCount: canFitEvenly ? suggestedCount : null,
          termTotalMonths,
        };
      }
    } else if (watchedDurationUnit === 'semesters' && watchedSemCount !== watchedDurationValue) {
      return {
        message: `You set Program Duration to ${watchedDurationValue} semester${watchedDurationValue > 1 ? 's' : ''}, but Auto-Create is set to ${watchedSemCount} ${watchedSemPrefix}.`,
        suggestedCount: Math.min(12, watchedDurationValue),
        termTotalMonths,
      };
    }
    return null;
  }, [editingProgram, watchedAutoGen, watchedSemCount, watchedSemMonths, watchedDurationValue, watchedDurationUnit, watchedSemPrefix]);

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {ADMISSION_HEADERS[activeTab]?.title || 'Programs & Admissions'}
          </Typography.Title>
          <Typography.Text type="secondary">
            {ADMISSION_HEADERS[activeTab]?.subtitle || 'Supports both General Private Training & CTEVT-Affiliated programs.'}
          </Typography.Text>
        </div>

        <Space wrap>
          {activeTab === 'admissions' && (
            <>
              <Input
                allowClear
                prefix={<SearchOutlined />}
                placeholder="Search APP no, name, phone..."
                style={{ width: 240 }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => navigate('/app/module/admissions/create')}
              >
                New Admission Application
              </Button>
            </>
          )}
          {activeTab === 'programs' && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingProgram(null);
                progForm.resetFields();
                progForm.setFieldsValue({
                  program_mode: 'general_training',
                  duration_unit: 'months',
                  duration_value: 6,
                  structure_type: 'semester',
                  auto_generate_semesters: true,
                  semester_count: 2,
                  semester_prefix: 'Semester',
                  semester_duration_months: 6,
                });
                setProgModalOpen(true);
              }}
            >
              Add Program / Course
            </Button>
          )}
          {activeTab === 'batches' && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                batchForm.resetFields();
                batchForm.setFieldsValue({ program_id: programs[0]?.id, shift: 'morning', status: 'open_for_admission' });
                setBatchModalOpen(true);
              }}
            >
              Add Batch / Intake
            </Button>
          )}
        </Space>
      </div>

      <Tabs
        activeKey={activeTab}
        renderTabBar={dedicated ? () => <></> : undefined}
        onChange={(k) => setActiveTab(k as 'admissions' | 'programs' | 'batches')}
        items={[
          {
            key: 'admissions',
            label: `Admission Applications (${applications.length})`,
            children: (
              <AnimatedCard>
                <Table
                  rowKey="id"
                  loading={applicationsQuery.isLoading}
                  dataSource={applications}
                  locale={{ emptyText: <Empty description="No admission applications yet." /> }}
                  columns={[
                    {
                      title: 'Application #',
                      render: (_: any, r: any) => (
                        <div>
                          <strong>{r.application_number}</strong>
                          {r.confirmed_student_number && (
                            <div style={{ fontSize: 12, color: '#032DA1' }}>
                              Student: <code>{r.confirmed_student_number}</code>
                            </div>
                          )}
                        </div>
                      ),
                    },
                    {
                      title: 'Applicant',
                      render: (_: any, r: any) => (
                        <div>
                          <div style={{ fontWeight: 500 }}>
                            {r.applicant_first_name} {r.applicant_last_name}
                          </div>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            {r.phone} {r.email ? `• ${r.email}` : ''}
                          </Typography.Text>
                        </div>
                      ),
                    },
                    {
                      title: 'Program / Batch',
                      render: (_: any, r: any) => (
                        <div>
                          <div>
                            {r.program_name}{' '}
                            <Tag color={r.program_mode === 'general_training' ? 'cyan' : 'purple'}>
                              {r.program_mode === 'general_training' ? 'General' : 'CTEVT'}
                            </Tag>
                          </div>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            {r.batch_name || 'No batch assigned'}
                          </Typography.Text>
                        </div>
                      ),
                    },
                    {
                      title: 'Status',
                      dataIndex: 'status',
                      render: (s: string) => <StatusBadge status={s} />,
                    },
                    {
                      title: 'Review Action',
                      width: 280,
                      render: (_: any, r: any) => (
                        <Space wrap>
                          <Button
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() => setViewTarget(r)}
                          >
                            View
                          </Button>
                          {['submitted', 'under_review', 'draft'].includes(r.status) ? (
                            <>
                              <Popconfirm
                                title="Approve application & generate Student Profile?"
                                onConfirm={() => approveMutation.mutate(r.id)}
                              >
                                <Button size="small" type="primary" icon={<CheckCircleOutlined />} loading={approveMutation.isPending}>
                                  Approve &amp; Enroll
                                </Button>
                              </Popconfirm>
                              <Button
                                size="small"
                                danger
                                icon={<CloseCircleOutlined />}
                                onClick={() => {
                                  setRejectTarget(r);
                                  setRejectNotes('');
                                }}
                              >
                                Reject
                              </Button>
                            </>
                          ) : (
                            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                              {r.review_notes || 'Processed'}
                            </Typography.Text>
                          )}
                        </Space>
                      ),
                    },
                  ]}
                />
              </AnimatedCard>
            ),
          },
          {
            key: 'programs',
            label: `Programs & Courses (${programs.length})`,
            children: (
              <AnimatedCard>
                <Table
                  rowKey="id"
                  loading={programsQuery.isLoading}
                  dataSource={programs}
                  columns={[
                    {
                      title: 'Program',
                      render: (_: any, p: any) => (
                        <div>
                          <div style={{ fontWeight: 600, color: '#021D6E', marginBottom: 4 }}>{p.name}</div>
                          <Tag
                            style={{
                              borderRadius: 6,
                              margin: 0,
                              background: p.program_mode === 'general_training' ? '#ecfeff' : '#EEF3FF',
                              color: p.program_mode === 'general_training' ? '#0e7490' : '#032DA1',
                              border: 'none',
                              fontWeight: 600,
                              fontSize: 11,
                            }}
                          >
                            {p.program_mode.replace(/_/g, ' ').toUpperCase()}
                          </Tag>
                        </div>
                      ),
                    },
                    {
                      title: 'Duration',
                      render: (_: any, p: any) => (
                        <span style={{ whiteSpace: 'nowrap' }}>
                          {p.duration_value} {p.duration_unit}
                        </span>
                      ),
                    },
                    {
                      title: 'Fee (NPR)',
                      dataIndex: 'fee_amount',
                      render: (f: number) => (
                        <span style={{ whiteSpace: 'nowrap' }}>
                          {f ? `NPR ${Number(f).toLocaleString()}` : '—'}
                        </span>
                      ),
                    },
                    {
                      title: 'Batches / Enrolled',
                      render: (_: any, p: any) => (
                        <span style={{ whiteSpace: 'nowrap' }}>
                          {(p.batches || []).length} {(p.batches || []).length === 1 ? 'batch' : 'batches'} •{' '}
                          <strong>{p.enrolled_count || 0}</strong> enrolled
                        </span>
                      ),
                    },
                    {
                      title: 'Action',
                      width: 340,
                      render: (_: any, p: any) => (
                        <Space size={6} style={{ whiteSpace: 'nowrap' }}>
                          <Button
                            size="small"
                            icon={<EyeOutlined />}
                            title="View Enrollment Breakdown"
                            onClick={() => setViewingProgram(p)}
                          />
                          <Button
                            size="small"
                            type="primary"
                            ghost
                            icon={<AppstoreOutlined />}
                            onClick={() => setCurriculumProgram(p)}
                          >
                            Phases &amp; Subjects
                          </Button>
                          <Button
                            size="small"
                            icon={<PlusOutlined />}
                            onClick={() => {
                              batchForm.resetFields();
                              batchForm.setFieldsValue({ program_id: p.id, shift: 'morning', status: 'open_for_admission' });
                              setBatchModalOpen(true);
                            }}
                          >
                            Batch
                          </Button>
                          <Button
                            size="small"
                            title="Edit Program"
                            icon={<EditOutlined />}
                            onClick={() => {
                              setEditingProgram(p);
                              setProgStep(0);
                              progForm.setFieldsValue({
                                code: p.code,
                                name: p.name,
                                program_mode: p.program_mode,
                                duration_value: p.duration_value,
                                duration_unit: p.duration_unit,
                                fee_amount: p.fee_amount,
                                ctevt_curriculum_code: p.ctevt_curriculum_code,
                                structure_type: p.structure_type || 'single',
                              });
                              setProgModalOpen(true);
                            }}
                          />
                          <Popconfirm
                            title="Delete program &amp; all its semesters, batches, and subjects?"
                            okText="Delete"
                            okButtonProps={{ danger: true }}
                            onConfirm={() => deleteProgramMutation.mutate(p.id)}
                          >
                            <Button
                              size="small"
                              danger
                              title="Delete Program"
                              icon={<DeleteOutlined />}
                              loading={deleteProgramMutation.isPending}
                            />
                          </Popconfirm>
                        </Space>
                      ),
                    },
                  ]}
                />
              </AnimatedCard>
            ),
          },
          {
            key: 'batches',
            label: `Batches & Intakes (${allBatches.length})`,
            children: (
              <AnimatedCard>
                <Table
                  rowKey="id"
                  dataSource={allBatches}
                  columns={[
                    { title: 'Batch Code', dataIndex: 'batch_code', render: (c: string) => <code>{c}</code> },
                    { title: 'Batch Name', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
                    { title: 'Program', dataIndex: 'program_name' },
                    { title: 'Shift', dataIndex: 'shift', render: (s: string) => <Tag>{s}</Tag> },
                    { title: 'Seats', dataIndex: 'seat_capacity', render: (c: number) => c || '—' },
                    { title: 'Status', dataIndex: 'status', render: (s: string) => <StatusBadge status={s} /> },
                  ]}
                />
              </AnimatedCard>
            ),
          },
        ]}
      />

      {/* New Admission Application Modal */}
      <Modal
        title="Submit Admission Application"
        open={appModalOpen}
        onCancel={() => setAppModalOpen(false)}
        afterClose={() => setAppStep(0)}
        width={760}
        footer={[
          <Button key="cancel" onClick={() => setAppModalOpen(false)}>
            Cancel
          </Button>,
          appStep > 0 ? (
            <Button key="prev" onClick={() => setAppStep((s) => Math.max(0, s - 1))}>
              Previous
            </Button>
          ) : null,
          appStep < 2 ? (
            <Button
              key="next"
              type="primary"
              onClick={async () => {
                try {
                  if (appStep === 0) {
                    await appForm.validateFields(['program_id', 'applicant_first_name', 'applicant_last_name']);
                  } else if (appStep === 1) {
                    await appForm.validateFields(['phone']);
                  }
                  setAppStep((s) => s + 1);
                } catch {
                  // inline validation
                }
              }}
            >
              Next
            </Button>
          ) : (
            <Button
              key="submit"
              type="primary"
              loading={createAppMutation.isPending}
              onClick={() => appForm.submit()}
            >
              Submit Application
            </Button>
          ),
        ].filter(Boolean)}
      >
        <Steps
          current={appStep}
          size="small"
          style={{ marginBottom: 20 }}
          items={[
            { title: 'Program & Applicant' },
            { title: 'Contact & Details' },
            { title: 'Guardian Info' },
          ]}
        />
        <Form form={appForm} layout="vertical" onFinish={(v) => createAppMutation.mutate(v)}>
          <div style={{ display: appStep === 0 ? 'block' : 'none' }}>
            <Row gutter={12}>
              <Col xs={24} md={12}>
                <Form.Item name="program_id" label="Program / Course" rules={[{ required: true }]}>
                  <Select
                    placeholder="Select program"
                    onChange={(v) => {
                      setSelectedProgramId(v);
                      setSelectedBatchId(undefined);
                      appForm.setFieldValue('batch_id', undefined);
                      appForm.setFieldValue('section_id', undefined);
                    }}
                    options={programs.map((p: any) => ({ value: p.id, label: p.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="batch_id" label="Batch / Intake">
                  <Select
                    allowClear
                    placeholder="Select batch"
                    onChange={(v) => {
                      setSelectedBatchId(v);
                      appForm.setFieldValue('section_id', undefined);
                    }}
                    options={(selectedProgram?.batches || []).map((b: any) => ({ value: b.id, label: b.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="section_id" label="Shift / Group (Optional)">
                  <Select
                    allowClear
                    placeholder="Assign shift/group immediately"
                    options={(sectionsQuery.data || [])
                      .filter((s: any) => (!selectedProgramId || s.program_id === selectedProgramId) && (!selectedBatchId || s.batch_id === selectedBatchId))
                      .map((s: any) => ({ value: s.id, label: `${s.name} (${s.shift})` }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item
                  name="auto_approve"
                  label="Approve & Enroll Immediately?"
                  valuePropName="checked"
                  initialValue={true}
                >
                  <Switch checkedChildren="Yes, Enroll Now" unCheckedChildren="Pending Review" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="applicant_first_name" label="First Name" rules={[{ required: true }]}>
                  <Input placeholder="e.g. Sita" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="applicant_middle_name" label="Middle Name">
                  <Input placeholder="Optional" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="applicant_last_name" label="Last Name" rules={[{ required: true }]}>
                  <Input placeholder="e.g. Gurung" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <div style={{ display: appStep === 1 ? 'block' : 'none' }}>
            <Row gutter={12}>
              <Col xs={24} md={12}>
                <Form.Item name="phone" label="Phone Number" rules={[{ required: true }]}>
                  <Input placeholder="+977-98XXXXXXXX" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="email" label="Email">
                  <Input placeholder="applicant@email.com" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="dob_dual" label="DOB (AD & BS Auto-Sync)">
                  <DualDatePicker />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="address_text" label="Address">
                  <Input placeholder="e.g. Pokhara-10, Kaski" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="iemis_id" label="IEMIS ID (Optional)">
                  <Input placeholder="00123456" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="see_symbol_number" label="SEE Symbol No.">
                  <Input placeholder="0123456A" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <div style={{ display: appStep === 2 ? 'block' : 'none' }}>
            <Row gutter={12}>
              <Col xs={24} md={10}>
                <Form.Item name="guardian_name" label="Guardian Name">
                  <Input placeholder="e.g. Ram Gurung" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="guardian_phone" label="Guardian Phone">
                  <Input placeholder="+977-98XXXXXXXX" />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="guardian_relationship" label="Relationship" initialValue="father">
                  <Select
                    options={[
                      { value: 'father', label: 'Father' },
                      { value: 'mother', label: 'Mother' },
                      { value: 'guardian', label: 'Guardian' },
                    ]}
                  />
                </Form.Item>
              </Col>
            </Row>
          </div>
        </Form>
      </Modal>

      {/* Reject Modal */}
      <Modal
        title={`Reject Application: ${rejectTarget?.application_number || ''}`}
        open={Boolean(rejectTarget)}
        onCancel={() => setRejectTarget(null)}
        onOk={() => rejectTarget && rejectMutation.mutate({ id: rejectTarget.id, notes: rejectNotes || 'Incomplete documents' })}
        confirmLoading={rejectMutation.isPending}
      >
        <Input.TextArea
          rows={3}
          placeholder="Enter reason for rejection..."
          value={rejectNotes}
          onChange={(e) => setRejectNotes(e.target.value)}
        />
      </Modal>

      {/* Create / Edit Program Modal */}
      <Modal
        title={editingProgram ? `Edit Program: ${editingProgram.code}` : 'Add Program / Course'}
        open={progModalOpen}
        onCancel={() => {
          setProgModalOpen(false);
          setEditingProgram(null);
        }}
        afterClose={() => setProgStep(0)}
        width={700}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setProgModalOpen(false);
              setEditingProgram(null);
            }}
          >
            Cancel
          </Button>,
          !editingProgram && progStep > 0 ? (
            <Button key="prev" onClick={() => setProgStep(0)}>
              Previous
            </Button>
          ) : null,
          !editingProgram && progStep === 0 ? (
            <Button
              key="next"
              type="primary"
              onClick={async () => {
                try {
                  await progForm.validateFields(['name', 'program_mode', 'duration_value', 'duration_unit']);
                  const durVal = Number(progForm.getFieldValue('duration_value') || 0);
                  const durUnit = progForm.getFieldValue('duration_unit');
                  const semMonths = Number(progForm.getFieldValue('semester_duration_months') || 6);
                  if (durUnit === 'years' && durVal > 0 && semMonths > 0) {
                    const suggested = Math.min(12, Math.max(1, Math.round((durVal * 12) / semMonths)));
                    progForm.setFieldValue('semester_count', suggested);
                  } else if (durUnit === 'semesters' && durVal > 0) {
                    progForm.setFieldValue('semester_count', Math.min(12, durVal));
                  }
                  setProgStep(1);
                } catch {
                  // inline validation
                }
              }}
            >
              Next
            </Button>
          ) : (
            <Button
              key="submit"
              type="primary"
              loading={createProgramMutation.isPending}
              onClick={() => progForm.submit()}
            >
              {editingProgram ? 'Save Changes' : 'Create Program'}
            </Button>
          ),
        ].filter(Boolean)}
      >
        {!editingProgram && (
          <Steps
            current={progStep}
            size="small"
            style={{ marginBottom: 20 }}
            items={[
              { title: 'Program Details' },
              { title: 'Structure & Semesters' },
            ]}
          />
        )}
        <Form
          form={progForm}
          layout="vertical"
          onFinish={(v) => {
            if (!editingProgram && durationMismatch) {
              Modal.confirm({
                title: 'Program Duration & Semester Mismatch',
                content: (
                  <div>
                    <p style={{ marginBottom: 8 }}>{durationMismatch.message}</p>
                    <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>
                      Would you like to go back and adjust the duration/semesters, or create the program anyway?
                    </p>
                  </div>
                ),
                okText: 'Create Anyway',
                cancelText: 'Go Back & Adjust',
                onOk: () => createProgramMutation.mutate(v),
              });
              return;
            }
            createProgramMutation.mutate(v);
          }}
        >
          <div style={{ display: progStep === 0 ? 'block' : 'none' }}>
            <Row gutter={12}>
              <Col xs={24} md={8}>
                <Form.Item name="academic_session_id" label="Academic Year (Optional)">
                  <Select
                    allowClear
                    placeholder="Select Academic Year"
                    options={(sessionsQuery.data || []).map((s: any) => ({ value: s.id, label: s.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={16}>
                <Form.Item name="name" label="Program Name" rules={[{ required: true }]}>
                  <Input placeholder="e.g. Pre-Diploma in Electrical Engineering" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="program_mode" label="Program Profile" rules={[{ required: true }]}>
                  <Select
                    options={[
                      { value: 'general_training', label: 'General Private Training' },
                      { value: 'ctevt_diploma', label: 'CTEVT Diploma' },
                      { value: 'ctevt_tslc', label: 'CTEVT TSLC / Pre-Diploma' },
                      { value: 'academic', label: 'Academic' },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="duration_value" label="Duration" rules={[{ required: true }]}>
                  <InputNumber min={1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="duration_unit" label="Unit" rules={[{ required: true }]}>
                  <Select
                    options={[
                      { value: 'hours', label: 'Hours' },
                      { value: 'weeks', label: 'Weeks' },
                      { value: 'months', label: 'Months' },
                      { value: 'years', label: 'Years' },
                      { value: 'semesters', label: 'Semesters' },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="fee_amount" label="Standard Fee (NPR)">
                  <InputNumber min={0} style={{ width: '100%' }} placeholder="35000" />
                </Form.Item>
              </Col>
              {watchedProgMode !== 'general_training' && (
                <Col xs={24} md={12}>
                  <Form.Item name="ctevt_curriculum_code" label="CTEVT Curriculum Code">
                    <Input placeholder="e.g. CTEVT-EE-2079" />
                  </Form.Item>
                </Col>
              )}
            </Row>
          </div>

          <div style={{ display: progStep === 1 ? 'block' : 'none' }}>
            <Row gutter={12}>
              <Col xs={24} md={14}>
                <Form.Item name="structure_type" label="Academic Structure" initialValue="semester">
                  <Radio.Group
                    optionType="button"
                    buttonStyle="solid"
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'single') {
                        progForm.setFieldValue('auto_generate_semesters', false);
                      } else {
                        progForm.setFieldValue('auto_generate_semesters', true);
                        progForm.setFieldValue('semester_prefix', val === 'phase' ? 'Term / Year' : 'Semester');
                      }
                    }}
                    options={[
                      { value: 'semester', label: 'Semester' },
                      { value: 'phase', label: 'Annual / Term' },
                      { value: 'single', label: 'Course-based' },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={10}>
                <Form.Item
                  name="auto_generate_semesters"
                  label="Auto-Create Semesters / Phases Now?"
                  valuePropName="checked"
                  initialValue={true}
                >
                  <Switch checkedChildren="Yes, Auto-Create" unCheckedChildren="No, Manual Later" />
                </Form.Item>
              </Col>
            </Row>

            {watchedAutoGen && (
              <>
                <Row gutter={12}>
                  <Col xs={24} md={8}>
                    <Form.Item
                      name="semester_count"
                      label="How Many?"
                      initialValue={2}
                      rules={[{ required: true, message: 'Enter count (1–12)' }]}
                    >
                      <InputNumber min={1} max={12} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={8}>
                    <Form.Item name="semester_prefix" label="Label Name" initialValue="Semester">
                      <Input placeholder="Semester / Phase / Year" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={8}>
                    <Form.Item name="semester_duration_months" label="Months Each" initialValue={6}>
                      <InputNumber min={1} max={24} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>

                {watchedSemCount > 0 && (
                  <div
                    style={{
                      padding: '12px 16px',
                      borderRadius: 10,
                      background: '#EEF3FF',
                      border: '1px solid #dcd8ec',
                      fontSize: 13,
                      color: '#021D6E',
                    }}
                  >
                    <strong style={{ color: '#032DA1' }}>Auto-Create Preview:</strong>{' '}
                    {Array.from({ length: Math.min(watchedSemCount, 12) }, (_, idx) => `${watchedSemPrefix} ${idx + 1}`).join(', ')}
                    {' '}({formatMonthsLabel(watchedSemCount * watchedSemMonths)} total)
                  </div>
                )}

                {durationMismatch && (
                  <Alert
                    type="warning"
                    showIcon
                    style={{ marginTop: 12, borderRadius: 10 }}
                    message="Duration Mismatch Detected"
                    description={
                      <div>
                        <div style={{ marginBottom: 8 }}>{durationMismatch.message}</div>
                        <Space wrap size="small">
                          {durationMismatch.suggestedCount && (
                            <Button
                              size="small"
                              type="primary"
                              ghost
                              onClick={() => progForm.setFieldValue('semester_count', durationMismatch.suggestedCount)}
                            >
                              Adjust to {durationMismatch.suggestedCount} {watchedSemPrefix}s
                            </Button>
                          )}
                          {(watchedDurationUnit === 'years' || watchedDurationUnit === 'months') && (
                            <Button
                              size="small"
                              onClick={() => {
                                if (durationMismatch.termTotalMonths % 12 === 0) {
                                  progForm.setFieldsValue({
                                    duration_unit: 'years',
                                    duration_value: durationMismatch.termTotalMonths / 12,
                                  });
                                } else {
                                  progForm.setFieldsValue({
                                    duration_unit: 'months',
                                    duration_value: durationMismatch.termTotalMonths,
                                  });
                                }
                              }}
                            >
                              Update Program to {formatMonthsLabel(durationMismatch.termTotalMonths)}
                            </Button>
                          )}
                        </Space>
                      </div>
                    }
                  />
                )}
              </>
            )}
          </div>
        </Form>
      </Modal>

      {/* Create Batch Modal */}
      <Modal
        title="Add Batch / Intake"
        open={batchModalOpen}
        onCancel={() => setBatchModalOpen(false)}
        onOk={() => batchForm.submit()}
        confirmLoading={createBatchMutation.isPending}
      >
        <Form form={batchForm} layout="vertical" onFinish={(v) => createBatchMutation.mutate(v)}>
          <Form.Item name="program_id" label="Program" rules={[{ required: true }]}>
            <Select options={programs.map((p: any) => ({ value: p.id, label: `${p.code} — ${p.name}` }))} />
          </Form.Item>
          <Form.Item name="batch_code" label="Batch Code" rules={[{ required: true }]}>
            <Input placeholder="e.g. WD-BOOT-2082-E" />
          </Form.Item>
          <Form.Item name="name" label="Batch Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. 2082 Evening Cohort" />
          </Form.Item>
          <Row gutter={12}>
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
                <InputNumber min={1} style={{ width: '100%' }} placeholder="40" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
      <CourseCurriculumDrawer
        program={curriculumProgram}
        open={Boolean(curriculumProgram)}
        onClose={() => setCurriculumProgram(null)}
      />

      <Drawer
        title="Program Enrollment Breakdown"
        open={Boolean(viewingProgram)}
        onClose={() => setViewingProgram(null)}
        width={760}
      >
        {viewingProgram && (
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
                    <Tag color="blue" style={{ margin: 0 }}>{viewingProgram.code}</Tag>
                    <Tag color="cyan" style={{ margin: 0 }}>{String(viewingProgram.program_mode || '').replace(/_/g, ' ').toUpperCase()}</Tag>
                  </Space>
                  <Typography.Title level={4} style={{ color: '#FFFFFF', margin: '8px 0 4px' }}>
                    {viewingProgram.name}
                  </Typography.Title>
                  <Typography.Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 13 }}>
                    {viewingProgram.duration_value} {viewingProgram.duration_unit} • {(viewingProgram.batches || []).length} Batches • {(viewingProgram.sections || []).length} Shifts / Groups
                  </Typography.Text>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>TOTAL ENROLLED</div>
                  <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>{viewingProgram.enrolled_count || 0}</div>
                </div>
              </div>
            </div>

            {(viewingProgram.batches || []).length > 0 && (
              <div>
                <Typography.Title level={5} style={{ margin: '0 0 8px', color: '#021D6E' }}>
                  Batch-wise Enrollment ({viewingProgram.batches.length})
                </Typography.Title>
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={viewingProgram.batches}
                  columns={[
                    { title: 'Batch', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
                    { title: 'Code', dataIndex: 'batch_code', render: (c: string) => <code>{c}</code> },
                    { title: 'Shift', dataIndex: 'shift', render: (s: string) => <Tag color="blue">{s || '—'}</Tag> },
                    {
                      title: 'Enrolled / Capacity',
                      render: (_: any, b: any) => (
                        <strong>
                          {b.enrolled_count || 0}
                          {b.seat_capacity ? ` / ${b.seat_capacity}` : ''}
                        </strong>
                      ),
                    },
                    { title: 'Status', dataIndex: 'status', render: (st: string) => <StatusBadge status={st} /> },
                  ]}
                />
              </div>
            )}

            {(viewingProgram.sections || []).length > 0 && (
              <div>
                <Typography.Title level={5} style={{ margin: '0 0 8px', color: '#021D6E' }}>
                  Shift &amp; Group-wise Enrollment ({viewingProgram.sections.length})
                </Typography.Title>
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={viewingProgram.sections}
                  columns={[
                    { title: 'Group / Section', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
                    { title: 'Shift', dataIndex: 'shift', render: (s: string) => <Tag color="purple">{s}</Tag> },
                    { title: 'Batch', dataIndex: 'batch_name', render: (b: string) => b || '—' },
                    { title: 'Time Slot', dataIndex: 'time_slot', render: (t: string) => t || '—' },
                    {
                      title: 'Enrolled / Capacity',
                      render: (_: any, s: any) => (
                        <strong>
                          {s.enrolled_count || 0}
                          {s.capacity ? ` / ${s.capacity}` : ''}
                        </strong>
                      ),
                    },
                  ]}
                />
              </div>
            )}

            {(viewingProgram.students || []).length > 0 && (
              <div>
                <Typography.Title level={5} style={{ margin: '0 0 8px', color: '#021D6E' }}>
                  Enrolled Students ({viewingProgram.students.length})
                </Typography.Title>
                <EnrolledStudentsTable
                  students={viewingProgram.students}
                  rowKey="enrollment_id"
                  onBeforeNavigate={() => setViewingProgram(null)}
                />
              </div>
            )}

            {(viewingProgram.batches || []).length === 0 && (viewingProgram.sections || []).length === 0 && (viewingProgram.students || []).length === 0 && (
              <Empty description="No batches, shift groups, or enrolled students for this program yet." />
            )}
          </div>
        )}
      </Drawer>

      <Drawer
        title={viewTarget ? `Application ${viewTarget.application_number}` : 'Application Details'}
        open={Boolean(viewTarget)}
        onClose={() => setViewTarget(null)}
        width={740}
      >
        {viewTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                padding: '16px 20px',
                borderRadius: 12,
                background: 'linear-gradient(135deg, #EEF3FF 0%, #ffffff 100%)',
                border: '1px solid #D5DFF2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <Space size={8} align="center">
                  <Typography.Title level={5} style={{ margin: 0, color: '#021D6E' }}>
                    {[viewTarget.applicant_first_name, viewTarget.applicant_middle_name, viewTarget.applicant_last_name]
                      .filter(Boolean)
                      .join(' ')}
                  </Typography.Title>
                  <StatusBadge status={viewTarget.status} />
                </Space>
                <div style={{ fontSize: 12.5, color: '#6b6b85', marginTop: 2 }}>
                  Application #{viewTarget.application_number}
                  {viewTarget.confirmed_student_number ? ` • Enrolled Student #${viewTarget.confirmed_student_number}` : ''}
                </div>
              </div>
              {['submitted', 'under_review', 'draft'].includes(viewTarget.status) && (
                <Space>
                  <Popconfirm
                    title="Approve application & generate Student Profile?"
                    onConfirm={() => {
                      approveMutation.mutate(viewTarget.id);
                      setViewTarget(null);
                    }}
                  >
                    <Button size="small" type="primary" icon={<CheckCircleOutlined />}>
                      Approve &amp; Enroll
                    </Button>
                  </Popconfirm>
                  <Button
                    size="small"
                    danger
                    icon={<CloseCircleOutlined />}
                    onClick={() => {
                      setRejectTarget(viewTarget);
                      setRejectNotes('');
                      setViewTarget(null);
                    }}
                  >
                    Reject
                  </Button>
                </Space>
              )}
            </div>

            <AnimatedCard size="small" title="Program & Intake">
              <Descriptions bordered size="small" column={2}>
                <Descriptions.Item label="Program">{viewTarget.program_name || '—'}</Descriptions.Item>
                <Descriptions.Item label="Mode">
                  <Tag color={viewTarget.program_mode === 'general_training' ? 'cyan' : 'purple'}>
                    {viewTarget.program_mode === 'general_training' ? 'General' : 'CTEVT'}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="Batch / Intake">{viewTarget.batch_name || 'Not assigned'}</Descriptions.Item>
                <Descriptions.Item label="Applied (BS)">{viewTarget.applied_at_bs || '—'}</Descriptions.Item>
              </Descriptions>
            </AnimatedCard>

            <AnimatedCard size="small" title="Applicant & Contact">
              <Descriptions bordered size="small" column={2}>
                <Descriptions.Item label="Phone">{viewTarget.phone || '—'}</Descriptions.Item>
                <Descriptions.Item label="Email">{viewTarget.email || '—'}</Descriptions.Item>
                <Descriptions.Item label="DOB (BS / AD)">
                  {viewTarget.dob_bs ? `${viewTarget.dob_bs} BS` : '—'} / {viewTarget.dob_ad || '—'}
                </Descriptions.Item>
                <Descriptions.Item label="Address">{viewTarget.address_text || '—'}</Descriptions.Item>
                <Descriptions.Item label="IEMIS ID">{viewTarget.iemis_id || '—'}</Descriptions.Item>
                <Descriptions.Item label="SEE Symbol No.">{viewTarget.see_symbol_number || '—'}</Descriptions.Item>
              </Descriptions>
            </AnimatedCard>

            <AnimatedCard size="small" title="Guardian & Review">
              <Descriptions bordered size="small" column={2}>
                <Descriptions.Item label="Guardian Name">{viewTarget.guardian_name || '—'}</Descriptions.Item>
                <Descriptions.Item label="Guardian Phone">{viewTarget.guardian_phone || '—'}</Descriptions.Item>
                <Descriptions.Item label="Relationship">{viewTarget.guardian_relationship || '—'}</Descriptions.Item>
                <Descriptions.Item label="Review Notes">{viewTarget.review_notes || '—'}</Descriptions.Item>
              </Descriptions>
            </AnimatedCard>
          </div>
        )}
      </Drawer>
    </AnimatedPage>
  );
};
