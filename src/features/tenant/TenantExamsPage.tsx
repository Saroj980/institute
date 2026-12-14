import React, { useEffect, useState } from 'react';
import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  SaveOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Descriptions,
  Divider,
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
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, StatusBadge, notify } from '../../widgets';
import { ExcelMarksEntrySheet } from './ExcelMarksEntrySheet';
import { TenantComponentMarksWorkspace } from './TenantComponentMarksWorkspace';
import { TenantExamOperationsDrawer } from './TenantExamOperationsDrawer';

interface Props {
  defaultTab?: 'exams' | 'marks' | 'scales';
  dedicated?: boolean;
}

const EXAM_HEADERS: Record<string, { title: string; subtitle: string }> = {
  exams: { title: 'Exam Schedules', subtitle: 'Create exams, configure subject Full/Pass marks, and publish results.' },
  marks: { title: 'Marks Entry & Grade Sheets', subtitle: 'Enter Theory/Practical marks with automatic CDC 2078 / Percentage grading & mPDF Grade Sheets.' },
  scales: { title: 'Nepal Grading Scales', subtitle: 'Configure CDC 2078 Letter Grading (4.0 GPA), Percentage/Division, and CTEVT scales.' },
};

export const TenantExamsPage: React.FC<Props> = ({ defaultTab = 'exams', dedicated = true }) => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'exams' | 'marks' | 'scales'>(defaultTab);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<any | null>(null);
  const [codeTouched, setCodeTouched] = useState(false);
  const [scaleModalOpen, setScaleModalOpen] = useState(false);
  const [editingScale, setEditingScale] = useState<any | null>(null);
  const [subjectsDrawerExamId, setSubjectsDrawerExamId] = useState<number | null>(null);
  const [operationsExam, setOperationsExam] = useState<any | null>(null);
  const [viewingExam, setViewingExam] = useState<any | null>(null);
  const [subjectEdits, setSubjectEdits] = useState<Record<number, { theory_full_marks: number; theory_pass_marks: number; practical_full_marks: number; practical_pass_marks: number }>>({});
  const [selectedExamId, setSelectedExamId] = useState<number | undefined>();
  const [newExamTypeName, setNewExamTypeName] = useState('');
  const [examForm] = Form.useForm();
  const [scaleForm] = Form.useForm();
  const [addSubjectForm] = Form.useForm();

  const scalesQuery = useQuery({
    queryKey: ['tenant-grading-scales'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams/grading-scales')).data.data,
  });

  const examsQuery = useQuery({
    queryKey: ['tenant-exams'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams')).data.data,
  });

  const coursesQuery = useQuery({
    queryKey: ['tenant-courses'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/courses')).data.data,
  });

  const examTypesQuery = useQuery({
    queryKey: ['tenant-exam-types'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams/types')).data.data,
  });

  const createExamTypeMutation = useMutation({
    mutationFn: async (name: string) => (await tenantClient.post('/tenant/exams/types', { name })).data,
    onSuccess: (res: any) => {
      notify.fromApiResponse(res);
      setNewExamTypeName('');
      queryClient.invalidateQueries({ queryKey: ['tenant-exam-types'] });
      if (res?.data?.code) {
        examForm.setFieldValue('exam_type', res.data.code);
      }
    },
    onError: (err: any) => notify.error('Exam Type Error', err?.response?.data?.message || 'Unable to add exam type'),
  });

  const deleteExamTypeMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/exams/types/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-exam-types'] });
    },
    onError: (err: any) => notify.error('Delete Failed', err?.response?.data?.message || 'Unable to remove exam type'),
  });

  const examTypes = examTypesQuery.data || [
    { id: 0, code: 'internal', name: 'Internal', is_system: true },
    { id: 0, code: 'terminal', name: 'Terminal', is_system: true },
    { id: 0, code: 'pre_board', name: 'Pre-Board', is_system: true },
    { id: 0, code: 'final', name: 'Final', is_system: true },
    { id: 0, code: 'practical', name: 'Practical', is_system: true },
    { id: 0, code: 'ctevt_assessment', name: 'CTEVT Assessment', is_system: true },
  ];

  const exams = examsQuery.data || [];
  const selectedExam = exams.find((e: any) => e.id === selectedExamId) || exams[0];
  const drawerExam = exams.find((e: any) => e.id === subjectsDrawerExamId) || null;

  useEffect(() => {
    if (drawerExam?.subjects) {
      const next: Record<number, { theory_full_marks: number; theory_pass_marks: number; practical_full_marks: number; practical_pass_marks: number }> = {};
      drawerExam.subjects.forEach((s: any) => {
        next[s.id] = {
          theory_full_marks: Number(s.theory_full_marks),
          theory_pass_marks: Number(s.theory_pass_marks),
          practical_full_marks: Number(s.practical_full_marks),
          practical_pass_marks: Number(s.practical_pass_marks),
        };
      });
      setSubjectEdits(next);
    }
  }, [drawerExam]);

  useEffect(() => {
    if (!selectedExamId && exams.length > 0) {
      setSelectedExamId(exams[0].id);
    }
  }, [exams, selectedExamId]);

  const createExamMutation = useMutation({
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
      if (editingExam) {
        return (await tenantClient.put(`/tenant/exams/${editingExam.id}`, payload)).data;
      }
      return (await tenantClient.post('/tenant/exams', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setExamModalOpen(false);
      setEditingExam(null);
      examForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-exams'] });
    },
    onError: (err: any) => notify.error('Exam Error', err?.response?.data?.message || 'Unable to save exam'),
  });

  const deleteExamMutation = useMutation({
    mutationFn: async (examId: number) => (await tenantClient.delete(`/tenant/exams/${examId}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-exams'] });
    },
    onError: (err: any) => notify.error('Delete Failed', err?.response?.data?.message || 'Unable to delete exam'),
  });

  const saveScaleMutation = useMutation({
    mutationFn: async (vals: any) => {
      if (editingScale) {
        return (await tenantClient.put(`/tenant/exams/grading-scales/${editingScale.id}`, vals)).data;
      }
      return (await tenantClient.post('/tenant/exams/grading-scales', vals)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setScaleModalOpen(false);
      setEditingScale(null);
      scaleForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-grading-scales'] });
    },
    onError: (err: any) => notify.error('Scale Error', err?.response?.data?.message || 'Unable to save grading scale'),
  });

  const deleteScaleMutation = useMutation({
    mutationFn: async (scaleId: number) => (await tenantClient.delete(`/tenant/exams/grading-scales/${scaleId}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-grading-scales'] });
    },
    onError: (err: any) => notify.error('Delete Failed', err?.response?.data?.message || 'Unable to delete grading scale'),
  });

  const updateSubjectMutation = useMutation({
    mutationFn: async ({ examId, subjectId, payload }: { examId: number; subjectId: number; payload: any }) =>
      (await tenantClient.put(`/tenant/exams/${examId}/subjects/${subjectId}`, payload)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-exams'] });
    },
    onError: (err: any) => notify.error('Subject Error', err?.response?.data?.message || 'Unable to update subject'),
  });

  const addSubjectMutation = useMutation({
    mutationFn: async ({ examId, payload }: { examId: number; payload: any }) =>
      (await tenantClient.post(`/tenant/exams/${examId}/subjects`, payload)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      addSubjectForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-exams'] });
    },
    onError: (err: any) => notify.error('Add Subject Error', err?.response?.data?.message || 'Unable to add subject'),
  });

  const deleteSubjectMutation = useMutation({
    mutationFn: async ({ examId, subjectId }: { examId: number; subjectId: number }) =>
      (await tenantClient.delete(`/tenant/exams/${examId}/subjects/${subjectId}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-exams'] });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async (examId: number) => (await tenantClient.post(`/tenant/exams/${examId}/publish`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-exams'] });
    },
  });

  const setDefaultScaleMutation = useMutation({
    mutationFn: async (scaleId: number) =>
      (await tenantClient.post(`/tenant/exams/grading-scales/${scaleId}/set-default`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-grading-scales'] });
    },
    onError: (err: any) => notify.error('Update Failed', err?.response?.data?.message || 'Unable to set default scale'),
  });

  const openMarksheetPdf = async (studentProfileId: number, examIdOverride?: number) => {
    const targetExamId = examIdOverride || selectedExam?.id;
    if (!targetExamId) return;
    try {
      const res = await tenantClient.get<{ url: string }>(
        `/tenant/exams/${targetExamId}/students/${studentProfileId}/pdf-url`
      );
      window.open(res.data.url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      notify.error('PDF Error', err?.response?.data?.message || 'Unable to generate marksheet PDF');
    }
  };

  const scales = scalesQuery.data || [];

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {EXAM_HEADERS[activeTab]?.title || 'Examinations & Results'}
          </Typography.Title>
          <Typography.Text type="secondary">
            {EXAM_HEADERS[activeTab]?.subtitle || 'NEB/CDC 4.0 GPA Letter Grading & Percentage Division with mPDF Grade Sheets.'}
          </Typography.Text>
        </div>

        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setEditingExam(null);
            setCodeTouched(false);
            examForm.resetFields();
            examForm.setFieldsValue({
              exam_type: 'terminal',
              status: 'scheduled',
              is_master: true,
            });
            setExamModalOpen(true);
          }}
        >
          Create Exam
        </Button>
      </div>

      <Tabs
        activeKey={activeTab}
        renderTabBar={dedicated ? () => <></> : undefined}
        onChange={(k) => setActiveTab(k as 'exams' | 'marks' | 'scales')}
        items={[
          {
            key: 'exams',
            label: `Exams & Schedules (${exams.length})`,
            children: (
              <AnimatedCard>
                <Table
                  rowKey="id"
                  loading={examsQuery.isLoading}
                  dataSource={exams}
                  locale={{ emptyText: <Empty description="No exams scheduled yet." /> }}
                  columns={[
                    {
                      title: 'Exam',
                      render: (_: any, e: any) => (
                        <div>
                          <strong>{e.name}</strong> <Tag>{e.exam_type.toUpperCase()}</Tag>
                          <div style={{ fontSize: 12, color: '#64748B' }}>
                            <code>{e.code}</code> • {e.program_name}
                            {e.semester_name ? ` • ${e.semester_name}` : ''}
                          </div>
                        </div>
                      ),
                    },
                    {
                      title: 'Grading System',
                      render: (_: any, e: any) => (
                        <Space direction="vertical" size={2}>
                          <Tag color="purple">{e.grading_scale_code}</Tag>
                          <Tag color={e.evaluation_mode === 'percentage' ? 'blue' : 'geekblue'}>
                            {e.evaluation_mode === 'percentage' ? 'Percentage Mode' : 'CDC 2078 Grade Mode'}
                          </Tag>
                        </Space>
                      ),
                    },
                    {
                      title: 'Subjects',
                      render: (_: any, e: any) => `${(e.subjects || []).length} subjects`,
                    },
                    {
                      title: 'Status',
                      dataIndex: 'status',
                      render: (s: string) => <StatusBadge status={s} />,
                    },
                    {
                      title: 'Actions',
                      render: (_: any, e: any) => (
                        <Space wrap>
                          <Button
                            size="small"
                            icon={<EyeOutlined />}
                            title="View details"
                            onClick={() => setViewingExam(e)}
                          />
                          <Button
                            size="small"
                            onClick={() => {
                              setSelectedExamId(e.id);
                              setActiveTab('marks');
                            }}
                          >
                            Enter Marks
                          </Button>
                          <Button
                            size="small"
                            type="primary"
                            ghost
                            icon={<SettingOutlined />}
                            onClick={() => setOperationsExam(e)}
                          >
                            Operations
                          </Button>
                          <Button
                            size="small"
                            icon={<SettingOutlined />}
                            onClick={() => setSubjectsDrawerExamId(e.id)}
                          >
                            Subjects
                          </Button>
                          <Button
                            size="small"
                            icon={<EditOutlined />}
                            onClick={() => {
                              setEditingExam(e);
                              examForm.setFieldsValue({
                                ...e,
                                start_dual: { ad: e.start_date_ad, bs: e.start_date_bs },
                              });
                              setExamModalOpen(true);
                            }}
                          />
                          {e.status !== 'published' && (
                            <Popconfirm title="Publish results for this exam?" onConfirm={() => publishMutation.mutate(e.id)}>
                              <Button size="small" type="primary" icon={<CheckCircleOutlined />}>
                                Publish
                              </Button>
                            </Popconfirm>
                          )}
                          <Popconfirm title="Delete this exam & marks?" onConfirm={() => deleteExamMutation.mutate(e.id)}>
                            <Button size="small" danger icon={<DeleteOutlined />} />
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
            key: 'marks',
            label: 'Marks Entry & Grade Sheet',
            children: (
              <Tabs
                defaultActiveKey="quick-sheet"
                items={[
                  {
                    key: 'quick-sheet',
                    label: 'Excel Marks Entry (Theory / Practical)',
                    children: (
                      <ExcelMarksEntrySheet
                        exams={exams}
                        onDownloadMarksheetPdf={(examId, studentProfileId) => openMarksheetPdf(studentProfileId, examId)}
                      />
                    ),
                  },
                  {
                    key: 'component-marks',
                    label: 'Component-Wise Marks & Approval',
                    children: (
                      <AnimatedCard title="Component-Wise Marks Entry & 3-Stage Approval">
                        <TenantComponentMarksWorkspace
                          exams={exams}
                          selectedExamId={selectedExam?.id}
                          onSelectExam={setSelectedExamId}
                        />
                      </AnimatedCard>
                    ),
                  },
                ]}
              />
            ),
          },
          {
            key: 'scales',
            label: 'Nepal Grading Scales',
            children: (
              <div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      setEditingScale(null);
                      scaleForm.setFieldsValue({
                        system_type: 'gpa_4',
                        is_default: false,
                        rules: [
                          { grade_letter: 'A+', grade_point: 4.0, min_percent: 90, max_percent: 100, division_label: 'Outstanding', is_passing: true },
                          { grade_letter: 'NG', grade_point: 0.0, min_percent: 0, max_percent: 34.99, division_label: 'Not Graded', is_passing: false },
                        ],
                      });
                      setScaleModalOpen(true);
                    }}
                  >
                    New Grading Scale
                  </Button>
                </div>
                <Row gutter={[16, 16]}>
                  {scales.map((scale: any) => (
                    <Col xs={24} lg={12} key={scale.id}>
                      <AnimatedCard
                        title={
                          <Space wrap>
                            <span>{scale.name}</span>
                            <Tag color={scale.system_type === 'gpa_4' ? 'geekblue' : 'blue'}>
                              {scale.system_type === 'gpa_4' ? 'Letter Grade (CDC 2078)' : 'Percentage / Division'}
                            </Tag>
                            {Boolean(scale.is_default) && <Tag color="green">Default</Tag>}
                          </Space>
                        }
                        extra={
                          <Space size="small">
                            <Button
                              size="small"
                              icon={<EditOutlined />}
                              onClick={() => {
                                setEditingScale(scale);
                                scaleForm.setFieldsValue({
                                  code: scale.code,
                                  name: scale.name,
                                  system_type: scale.system_type,
                                  is_active: Boolean(scale.is_active),
                                  rules: (scale.rules || []).map((r: any) => ({
                                    grade_letter: r.grade_letter,
                                    grade_point: Number(r.grade_point),
                                    min_percent: Number(r.min_percent),
                                    max_percent: Number(r.max_percent),
                                    division_label: r.division_label,
                                    is_passing: Boolean(r.is_passing),
                                  })),
                                });
                                setScaleModalOpen(true);
                              }}
                            >
                              Edit Rules
                            </Button>
                            {!scale.is_default && (
                              <>
                                <Button
                                  size="small"
                                  type="primary"
                                  ghost
                                  loading={setDefaultScaleMutation.isPending}
                                  onClick={() => setDefaultScaleMutation.mutate(scale.id)}
                                >
                                  Set Default
                                </Button>
                                <Popconfirm title="Delete this grading scale?" onConfirm={() => deleteScaleMutation.mutate(scale.id)}>
                                  <Button size="small" danger icon={<DeleteOutlined />} />
                                </Popconfirm>
                              </>
                            )}
                          </Space>
                        }
                      >
                        <Table
                          rowKey="id"
                          size="small"
                          pagination={false}
                          dataSource={scale.rules || []}
                          columns={[
                            { title: 'Grade', dataIndex: 'grade_letter', render: (g: string) => <strong>{g}</strong> },
                            { title: 'GPA', dataIndex: 'grade_point', render: (p: number) => Number(p).toFixed(2) },
                            { title: 'Range (%)', render: (_: any, r: any) => `${r.min_percent}% – ${r.max_percent}%` },
                            { title: 'Remark', dataIndex: 'division_label' },
                          ]}
                        />
                      </AnimatedCard>
                    </Col>
                  ))}
                </Row>
              </div>
            ),
          },
        ]}
      />

      <Modal
        title={editingExam ? `Edit Exam — ${editingExam.code}` : 'Create Exam (Master)'}
        open={examModalOpen}
        onCancel={() => {
          setExamModalOpen(false);
          setEditingExam(null);
          setCodeTouched(false);
        }}
        onOk={() => examForm.submit()}
        confirmLoading={createExamMutation.isPending}
        width={680}
      >
        <Form form={examForm} layout="vertical" onFinish={(v) => createExamMutation.mutate({ ...v, is_master: true })}>
          <Row gutter={16}>
            <Col xs={24} md={15}>
              <Form.Item name="name" label="Exam Name" rules={[{ required: true }]}>
                <Input
                  placeholder="e.g. First Terminal Examination"
                  onChange={(e) => {
                    if (!editingExam && !codeTouched) {
                      const autoCode = e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]+/g, '-')
                        .replace(/^-|-$/g, '')
                        .slice(0, 32);
                      examForm.setFieldValue('code', autoCode);
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={9}>
              <Form.Item name="code" label="Exam Code (Auto-generated)">
                <Input
                  disabled={Boolean(editingExam)}
                  placeholder="e.g. FIRST-TERMINAL"
                  onChange={() => setCodeTouched(true)}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="exam_type" label="Exam Type" initialValue="terminal">
                <Select
                  showSearch
                  optionFilterProp="label"
                  options={examTypes.map((t: any) => ({
                    value: t.code,
                    label: t.name,
                    is_system: t.is_system,
                    id: t.id,
                  }))}
                  optionRender={(option) => (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>{option.data.label}</span>
                      {!option.data.is_system && option.data.id > 0 && (
                        <Button
                          type="text"
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteExamTypeMutation.mutate(option.data.id);
                          }}
                        />
                      )}
                    </div>
                  )}
                  popupRender={(menu) => (
                    <>
                      {menu}
                      <Divider style={{ margin: '8px 0' }} />
                      <Space style={{ padding: '0 8px 6px', width: '100%' }}>
                        <Input
                          size="small"
                          placeholder="New exam type (e.g. Unit Test)"
                          value={newExamTypeName}
                          onChange={(e) => setNewExamTypeName(e.target.value)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter' && newExamTypeName.trim()) {
                              e.preventDefault();
                              createExamTypeMutation.mutate(newExamTypeName.trim());
                            }
                          }}
                        />
                        <Button
                          size="small"
                          type="primary"
                          icon={<PlusOutlined />}
                          loading={createExamTypeMutation.isPending}
                          onClick={() => {
                            if (newExamTypeName.trim()) {
                              createExamTypeMutation.mutate(newExamTypeName.trim());
                            }
                          }}
                        >
                          Add
                        </Button>
                      </Space>
                    </>
                  )}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="status" label="Status" initialValue="scheduled">
                <Select
                  options={[
                    { value: 'scheduled', label: 'Active / Scheduled' },
                    { value: 'draft', label: 'Draft' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title={editingScale ? `Edit Grading Scale — ${editingScale.code}` : 'Create Grading Scale'}
        open={scaleModalOpen}
        onCancel={() => {
          setScaleModalOpen(false);
          setEditingScale(null);
        }}
        onOk={() => scaleForm.submit()}
        confirmLoading={saveScaleMutation.isPending}
        width={780}
      >
        <Form form={scaleForm} layout="vertical" onFinish={(v) => saveScaleMutation.mutate(v)}>
          <Row gutter={12}>
            {!editingScale && (
              <Col span={6}>
                <Form.Item name="code" label="Scale Code" rules={[{ required: true }]}>
                  <Input placeholder="e.g. CUSTOM-GPA" />
                </Form.Item>
              </Col>
            )}
            <Col span={editingScale ? 14 : 10}>
              <Form.Item name="name" label="Scale Name" rules={[{ required: true }]}>
                <Input placeholder="e.g. Custom Institute Grading Scale" />
              </Form.Item>
            </Col>
            <Col span={editingScale ? 10 : 8}>
              <Form.Item name="system_type" label="System Type" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'gpa_4', label: 'Letter Grade (4.0 GPA)' },
                    { value: 'percentage', label: 'Percentage & Division' },
                    { value: 'ctevt', label: 'CTEVT Division' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.List name="rules">
            {(fields, { add, remove }) => (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <strong>Grade / Division Rules</strong>
                  <Button size="small" icon={<PlusOutlined />} onClick={() => add({ grade_letter: '', grade_point: 0, min_percent: 0, max_percent: 0, division_label: '', is_passing: true })}>
                    Add Rule
                  </Button>
                </div>
                {fields.map(({ key, name, ...rest }) => (
                  <Row gutter={8} key={key} align="middle" style={{ marginBottom: 6 }}>
                    <Col span={4}>
                      <Form.Item {...rest} name={[name, 'grade_letter']} style={{ marginBottom: 0 }} rules={[{ required: true }]}>
                        <Input placeholder="Grade" size="small" />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item {...rest} name={[name, 'grade_point']} style={{ marginBottom: 0 }} rules={[{ required: true }]}>
                        <InputNumber placeholder="GP" size="small" min={0} max={4} step={0.1} style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item {...rest} name={[name, 'min_percent']} style={{ marginBottom: 0 }} rules={[{ required: true }]}>
                        <InputNumber placeholder="Min %" size="small" min={0} max={100} style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item {...rest} name={[name, 'max_percent']} style={{ marginBottom: 0 }} rules={[{ required: true }]}>
                        <InputNumber placeholder="Max %" size="small" min={0} max={100} style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item {...rest} name={[name, 'division_label']} style={{ marginBottom: 0 }}>
                        <Input placeholder="Remark / Division" size="small" />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item {...rest} name={[name, 'is_passing']} valuePropName="checked" style={{ marginBottom: 0 }}>
                        <Switch size="small" checkedChildren="Pass" unCheckedChildren="Fail" />
                      </Form.Item>
                    </Col>
                    <Col span={2}>
                      <Button size="small" danger icon={<DeleteOutlined />} onClick={() => remove(name)} disabled={fields.length <= 2} />
                    </Col>
                  </Row>
                ))}
              </div>
            )}
          </Form.List>
        </Form>
      </Modal>

      <Drawer
        title={drawerExam ? `Exam Subjects & Marks Config — ${drawerExam.name}` : 'Exam Subjects'}
        open={Boolean(drawerExam)}
        onClose={() => setSubjectsDrawerExamId(null)}
        width={760}
      >
        {drawerExam && (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Form
              form={addSubjectForm}
              layout="inline"
              onFinish={(vals) => addSubjectMutation.mutate({ examId: drawerExam.id, payload: vals })}
            >
              <Form.Item name="course_id" rules={[{ required: true, message: 'Select subject' }]}>
                <Select
                  style={{ width: 220 }}
                  placeholder="Add Subject from Program"
                  options={(coursesQuery.data || [])
                    .filter((c: any) => c.program_id === drawerExam.program_id)
                    .map((c: any) => ({ value: c.id, label: `${c.code} — ${c.name}` }))}
                />
              </Form.Item>
              <Form.Item name="theory_full_marks" initialValue={75}>
                <InputNumber min={0} placeholder="TH Full" style={{ width: 85 }} />
              </Form.Item>
              <Form.Item name="theory_pass_marks" initialValue={27}>
                <InputNumber min={0} placeholder="TH Pass" style={{ width: 85 }} />
              </Form.Item>
              <Form.Item name="practical_full_marks" initialValue={25}>
                <InputNumber min={0} placeholder="PR Full" style={{ width: 85 }} />
              </Form.Item>
              <Form.Item name="practical_pass_marks" initialValue={10}>
                <InputNumber min={0} placeholder="PR Pass" style={{ width: 85 }} />
              </Form.Item>
              <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={addSubjectMutation.isPending}>
                Add
              </Button>
            </Form>

            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={drawerExam.subjects || []}
              columns={[
                {
                  title: 'Subject',
                  render: (_: any, s: any) => (
                    <div>
                      <strong>{s.course_name}</strong>
                      <div style={{ fontSize: 11, color: '#64748B' }}>{s.course_code}</div>
                    </div>
                  ),
                },
                {
                  title: 'TH Full',
                  width: 90,
                  render: (_: any, s: any) => (
                    <InputNumber
                      size="small"
                      min={0}
                      value={subjectEdits[s.id]?.theory_full_marks}
                      onChange={(v) =>
                        setSubjectEdits((prev) => ({ ...prev, [s.id]: { ...prev[s.id], theory_full_marks: Number(v ?? 0) } }))
                      }
                    />
                  ),
                },
                {
                  title: 'TH Pass',
                  width: 90,
                  render: (_: any, s: any) => (
                    <InputNumber
                      size="small"
                      min={0}
                      value={subjectEdits[s.id]?.theory_pass_marks}
                      onChange={(v) =>
                        setSubjectEdits((prev) => ({ ...prev, [s.id]: { ...prev[s.id], theory_pass_marks: Number(v ?? 0) } }))
                      }
                    />
                  ),
                },
                {
                  title: 'PR/IN Full',
                  width: 90,
                  render: (_: any, s: any) => (
                    <InputNumber
                      size="small"
                      min={0}
                      value={subjectEdits[s.id]?.practical_full_marks}
                      onChange={(v) =>
                        setSubjectEdits((prev) => ({ ...prev, [s.id]: { ...prev[s.id], practical_full_marks: Number(v ?? 0) } }))
                      }
                    />
                  ),
                },
                {
                  title: 'PR/IN Pass',
                  width: 90,
                  render: (_: any, s: any) => (
                    <InputNumber
                      size="small"
                      min={0}
                      value={subjectEdits[s.id]?.practical_pass_marks}
                      onChange={(v) =>
                        setSubjectEdits((prev) => ({ ...prev, [s.id]: { ...prev[s.id], practical_pass_marks: Number(v ?? 0) } }))
                      }
                    />
                  ),
                },
                {
                  title: 'Actions',
                  width: 115,
                  render: (_: any, s: any) => (
                    <Space size="small">
                      <Button
                        size="small"
                        type="primary"
                        icon={<SaveOutlined />}
                        onClick={() =>
                          updateSubjectMutation.mutate({
                            examId: drawerExam.id,
                            subjectId: s.id,
                            payload: subjectEdits[s.id],
                          })
                        }
                      />
                      <Popconfirm
                        title="Remove subject from exam?"
                        onConfirm={() => deleteSubjectMutation.mutate({ examId: drawerExam.id, subjectId: s.id })}
                      >
                        <Button size="small" danger icon={<DeleteOutlined />} />
                      </Popconfirm>
                    </Space>
                  ),
                },
              ]}
            />
          </Space>
        )}
      </Drawer>

      <TenantExamOperationsDrawer
        exam={operationsExam}
        open={Boolean(operationsExam)}
        onClose={() => setOperationsExam(null)}
      />

      <Drawer
        title="Exam Overview"
        open={Boolean(viewingExam)}
        onClose={() => setViewingExam(null)}
        width={680}
      >
        {viewingExam && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                background: 'linear-gradient(135deg, #021D6E 0%, #032DA1 60%, #1D4ED8 100%)',
                borderRadius: 14,
                padding: '18px 20px',
                color: '#FFFFFF',
              }}
            >
              <Space size={8} wrap>
                <Tag color="blue" style={{ margin: 0 }}>{viewingExam.code}</Tag>
                <Tag color="cyan" style={{ margin: 0 }}>{String(viewingExam.exam_type || 'terminal').toUpperCase()}</Tag>
              </Space>
              <Typography.Title level={4} style={{ color: '#FFFFFF', margin: '8px 0 4px' }}>
                {viewingExam.name}
              </Typography.Title>
              <Typography.Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 13 }}>
                {viewingExam.program_name || 'Reusable Master Exam (Assign Year/Program in Exam Offerings)'}
              </Typography.Text>
            </div>

            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Status"><StatusBadge status={viewingExam.status} /></Descriptions.Item>
              <Descriptions.Item label="Subjects Attached">{(viewingExam.subjects || []).length}</Descriptions.Item>
              {viewingExam.batch_name && <Descriptions.Item label="Batch">{viewingExam.batch_name}</Descriptions.Item>}
              {viewingExam.semester_name && <Descriptions.Item label="Semester / Phase">{viewingExam.semester_name}</Descriptions.Item>}
              {viewingExam.start_date_bs && (
                <Descriptions.Item label="Start Date">{viewingExam.start_date_bs} BS ({viewingExam.start_date_ad})</Descriptions.Item>
              )}
              {viewingExam.grading_scale_name && (
                <Descriptions.Item label="Grading Scale">{viewingExam.grading_scale_name}</Descriptions.Item>
              )}
            </Descriptions>
          </div>
        )}
      </Drawer>
    </AnimatedPage>
  );
};
