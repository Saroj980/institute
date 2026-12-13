import React, { useState } from 'react';
import {
  CheckCircleOutlined,
  CopyOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  StopOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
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
  Tag,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, StatusBadge, notify } from '../../widgets';

interface Props {
  mode: 'assessment' | 'grading';
}

export const TenantExamSchemesPage: React.FC<Props> = ({ mode }) => {
  const queryClient = useQueryClient();
  const [assessmentModalOpen, setAssessmentModalOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState<any | null>(null);
  const [viewingAssessment, setViewingAssessment] = useState<any | null>(null);
  const [gradingModalOpen, setGradingModalOpen] = useState(false);
  const [editingGrading, setEditingGrading] = useState<any | null>(null);
  const [viewingGrading, setViewingGrading] = useState<any | null>(null);
  const [sampleTheory, setSampleTheory] = useState<number>(64);
  const [samplePractical, setSamplePractical] = useState<number>(18);

  const [assessmentForm] = Form.useForm();
  const [gradingForm] = Form.useForm();
  const watchedGradingMethod = Form.useWatch('grading_method', gradingForm);
  const watchedBands = Form.useWatch('bands', gradingForm) || [];
  const watchedSepTh = Form.useWatch('separate_theory_pass', gradingForm);
  const watchedSepPr = Form.useWatch('separate_practical_pass', gradingForm);
  const watchedGpaMethod = Form.useWatch('gpa_method', gradingForm);

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });

  const assessmentSchemesQuery = useQuery({
    queryKey: ['tenant-assessment-schemes'],
    enabled: mode === 'assessment',
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams/assessment-schemes')).data.data,
  });

  const gradingSchemesQuery = useQuery({
    queryKey: ['tenant-grading-schemes'],
    enabled: mode === 'grading',
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams/grading-schemes')).data.data,
  });

  const saveAssessmentMutation = useMutation({
    mutationFn: async (vals: any) => {
      if (editingAssessment) {
        return (await tenantClient.put(`/tenant/exams/assessment-schemes/${editingAssessment.id}`, vals)).data;
      }
      return (await tenantClient.post('/tenant/exams/assessment-schemes', vals)).data;
    },
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      setAssessmentModalOpen(false);
      setEditingAssessment(null);
      assessmentForm.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['tenant-assessment-schemes'] });
    },
    onError: (err: any) => notify.error('Scheme Error', err?.response?.data?.message || 'Unable to save assessment scheme'),
  });

  const assessmentActionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: 'publish' | 'duplicate' | 'retire' }) =>
      (await tenantClient.post(`/tenant/exams/assessment-schemes/${id}/${action}`)).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await queryClient.invalidateQueries({ queryKey: ['tenant-assessment-schemes'] });
    },
    onError: (err: any) => notify.error('Action Error', err?.response?.data?.message || 'Action failed'),
  });

  const saveGradingMutation = useMutation({
    mutationFn: async (vals: any) => {
      if (editingGrading) {
        return (await tenantClient.put(`/tenant/exams/grading-schemes/${editingGrading.id}`, vals)).data;
      }
      return (await tenantClient.post('/tenant/exams/grading-schemes', vals)).data;
    },
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      setGradingModalOpen(false);
      setEditingGrading(null);
      gradingForm.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['tenant-grading-schemes'] });
    },
    onError: (err: any) => notify.error('Grading Error', err?.response?.data?.message || 'Unable to save grading scheme'),
  });

  const gradingActionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: 'publish' | 'retire' }) =>
      (await tenantClient.post(`/tenant/exams/grading-schemes/${id}/${action}`)).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await queryClient.invalidateQueries({ queryKey: ['tenant-grading-schemes'] });
    },
    onError: (err: any) => notify.error('Action Error', err?.response?.data?.message || 'Action failed'),
  });

  const programs = programsQuery.data || [];
  const assessmentSchemes = assessmentSchemesQuery.data || [];
  const gradingSchemes = gradingSchemesQuery.data || [];

  const openCreateAssessment = () => {
    setEditingAssessment(null);
    assessmentForm.resetFields();
    assessmentForm.setFieldsValue({
      institution_profile: 'private',
      rule_type: 'each_component',
      status: 'draft',
      components: [
        { code: 'TH_INT', name: 'Internal Assessment', category: 'theory', stage: 'internal', evaluator_type: 'internal', maximum_marks: 20, minimum_pass_marks: 8, counts_toward_result: true, is_mandatory: true, entry_precision: 2 },
        { code: 'TH_FINAL', name: 'Final Theory', category: 'theory', stage: 'final', evaluator_type: 'external', maximum_marks: 80, minimum_pass_marks: 32, counts_toward_result: true, is_mandatory: true, entry_precision: 2 },
      ],
    });
    setAssessmentModalOpen(true);
  };

  const openEditAssessment = (record: any) => {
    setEditingAssessment(record);
    assessmentForm.setFieldsValue({
      ...record,
      rule_type: record.pass_rules?.[0]?.rule_type || 'each_component',
      components: (record.components || []).map((c: any) => ({
        ...c,
        maximum_marks: Number(c.maximum_marks),
        minimum_pass_marks: c.minimum_pass_marks != null ? Number(c.minimum_pass_marks) : null,
        weight_percent: c.weight_percent != null ? Number(c.weight_percent) : null,
      })),
    });
    setAssessmentModalOpen(true);
  };

  const openCreateGrading = () => {
    setEditingGrading(null);
    gradingForm.resetFields();
    gradingForm.setFieldsValue({
      grading_method: 'gpa_letter',
      calculation_basis: 'credit_weighted_gpa',
      gpa_method: 'credit_weighted',
      decimal_places: 2,
      rounding_rule: 'half_up',
      subject_pass_required: true,
      separate_theory_pass: true,
      separate_practical_pass: true,
      status: 'draft',
      bands: [
        { minimum_percent: 90, maximum_percent: 100, grade_label: 'A+', grade_point: 4.0, result_remark: 'Outstanding', is_pass: true },
        { minimum_percent: 80, maximum_percent: 89.99, grade_label: 'A', grade_point: 3.6, result_remark: 'Excellent', is_pass: true },
        { minimum_percent: 40, maximum_percent: 79.99, grade_label: 'B', grade_point: 2.8, result_remark: 'Good', is_pass: true },
        { minimum_percent: 0, maximum_percent: 39.99, grade_label: 'NG', grade_point: 0.0, result_remark: 'Not Graded', is_pass: false },
      ],
    });
    setGradingModalOpen(true);
  };

  const openEditGrading = (record: any) => {
    setEditingGrading(record);
    gradingForm.setFieldsValue({
      ...record,
      minimum_overall_pass: record.minimum_overall_pass != null ? Number(record.minimum_overall_pass) : null,
      bands: (record.bands || []).map((b: any) => ({
        ...b,
        minimum_percent: Number(b.minimum_percent),
        maximum_percent: Number(b.maximum_percent),
        grade_point: b.grade_point != null ? Number(b.grade_point) : null,
      })),
    });
    setGradingModalOpen(true);
  };

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <Typography.Title level={4} style={{ margin: 0, color: '#021D6E' }}>
            {mode === 'assessment' ? 'Assessment Schemes' : 'Grading Schemes'}
          </Typography.Title>
          <Typography.Text type="secondary">
            {mode === 'assessment'
              ? 'Configure reusable component-wise marks distribution, internal/external evaluators, and pass gates.'
              : 'Configure GPA, Letter Grade, Division, Percentage, or Competency scales per institute or program.'}
          </Typography.Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={mode === 'assessment' ? openCreateAssessment : openCreateGrading}
        >
          {mode === 'assessment' ? 'New Assessment Scheme' : 'New Grading Scheme'}
        </Button>
      </div>

      <AnimatedCard>
        {mode === 'assessment' ? (
          <Table
            rowKey="id"
            loading={assessmentSchemesQuery.isLoading}
            dataSource={assessmentSchemes}
            locale={{ emptyText: <Empty description="No assessment schemes configured yet." /> }}
            columns={[
              {
                title: 'Scheme',
                render: (_: any, s: any) => (
                  <div>
                    <Space size={6} wrap>
                      <Button
                        type="link"
                        style={{ padding: 0, height: 'auto', fontWeight: 700, color: '#021D6E' }}
                        onClick={() => setViewingAssessment(s)}
                      >
                        {s.name}
                      </Button>
                      <Tag color="geekblue">v{s.version_no}</Tag>
                      {Boolean(s.is_template) && <Tag color="cyan">Template</Tag>}
                    </Space>
                    <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                      <code>{s.code}</code> • {String(s.institution_profile).toUpperCase()}
                      {s.program_name ? ` • ${s.program_name}` : ' • General / Reusable'}
                    </div>
                  </div>
                ),
              },
              {
                title: 'Components',
                render: (_: any, s: any) => (
                  <Space size={[4, 4]} wrap>
                    {(s.components || []).map((c: any) => (
                      <Tag key={c.id} color={c.category === 'practical' ? 'cyan' : c.category === 'project' ? 'green' : 'blue'}>
                        {c.name} ({Number(c.maximum_marks)})
                      </Tag>
                    ))}
                  </Space>
                ),
              },
              {
                title: 'Total',
                width: 90,
                render: (_: any, s: any) => <strong>{s.total_marks}</strong>,
              },
              {
                title: 'Status',
                dataIndex: 'status',
                width: 110,
                render: (st: string) => <StatusBadge status={st} />,
              },
              {
                title: 'Actions',
                width: 240,
                render: (_: any, s: any) => (
                  <Space size={6}>
                    <Button size="small" icon={<EyeOutlined />} title="View details" onClick={() => setViewingAssessment(s)} />
                    <Button size="small" icon={<EditOutlined />} onClick={() => openEditAssessment(s)} />
                    <Button
                      size="small"
                      icon={<CopyOutlined />}
                      title="Duplicate as new version"
                      onClick={() => assessmentActionMutation.mutate({ id: s.id, action: 'duplicate' })}
                    />
                    {s.status === 'draft' && (
                      <Button
                        size="small"
                        type="primary"
                        ghost
                        icon={<CheckCircleOutlined />}
                        onClick={() => assessmentActionMutation.mutate({ id: s.id, action: 'publish' })}
                      >
                        Publish
                      </Button>
                    )}
                    {s.status === 'published' && (
                      <Popconfirm
                        title="Retire this scheme?"
                        onConfirm={() => assessmentActionMutation.mutate({ id: s.id, action: 'retire' })}
                      >
                        <Button size="small" danger icon={<StopOutlined />} title="Retire" />
                      </Popconfirm>
                    )}
                  </Space>
                ),
              },
            ]}
          />
        ) : (
          <Table
            rowKey="id"
            loading={gradingSchemesQuery.isLoading}
            dataSource={gradingSchemes}
            locale={{ emptyText: <Empty description="No grading schemes configured yet." /> }}
            columns={[
              {
                title: 'Grading Scheme',
                render: (_: any, g: any) => (
                  <div>
                    <Space size={6} wrap>
                      <strong style={{ color: '#021D6E' }}>{g.name}</strong>
                      <Tag color="geekblue">v{g.version_no}</Tag>
                      {Boolean(g.is_template) && <Tag color="cyan">Template</Tag>}
                    </Space>
                    <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                      <code>{g.code}</code> • {g.grading_method.replace('_', ' ').toUpperCase()}
                      {g.program_name ? ` • ${g.program_name}` : ''}
                    </div>
                  </div>
                ),
              },
              {
                title: 'Pass Gates & GPA',
                render: (_: any, g: any) => (
                  <Space size={[4, 4]} wrap>
                    {g.gpa_method !== 'none' && <Tag color="purple">{g.gpa_method.replace('_', ' ')}</Tag>}
                    {Boolean(g.separate_theory_pass) && <Tag color="blue">Separate TH Pass</Tag>}
                    {Boolean(g.separate_practical_pass) && <Tag color="cyan">Separate PR Pass</Tag>}
                  </Space>
                ),
              },
              {
                title: 'Grade Bands',
                render: (_: any, g: any) => (
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {(g.bands || []).map((b: any) => `${b.grade_label} (${Number(b.minimum_percent)}-${Number(b.maximum_percent)}%)`).join(' · ')}
                  </Typography.Text>
                ),
              },
              {
                title: 'Status',
                dataIndex: 'status',
                width: 110,
                render: (st: string) => <StatusBadge status={st} />,
              },
              {
                title: 'Actions',
                width: 200,
                render: (_: any, g: any) => (
                  <Space size={6}>
                    <Button size="small" icon={<EyeOutlined />} title="View details" onClick={() => setViewingGrading(g)} />
                    <Button size="small" icon={<EditOutlined />} onClick={() => openEditGrading(g)} />
                    {g.status === 'draft' && (
                      <Button
                        size="small"
                        type="primary"
                        ghost
                        icon={<CheckCircleOutlined />}
                        onClick={() => gradingActionMutation.mutate({ id: g.id, action: 'publish' })}
                      >
                        Publish
                      </Button>
                    )}
                    {g.status === 'published' && (
                      <Popconfirm
                        title="Retire this grading scheme?"
                        onConfirm={() => gradingActionMutation.mutate({ id: g.id, action: 'retire' })}
                      >
                        <Button size="small" danger icon={<StopOutlined />} />
                      </Popconfirm>
                    )}
                  </Space>
                ),
              },
            ]}
          />
        )}
      </AnimatedCard>

      {/* Assessment Scheme Modal */}
      <Modal
        title={editingAssessment ? `Edit Assessment Scheme: ${editingAssessment.name}` : 'Create Assessment Scheme'}
        open={assessmentModalOpen}
        onCancel={() => setAssessmentModalOpen(false)}
        onOk={() => assessmentForm.submit()}
        confirmLoading={saveAssessmentMutation.isPending}
        width={880}
      >
        <Form form={assessmentForm} layout="vertical" onFinish={(v) => saveAssessmentMutation.mutate(v)}>
          <Row gutter={12}>
            <Col xs={24} md={8}>
              <Form.Item name="code" label="Scheme Code" rules={[{ required: !editingAssessment }]}>
                <Input disabled={Boolean(editingAssessment)} placeholder="e.g. CTEVT-DCO-THPR" />
              </Form.Item>
            </Col>
            <Col xs={24} md={16}>
              <Form.Item name="name" label="Scheme Name" rules={[{ required: true }]}>
                <Input placeholder="e.g. Diploma Theory + Practical Assessment" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="institution_profile" label="Institution Profile" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'private', label: 'Private Institute' },
                    { value: 'ctevt', label: 'CTEVT Affiliated' },
                    { value: 'other', label: 'Other' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="program_id" label="Program (Optional)">
                <Select
                  allowClear
                  placeholder="All Programs (Reusable)"
                  options={programs.map((p: any) => ({ value: p.id, label: p.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="rule_type" label="Pass Rule Mode" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'each_component', label: 'Pass Each Component' },
                    { value: 'theory_and_practical', label: 'Separate Theory & Practical Gates' },
                    { value: 'total_only', label: 'Total Marks Only' },
                    { value: 'custom', label: 'Custom Rule' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item name="policy_reference" label="Policy / Curriculum Reference (Optional)">
                <Input placeholder="e.g. CTEVT Examination Guidelines / Approved Curriculum 2022" />
              </Form.Item>
            </Col>
          </Row>

          <Divider style={{ margin: '8px 0 12px' }}>Assessment Components</Divider>
          <Form.List name="components">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...rest }) => (
                  <Row gutter={8} key={key} align="middle" style={{ marginBottom: 8 }}>
                    <Col xs={12} md={4}>
                      <Form.Item {...rest} name={[name, 'code']} rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                        <Input placeholder="Code (TH_INT)" />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={5}>
                      <Form.Item {...rest} name={[name, 'name']} rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                        <Input placeholder="Component Name" />
                      </Form.Item>
                    </Col>
                    <Col xs={8} md={4}>
                      <Form.Item {...rest} name={[name, 'category']} rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                        <Select
                          options={[
                            { value: 'theory', label: 'Theory' },
                            { value: 'practical', label: 'Practical' },
                            { value: 'project', label: 'Project' },
                            { value: 'viva', label: 'Viva' },
                            { value: 'skill', label: 'Skill' },
                            { value: 'coursework', label: 'Coursework' },
                          ]}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={8} md={3}>
                      <Form.Item {...rest} name={[name, 'stage']} rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                        <Select
                          options={[
                            { value: 'internal', label: 'Internal' },
                            { value: 'final', label: 'Final' },
                            { value: 'continuous', label: 'Continuous' },
                          ]}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={8} md={3}>
                      <Form.Item {...rest} name={[name, 'evaluator_type']} rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                        <Select
                          options={[
                            { value: 'teacher', label: 'Teacher' },
                            { value: 'internal', label: 'Internal' },
                            { value: 'external', label: 'External' },
                            { value: 'joint', label: 'Joint' },
                          ]}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={10} md={2}>
                      <Form.Item {...rest} name={[name, 'maximum_marks']} rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                        <InputNumber min={1} style={{ width: '100%' }} placeholder="Max" />
                      </Form.Item>
                    </Col>
                    <Col xs={10} md={2}>
                      <Form.Item {...rest} name={[name, 'minimum_pass_marks']} style={{ marginBottom: 0 }}>
                        <InputNumber min={0} style={{ width: '100%' }} placeholder="Pass" />
                      </Form.Item>
                    </Col>
                    <Col xs={4} md={1}>
                      {fields.length > 1 && (
                        <Button size="small" danger onClick={() => remove(name)}>×</Button>
                      )}
                    </Col>
                  </Row>
                ))}
                <Button
                  type="dashed"
                  block
                  icon={<PlusOutlined />}
                  onClick={() => add({ category: 'theory', stage: 'final', evaluator_type: 'teacher', counts_toward_result: true, is_mandatory: true, entry_precision: 2 })}
                >
                  Add Component
                </Button>
              </>
            )}
          </Form.List>
        </Form>
      </Modal>

      {/* Grading Scheme Modal */}
      <Modal
        title={editingGrading ? `Edit Grading Scheme: ${editingGrading.name}` : 'Create Grading Scheme'}
        open={gradingModalOpen}
        onCancel={() => setGradingModalOpen(false)}
        onOk={() => gradingForm.submit()}
        confirmLoading={saveGradingMutation.isPending}
        width={860}
      >
        <Form form={gradingForm} layout="vertical" onFinish={(v) => saveGradingMutation.mutate(v)}>
          <Row gutter={12}>
            <Col xs={24} md={8}>
              <Form.Item name="code" label="Scheme Code" rules={[{ required: !editingGrading }]}>
                <Input disabled={Boolean(editingGrading)} placeholder="e.g. CTEVT-GPA-2082" />
              </Form.Item>
            </Col>
            <Col xs={24} md={16}>
              <Form.Item name="name" label="Scheme Name" rules={[{ required: true }]}>
                <Input placeholder="e.g. Institute 4.0 GPA Scale" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="grading_method" label="Grading Method" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'gpa_letter', label: 'GPA + Letter Grade' },
                    { value: 'letter_only', label: 'Letter Grade Only' },
                    { value: 'division', label: 'Division' },
                    { value: 'percentage', label: 'Percentage' },
                    { value: 'competency', label: 'Competency (NYC / Competent)' },
                    { value: 'pass_fail', label: 'Pass / Fail' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="calculation_basis" label="Calculation Basis" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'credit_weighted_gpa', label: 'Credit Weighted GPA' },
                    { value: 'weighted_components', label: 'Weighted Components' },
                    { value: 'subject_total', label: 'Subject Total' },
                    { value: 'overall_percentage', label: 'Overall Percentage' },
                    { value: 'simple_average', label: 'Simple Average' },
                    { value: 'competency', label: 'Competency' },
                  ]}
                />
              </Form.Item>
            </Col>
            {watchedGradingMethod === 'gpa_letter' && (
              <Col xs={24} md={8}>
                <Form.Item name="gpa_method" label="GPA Formula">
                  <Select
                    options={[
                      { value: 'credit_weighted', label: 'Credit Weighted GPA' },
                      { value: 'simple_average', label: 'Simple Average GPA' },
                      { value: 'none', label: 'None' },
                    ]}
                  />
                </Form.Item>
              </Col>
            )}
            <Col xs={12} md={8}>
              <Form.Item name="separate_theory_pass" label="Separate Theory Pass" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
            <Col xs={12} md={8}>
              <Form.Item name="separate_practical_pass" label="Separate Practical Pass" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>

          <Divider style={{ margin: '8px 0 12px' }}>Grade Bands</Divider>
          <Form.List name="bands">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...rest }) => (
                  <Row gutter={8} key={key} align="middle" style={{ marginBottom: 8 }}>
                    <Col xs={6} md={4}>
                      <Form.Item {...rest} name={[name, 'minimum_percent']} rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                        <InputNumber min={0} max={100} style={{ width: '100%' }} placeholder="Min %" />
                      </Form.Item>
                    </Col>
                    <Col xs={6} md={4}>
                      <Form.Item {...rest} name={[name, 'maximum_percent']} rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                        <InputNumber min={0} max={100} style={{ width: '100%' }} placeholder="Max %" />
                      </Form.Item>
                    </Col>
                    <Col xs={6} md={4}>
                      <Form.Item {...rest} name={[name, 'grade_label']} rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                        <Input placeholder="Label (A+)" />
                      </Form.Item>
                    </Col>
                    <Col xs={6} md={4}>
                      <Form.Item {...rest} name={[name, 'grade_point']} style={{ marginBottom: 0 }}>
                        <InputNumber min={0} max={10} step={0.1} style={{ width: '100%' }} placeholder="GP" />
                      </Form.Item>
                    </Col>
                    <Col xs={14} md={5}>
                      <Form.Item {...rest} name={[name, 'result_remark']} style={{ marginBottom: 0 }}>
                        <Input placeholder="Remark" />
                      </Form.Item>
                    </Col>
                    <Col xs={6} md={2}>
                      <Form.Item {...rest} name={[name, 'is_pass']} valuePropName="checked" style={{ marginBottom: 0 }}>
                        <Switch size="small" checkedChildren="Pass" unCheckedChildren="Fail" />
                      </Form.Item>
                    </Col>
                    <Col xs={4} md={1}>
                      {fields.length > 1 && (
                        <Button size="small" danger onClick={() => remove(name)}>×</Button>
                      )}
                    </Col>
                  </Row>
                ))}
                <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ is_pass: true })}>
                  Add Grade Band
                </Button>
              </>
            )}
          </Form.List>

          {(() => {
            const totalObtained = (sampleTheory || 0) + (samplePractical || 0);
            const pct = Math.min(100, Math.max(0, totalObtained));
            const thPct = ((sampleTheory || 0) / 80) * 100;
            const prPct = ((samplePractical || 0) / 20) * 100;
            const matchedBand = (watchedBands || []).find(
              (b: any) => b && pct >= Number(b.minimum_percent ?? 0) && pct <= Number(b.maximum_percent ?? 100)
            );
            const sepGateFail = (watchedSepTh && thPct < 35) || (watchedSepPr && prPct < 40);
            const finalPass = !sepGateFail && (matchedBand ? Boolean(matchedBand.is_pass) : pct >= 40);

            return (
              <Alert
                type="info"
                showIcon
                style={{ marginTop: 14 }}
                message={<strong>How Grading &amp; Sample Calculation Works</strong>}
                description={
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                    <Typography.Text style={{ fontSize: 12.5 }}>
                      • <strong>Formula:</strong> Subject % = (Obtained Marks ÷ Full Marks) × 100.
                      {watchedGradingMethod === 'gpa_letter' && (
                        <>
                          {' '}
                          {watchedGpaMethod === 'credit_weighted'
                            ? 'Overall GPA = Σ(Credit Hours × Grade Point) ÷ Σ(Credit Hours).'
                            : 'Overall GPA = Average of subject Grade Points.'}
                        </>
                      )}
                      {(watchedSepTh || watchedSepPr) &&
                        ' Separate pass gate active: student must pass Theory and Practical independently.'}
                    </Typography.Text>
                    <Space wrap size={10} align="center">
                      <span style={{ fontSize: 12.5 }}>Sample (80 TH + 20 PR = 100):</span>
                      <InputNumber
                        size="small"
                        min={0}
                        max={80}
                        addonBefore="TH/80"
                        value={sampleTheory}
                        onChange={(v) => setSampleTheory(Number(v ?? 0))}
                        style={{ width: 125 }}
                      />
                      <InputNumber
                        size="small"
                        min={0}
                        max={20}
                        addonBefore="PR/20"
                        value={samplePractical}
                        onChange={(v) => setSamplePractical(Number(v ?? 0))}
                        style={{ width: 125 }}
                      />
                      <Tag color="blue">Total: {pct.toFixed(2)}%</Tag>
                      <Tag color={finalPass ? 'green' : 'red'}>
                        {sepGateFail
                          ? 'NG / Fail (Separate Gate)'
                          : matchedBand
                            ? `${matchedBand.grade_label}${matchedBand.grade_point != null ? ` (GP ${Number(matchedBand.grade_point).toFixed(2)})` : ''} — ${finalPass ? 'Pass' : 'Fail'}`
                            : finalPass
                              ? 'Pass'
                              : 'Fail'}
                      </Tag>
                    </Space>
                    {watchedGradingMethod === 'gpa_letter' && (
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        Example GPA across 2 subjects (4 CH × 3.6 + 3 CH × 3.2) ÷ (4 + 3) = <strong>3.43 GPA</strong>
                      </Typography.Text>
                    )}
                  </div>
                }
              />
            );
          })()}
        </Form>
      </Modal>

      {/* View Assessment Scheme Drawer */}
      <Drawer
        title="Assessment Scheme Preview"
        open={Boolean(viewingAssessment)}
        onClose={() => setViewingAssessment(null)}
        width={780}
      >
        {viewingAssessment && (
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
                    <Tag color="blue" style={{ margin: 0 }}>{viewingAssessment.code}</Tag>
                    <Tag color="cyan" style={{ margin: 0 }}>v{viewingAssessment.version_no}</Tag>
                    <Tag color="geekblue" style={{ margin: 0 }}>{String(viewingAssessment.institution_profile).toUpperCase()}</Tag>
                  </Space>
                  <Typography.Title level={4} style={{ color: '#FFFFFF', margin: '8px 0 4px' }}>
                    {viewingAssessment.name}
                  </Typography.Title>
                  <Typography.Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 13 }}>
                    {viewingAssessment.program_name || 'General / Reusable across Programs'}
                  </Typography.Text>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>TOTAL MARKS</div>
                  <div style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>{viewingAssessment.total_marks}</div>
                </div>
              </div>
            </div>

            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Status"><StatusBadge status={viewingAssessment.status} /></Descriptions.Item>
              <Descriptions.Item label="Pass Rule">
                {viewingAssessment.pass_rules?.[0]?.rule_type?.replace(/_/g, ' ').toUpperCase() || 'EACH COMPONENT'}
              </Descriptions.Item>
              {viewingAssessment.policy_reference && (
                <Descriptions.Item label="Policy Reference" span={2}>{viewingAssessment.policy_reference}</Descriptions.Item>
              )}
              {viewingAssessment.notes && (
                <Descriptions.Item label="Notes" span={2}>{viewingAssessment.notes}</Descriptions.Item>
              )}
            </Descriptions>

            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={viewingAssessment.components || []}
              columns={[
                { title: 'Code', dataIndex: 'code', render: (c: string) => <code>{c}</code> },
                { title: 'Component', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
                { title: 'Category', dataIndex: 'category', render: (c: string) => <Tag color="blue">{c}</Tag> },
                { title: 'Stage', dataIndex: 'stage', render: (st: string) => <Tag>{st}</Tag> },
                { title: 'Evaluator', dataIndex: 'evaluator_type' },
                { title: 'Max', dataIndex: 'maximum_marks', render: (v: any) => Number(v) },
                { title: 'Pass', dataIndex: 'minimum_pass_marks', render: (v: any) => (v != null ? Number(v) : '—') },
              ]}
            />
          </div>
        )}
      </Drawer>

      {/* View Grading Scheme Drawer */}
      <Drawer
        title="Grading Scheme Preview"
        open={Boolean(viewingGrading)}
        onClose={() => setViewingGrading(null)}
        width={740}
      >
        {viewingGrading && (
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
                <Tag color="blue" style={{ margin: 0 }}>{viewingGrading.code}</Tag>
                <Tag color="cyan" style={{ margin: 0 }}>v{viewingGrading.version_no}</Tag>
                <Tag color="purple" style={{ margin: 0 }}>{viewingGrading.grading_method.replace(/_/g, ' ').toUpperCase()}</Tag>
              </Space>
              <Typography.Title level={4} style={{ color: '#FFFFFF', margin: '8px 0 4px' }}>
                {viewingGrading.name}
              </Typography.Title>
              <Typography.Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 13 }}>
                Calculation Basis: {viewingGrading.calculation_basis.replace(/_/g, ' ').toUpperCase()}
              </Typography.Text>
            </div>

            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Status"><StatusBadge status={viewingGrading.status} /></Descriptions.Item>
              <Descriptions.Item label="GPA Formula">{viewingGrading.gpa_method?.replace(/_/g, ' ').toUpperCase() || 'NONE'}</Descriptions.Item>
              <Descriptions.Item label="Separate Theory Pass">{viewingGrading.separate_theory_pass ? 'Yes' : 'No'}</Descriptions.Item>
              <Descriptions.Item label="Separate Practical Pass">{viewingGrading.separate_practical_pass ? 'Yes' : 'No'}</Descriptions.Item>
            </Descriptions>

            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={viewingGrading.bands || []}
              columns={[
                { title: 'Range (%)', render: (_: any, b: any) => `${Number(b.minimum_percent)}% – ${Number(b.maximum_percent)}%` },
                { title: 'Grade / Label', dataIndex: 'grade_label', render: (l: string) => <strong>{l}</strong> },
                { title: 'Grade Point', dataIndex: 'grade_point', render: (gp: any) => (gp != null ? Number(gp).toFixed(2) : '—') },
                { title: 'Remark', dataIndex: 'result_remark', render: (r: string) => r || '—' },
                { title: 'Pass', dataIndex: 'is_pass', render: (p: boolean) => <Tag color={p ? 'green' : 'red'}>{p ? 'Pass' : 'Fail'}</Tag> },
              ]}
            />
          </div>
        )}
      </Drawer>
    </AnimatedPage>
  );
};
