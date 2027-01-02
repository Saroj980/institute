import React, { useEffect, useState } from 'react';
import {
  DeleteOutlined,
  WalletOutlined,
  EditOutlined,
  PlusOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Collapse,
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
import { AnimatedCard, AnimatedPage, DualDatePicker, StatusBadge, notify } from '../../widgets';

const BILLING_CYCLES = [
  { value: 'one_time', label: 'One-Time / Admission' },
  { value: 'quarterly', label: 'Installment / Quarterly' },
  { value: 'half_yearly', label: 'Per Semester / Phase' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Annual' },
  { value: 'per_course', label: 'Per Course / Module' },
  { value: 'custom', label: 'Custom' },
];

const FEE_HEADERS: Record<string, { title: string; subtitle: string }> = {
  setup: { title: 'Fees & Structures', subtitle: 'Manage fee heads and configure Program, Semester, Batch, or Course-level fees.' },
  assignments: { title: 'Student Fees & Scholarships', subtitle: 'Assign fees to students, apply scholarships/discounts, and manage bulk batch billing.' },
};

export const TenantFeesPage: React.FC<{ defaultTab?: 'setup' | 'assignments'; dedicated?: boolean }> = ({
  defaultTab = 'setup',
  dedicated = true,
}) => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'setup' | 'assignments'>(defaultTab);
  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<any | null>(null);
  const [structModalOpen, setStructModalOpen] = useState(false);
  const [appendModalOpen, setAppendModalOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<any | null>(null);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);

  const [typeForm] = Form.useForm();
  const [structForm] = Form.useForm();
  const [appendForm] = Form.useForm();
  const [assignForm] = Form.useForm();
  const [bulkForm] = Form.useForm();

  const feeTypesQuery = useQuery({
    queryKey: ['tenant-fee-types'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/fees/types')).data.data,
  });

  const structuresQuery = useQuery({
    queryKey: ['tenant-fee-structures'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/fees/structures')).data.data,
  });

  const assignmentsQuery = useQuery({
    queryKey: ['tenant-fee-assignments'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/fees/assignments')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });

  const coursesQuery = useQuery({
    queryKey: ['tenant-courses'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/courses')).data.data,
  });

  const semestersQuery = useQuery({
    queryKey: ['tenant-semesters'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/semesters')).data.data,
  });

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sessions')).data.data,
  });

  const branchesQuery = useQuery({
    queryKey: ['tenant-branches-min'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/branches')).data.data,
  });

  const studentsQuery = useQuery({
    queryKey: ['tenant-persons-students'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/persons', { params: { category: 'student' } })).data.data,
  });

  const saveTypeMutation = useMutation({
    mutationFn: async (vals: any) => {
      if (editingType) {
        return (await tenantClient.put(`/tenant/fees/types/${editingType.id}`, vals)).data;
      }
      return (await tenantClient.post('/tenant/fees/types', vals)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setTypeModalOpen(false);
      setEditingType(null);
      typeForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-fee-types'] });
    },
    onError: (err: any) => notify.error('Fee Type Error', err?.response?.data?.message || 'Unable to save fee type'),
  });

  const saveStructureMutation = useMutation({
    mutationFn: async (vals: any) => {
      const payload = {
        ...vals,
        due_date_ad: vals.due_dual?.ad || null,
        due_date_bs: vals.due_dual?.bs || null,
      };
      delete payload.due_dual;
      return (await tenantClient.post('/tenant/fees/structures', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setStructModalOpen(false);
      structForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-fee-structures'] });
    },
    onError: (err: any) => notify.error('Config Error', err?.response?.data?.message || 'Unable to save fee structure'),
  });

  const deleteStructureMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/fees/structures/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-fee-structures'] });
    },
  });

  const assignFeeMutation = useMutation({
    mutationFn: async (vals: any) => {
      if (editingAssignment) {
        return (await tenantClient.put(`/tenant/fees/assignments/${editingAssignment.id}`, vals)).data;
      }
      return (await tenantClient.post('/tenant/fees/assignments', vals)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setAssignModalOpen(false);
      setEditingAssignment(null);
      assignForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-fee-assignments'] });
    },
    onError: (err: any) => notify.error('Assign Error', err?.response?.data?.message || 'Unable to assign fee'),
  });

  const markPaidMutation = useMutation({
    mutationFn: async (id: number) =>
      (await tenantClient.put(`/tenant/fees/assignments/${id}`, { status: 'paid' })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-fee-assignments'] });
    },
    onError: (err: any) => notify.error('Payment Error', err?.response?.data?.message || 'Unable to mark as paid'),
  });

  const deleteAssignmentMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/fees/assignments/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-fee-assignments'] });
    },
    onError: (err: any) => notify.error('Delete Error', err?.response?.data?.message || 'Unable to delete assignment'),
  });

  const bulkAssignMutation = useMutation({
    mutationFn: async (vals: any) => (await tenantClient.post('/tenant/fees/assignments/bulk-batch', vals)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setBulkModalOpen(false);
      bulkForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-fee-assignments'] });
    },
    onError: (err: any) => notify.error('Bulk Assign Error', err?.response?.data?.message || 'Unable to bulk assign'),
  });

  const appendMutation = useMutation({
    mutationFn: async (vals: any) => (await tenantClient.post('/tenant/fees/structures/append', vals)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setAppendModalOpen(false);
      appendForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-fee-structures'] });
    },
    onError: (err: any) => notify.error('Append Error', err?.response?.data?.message || 'Unable to append fee'),
  });

  const feeTypes = feeTypesQuery.data || [];
  const structures = structuresQuery.data || [];
  const assignments = assignmentsQuery.data || [];
  const programs = programsQuery.data || [];
  const semesters = semestersQuery.data || [];
  const sessions = sessionsQuery.data || [];
  const courses = coursesQuery.data || [];
  const branches = branchesQuery.data || [];
  const students = studentsQuery.data || [];
  const allBatches = programs.flatMap((p: any) => (p.batches || []).map((b: any) => ({ ...b, program_name: p.name })));

  const watchedScope = Form.useWatch('scope_type', structForm);

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {FEE_HEADERS[activeTab]?.title || 'Fees & Finance'}
          </Typography.Title>
          <Typography.Text type="secondary">
            {FEE_HEADERS[activeTab]?.subtitle || 'Manage fee types and assign fees at Program, Batch, Course, Branch, or Student level.'}
          </Typography.Text>
        </div>
      </div>

      <Tabs
        activeKey={activeTab}
        renderTabBar={dedicated ? () => <></> : undefined}
        onChange={(k) => setActiveTab(k as 'setup' | 'assignments')}
        items={[
          {
            key: 'setup',
            label: (
              <span>
                <WalletOutlined /> Fee Types &amp; Multi-Way Configuration
              </span>
            ),
            children: (
              <Row gutter={[16, 16]}>
                {/* Left: Instant Fee Types */}
                <Col xs={24} lg={10}>
                  <AnimatedCard
                    title="Fee Types (Instant Manage)"
                    extra={
                      <Button
                        type="primary"
                        size="small"
                        icon={<PlusOutlined />}
                        onClick={() => {
                          setEditingType(null);
                          typeForm.resetFields();
                          typeForm.setFieldsValue({ default_cycle: 'one_time', default_amount: 0, is_active: true });
                          setTypeModalOpen(true);
                        }}
                      >
                        New Fee Type
                      </Button>
                    }
                  >
                    <Table
                      rowKey="id"
                      size="small"
                      pagination={false}
                      loading={feeTypesQuery.isLoading}
                      dataSource={feeTypes}
                      columns={[
                        {
                          title: 'Fee Head',
                          render: (_: any, t: any) => (
                            <div>
                              <strong style={{ color: '#021D6E' }}>{t.name}</strong>
                              <div style={{ fontSize: 11.5, color: '#64748B' }}>
                                {t.default_cycle.replace('_', ' ')}
                              </div>
                            </div>
                          ),
                        },
                        {
                          title: 'Default',
                          dataIndex: 'default_amount',
                          render: (a: number) => `NPR ${Number(a).toLocaleString()}`,
                        },
                        {
                          title: 'Edit',
                          width: 60,
                          render: (_: any, t: any) => (
                            <Button
                              size="small"
                              icon={<EditOutlined />}
                              onClick={() => {
                                setEditingType(t);
                                typeForm.setFieldsValue(t);
                                setTypeModalOpen(true);
                              }}
                            />
                          ),
                        },
                      ]}
                    />
                  </AnimatedCard>
                </Col>

                {/* Right: Multi-Way Fee Structures */}
                <Col xs={24} lg={14}>
                  <AnimatedCard
                    title="Fee Structures (Program / Semester / Batch / Course)"
                    extra={
                      <Space>
                        <Button
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            appendForm.resetFields();
                            appendForm.setFieldsValue({
                              fee_type_id: feeTypes[0]?.id,
                              billing_cycle: feeTypes[0]?.default_cycle || 'one_time',
                              amount: feeTypes[0]?.default_amount || 0,
                            });
                            setAppendModalOpen(true);
                          }}
                        >
                          Append to Semesters / Batches
                        </Button>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            structForm.resetFields();
                            structForm.setFieldsValue({
                              fee_type_id: feeTypes[0]?.id,
                              scope_type: 'semester',
                              billing_cycle: feeTypes[0]?.default_cycle || 'one_time',
                              amount: feeTypes[0]?.default_amount || 0,
                            });
                            setStructModalOpen(true);
                          }}
                        >
                          Configure Fee
                        </Button>
                      </Space>
                    }
                  >
                    <Table
                      rowKey="id"
                      size="small"
                      loading={structuresQuery.isLoading}
                      dataSource={structures}
                      columns={[
                        {
                          title: 'Fee Type',
                          render: (_: any, r: any) => (
                            <div>
                              <strong>{r.fee_type_name}</strong>
                              <div style={{ fontSize: 11.5, color: '#64748B' }}>{r.billing_cycle.replace('_', '-').toUpperCase()}</div>
                            </div>
                          ),
                        },
                        {
                          title: 'Assigned To (Scope)',
                          render: (_: any, r: any) => (
                            <div>
                              <Tag color="geekblue">{r.scope_type.toUpperCase()}</Tag>
                              <span>
                                {r.scope_type === 'program'
                                  ? r.program_name
                                  : r.scope_type === 'semester'
                                    ? `${r.program_name ? `${r.program_name} • ` : ''}${r.semester_name}`
                                    : r.scope_type === 'batch'
                                      ? r.batch_name
                                      : r.scope_type === 'course'
                                        ? r.course_name
                                        : r.scope_type === 'branch'
                                          ? r.branch_name
                                          : 'All Institute'}
                              </span>
                            </div>
                          ),
                        },
                        {
                          title: 'Amount',
                          dataIndex: 'amount',
                          render: (a: number) => <strong>NPR {Number(a).toLocaleString()}</strong>,
                        },
                        {
                          title: '',
                          width: 50,
                          render: (_: any, r: any) => (
                            <Popconfirm title="Remove fee structure?" onConfirm={() => deleteStructureMutation.mutate(r.id)}>
                              <Button size="small" danger icon={<DeleteOutlined />} />
                            </Popconfirm>
                          ),
                        },
                      ]}
                    />
                  </AnimatedCard>
                </Col>
              </Row>
            ),
          },
          {
            key: 'assignments',
            label: (
              <span>
                <TeamOutlined /> Student Fee Assignments &amp; Scholarships ({assignments.length})
              </span>
            ),
            children: (
              <AnimatedCard
                title="Assigned Student Fees"
                extra={
                  <Space>
                    <Button
                      icon={<TeamOutlined />}
                      onClick={() => {
                        bulkForm.resetFields();
                        bulkForm.setFieldsValue({ batch_id: allBatches[0]?.id, fee_structure_id: structures[0]?.id });
                        setBulkModalOpen(true);
                      }}
                    >
                      Bulk Assign to Batch
                    </Button>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => {
                        setEditingAssignment(null);
                        assignForm.resetFields();
                        assignForm.setFieldsValue({
                          student_profile_id: students[0]?.student_profile_id,
                          fee_type_id: feeTypes[0]?.id,
                          billing_cycle: feeTypes[0]?.default_cycle || 'one_time',
                          base_amount: feeTypes[0]?.default_amount || 0,
                          discount_amount: 0,
                        });
                        setAssignModalOpen(true);
                      }}
                    >
                      Assign Fee / Scholarship to Student
                    </Button>
                  </Space>
                }
              >
                <Table
                  rowKey="id"
                  size="small"
                  loading={assignmentsQuery.isLoading}
                  dataSource={assignments}
                  columns={[
                    {
                      title: 'Student',
                      render: (_: any, r: any) => (
                        <div>
                          <strong style={{ color: '#021D6E' }}>{r.student_name}</strong>
                          {r.batch_name && (
                            <div style={{ fontSize: 12, color: '#64748B' }}>{r.batch_name}</div>
                          )}
                        </div>
                      ),
                    },
                    {
                      title: 'Fee Type',
                      render: (_: any, r: any) => (
                        <span>
                          {r.fee_type_name} <Tag>{r.billing_cycle.replace('_', '-')}</Tag>
                        </span>
                      ),
                    },
                    { title: 'Base', dataIndex: 'base_amount', render: (v: number) => `NPR ${Number(v).toLocaleString()}` },
                    {
                      title: 'Discount / Scholarship',
                      render: (_: any, r: any) =>
                        Number(r.discount_amount) > 0 ? (
                          <span style={{ color: '#16A34A' }}>
                            -NPR {Number(r.discount_amount).toLocaleString()} {r.discount_reason ? `(${r.discount_reason})` : ''}
                          </span>
                        ) : (
                          '—'
                        ),
                    },
                    { title: 'Net Payable', dataIndex: 'net_amount', render: (v: number) => <strong>NPR {Number(v).toLocaleString()}</strong> },
                    { title: 'Status', dataIndex: 'status', render: (s: string) => <StatusBadge status={s} /> },
                    {
                      title: 'Actions',
                      align: 'right',
                      render: (_: any, r: any) => (
                        <Space size={4}>
                          {r.status !== 'paid' && (
                            <Button
                              size="small"
                              type="primary"
                              ghost
                              loading={markPaidMutation.isPending}
                              onClick={() => markPaidMutation.mutate(r.id)}
                            >
                              Mark Paid
                            </Button>
                          )}
                          <Button
                            size="small"
                            icon={<EditOutlined />}
                            onClick={() => {
                              setEditingAssignment(r);
                              assignForm.setFieldsValue({
                                student_profile_id: r.student_profile_id,
                                fee_type_id: r.fee_type_id,
                                academic_session_id: r.academic_session_id || undefined,
                                billing_cycle: r.billing_cycle,
                                base_amount: Number(r.base_amount),
                                discount_amount: Number(r.discount_amount || 0),
                                discount_reason: r.discount_reason || '',
                                status: r.status,
                              });
                              setAssignModalOpen(true);
                            }}
                          />
                          <Popconfirm
                            title="Delete this fee assignment?"
                            okText="Delete"
                            okButtonProps={{ danger: true }}
                            onConfirm={() => deleteAssignmentMutation.mutate(r.id)}
                          >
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
        ]}
      />

      {/* Fee Type Modal */}
      <Modal
        title={editingType ? `Edit Fee Type: ${editingType.name}` : 'Create Fee Type'}
        open={typeModalOpen}
        onCancel={() => setTypeModalOpen(false)}
        onOk={() => typeForm.submit()}
        confirmLoading={saveTypeMutation.isPending}
      >
        <Form form={typeForm} layout="vertical" onFinish={(v) => saveTypeMutation.mutate(v)}>
          <Form.Item name="name" label="Fee Name (English)" rules={[{ required: true }]}>
            <Input placeholder="e.g. Library & Exam Fee" />
          </Form.Item>
          <Form.Item name="name_np" label="Fee Name (नेपाली)">
            <Input placeholder="e.g. पुस्तकालय तथा परीक्षा शुल्क" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="default_cycle" label="Default Cycle" rules={[{ required: true }]}>
                <Select options={BILLING_CYCLES} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="default_amount" label="Default Amount (NPR)">
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="is_refundable" label="Refundable" valuePropName="checked">
                <Switch />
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

      {/* Fee Structure Modal */}
      <Modal
        title="Configure Fee Structure"
        open={structModalOpen}
        onCancel={() => setStructModalOpen(false)}
        onOk={() => structForm.submit()}
        confirmLoading={saveStructureMutation.isPending}
        width={640}
      >
        <Form form={structForm} layout="vertical" onFinish={(v) => saveStructureMutation.mutate(v)}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="fee_type_id" label="Fee Type" rules={[{ required: true }]}>
                <Select
                  onChange={(id) => {
                    const ft = feeTypes.find((t: any) => t.id === id);
                    if (ft) {
                      structForm.setFieldsValue({ billing_cycle: ft.default_cycle, amount: ft.default_amount });
                    }
                  }}
                  options={feeTypes.map((t: any) => ({ value: t.id, label: t.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="scope_type" label="Assign Level (Scope)" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'institution', label: 'Whole Institution' },
                    { value: 'branch', label: 'Specific Branch' },
                    { value: 'program', label: 'Specific Program' },
                    { value: 'semester', label: 'Specific Semester / Term' },
                    { value: 'batch', label: 'Specific Batch / Intake' },
                    { value: 'course', label: 'Specific Course / Subject' },
                  ]}
                />
              </Form.Item>
            </Col>

            {watchedScope === 'branch' && (
              <Col span={24}>
                <Form.Item name="branch_id" label="Select Branch" rules={[{ required: true }]}>
                  <Select options={branches.map((b: any) => ({ value: b.id, label: b.name }))} />
                </Form.Item>
              </Col>
            )}
            {watchedScope === 'program' && (
              <Col span={24}>
                <Form.Item name="program_id" label="Select Program" rules={[{ required: true }]}>
                  <Select options={programs.map((p: any) => ({ value: p.id, label: p.name }))} />
                </Form.Item>
              </Col>
            )}
            {watchedScope === 'semester' && (
              <Col span={24}>
                <Form.Item name="semester_id" label="Select Program Semester / Phase" rules={[{ required: true }]}>
                  <Select
                    showSearch
                    optionFilterProp="label"
                    options={semesters.map((s: any) => ({ value: s.id, label: `${s.program_name} — ${s.name}` }))}
                  />
                </Form.Item>
              </Col>
            )}
            {watchedScope === 'batch' && (
              <Col span={24}>
                <Form.Item name="batch_id" label="Select Batch" rules={[{ required: true }]}>
                  <Select options={allBatches.map((b: any) => ({ value: b.id, label: `${b.program_name} — ${b.name}` }))} />
                </Form.Item>
              </Col>
            )}
            {watchedScope === 'course' && (
              <Col span={24}>
                <Form.Item name="course_id" label="Select Course / Subject" rules={[{ required: true }]}>
                  <Select options={courses.map((c: any) => ({ value: c.id, label: c.name }))} />
                </Form.Item>
              </Col>
            )}

            <Col span={12}>
              <Form.Item name="billing_cycle" label="Billing Cycle" rules={[{ required: true }]}>
                <Select options={BILLING_CYCLES} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="amount" label="Amount (NPR)" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Collapse
                size="small"
                items={[
                  {
                    key: 'optional',
                    label: 'Academic Session & Due Date (Optional)',
                    children: (
                      <Row gutter={12}>
                        <Col span={24}>
                          <Form.Item name="academic_session_id" label="Academic Session">
                            <Select
                              allowClear
                              placeholder="Optional"
                              options={sessions.map((s: any) => ({ value: s.id, label: s.name }))}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={24}>
                          <Form.Item name="due_dual" label="Due Date (AD & BS)">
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

      {/* Assign Student Fee Modal */}
      <Modal
        title={editingAssignment ? 'Correct / Update Assigned Fee' : 'Assign Fee / Scholarship to Student'}
        open={assignModalOpen}
        onCancel={() => {
          setAssignModalOpen(false);
          setEditingAssignment(null);
        }}
        onOk={() => assignForm.submit()}
        confirmLoading={assignFeeMutation.isPending}
      >
        <Form form={assignForm} layout="vertical" onFinish={(v) => assignFeeMutation.mutate(v)}>
          <Form.Item name="student_profile_id" label="Student" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={students
                .filter((s: any) => s.student_profile_id)
                .map((s: any) => ({ value: s.student_profile_id, label: s.full_name_en }))}
            />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="fee_type_id" label="Fee Type" rules={[{ required: true }]}>
                <Select
                  onChange={(id) => {
                    const ft = feeTypes.find((t: any) => t.id === id);
                    if (ft) {
                      assignForm.setFieldsValue({ billing_cycle: ft.default_cycle, base_amount: ft.default_amount });
                    }
                  }}
                  options={feeTypes.map((t: any) => ({ value: t.id, label: t.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="academic_session_id" label="Academic Session (Optional — for Session Year-wise Fee Revision)">
                <Select
                  allowClear
                  placeholder="Leave empty for default, or select e.g. 2082-BS / 2083-BS"
                  options={sessions.map((s: any) => ({ value: s.id, label: `${s.code} — ${s.name}` }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="billing_cycle" label="Billing Cycle" rules={[{ required: true }]}>
                <Select options={BILLING_CYCLES} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="base_amount" label="Base Amount (NPR)" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="discount_amount"
                label="Scholarship / Discount (NPR)"
                dependencies={['base_amount']}
                rules={[
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const base = Number(getFieldValue('base_amount') || 0);
                      const disc = Number(value || 0);
                      if (disc > base) {
                        return Promise.reject(new Error(`Discount cannot exceed base amount (NPR ${base})`));
                      }
                      return Promise.resolve();
                    },
                  }),
                ]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            {editingAssignment && (
              <Col span={12}>
                <Form.Item name="status" label="Status">
                  <Select
                    options={[
                      { value: 'assigned', label: 'Assigned' },
                      { value: 'invoiced', label: 'Invoiced' },
                      { value: 'paid', label: 'Paid' },
                      { value: 'waived', label: 'Waived' },
                    ]}
                  />
                </Form.Item>
              </Col>
            )}
          </Row>
          <Form.Item name="discount_reason" label="Scholarship / Discount Reason">
            <Input placeholder="e.g. Merit 50% Scholarship" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Bulk Assign Batch Modal */}
      <Modal
        title="Bulk Assign Fee Structure to Batch"
        open={bulkModalOpen}
        onCancel={() => setBulkModalOpen(false)}
        onOk={() => bulkForm.submit()}
        confirmLoading={bulkAssignMutation.isPending}
      >
        <Form form={bulkForm} layout="vertical" onFinish={(v) => bulkAssignMutation.mutate(v)}>
          <Form.Item name="batch_id" label="Target Batch" rules={[{ required: true }]}>
            <Select options={allBatches.map((b: any) => ({ value: b.id, label: `${b.program_name} — ${b.name}` }))} />
          </Form.Item>
          <Form.Item name="fee_structure_id" label="Fee Structure to Apply" rules={[{ required: true }]}>
            <Select
              options={structures.map((s: any) => ({
                value: s.id,
                label: `${s.fee_type_name} — NPR ${s.amount} (${s.scope_type})`,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>
      {/* Append Fee to Multiple Semesters / Batches / Courses Modal */}
      <Modal
        title="Append Any Fee to Semesters, Batches & Courses"
        open={appendModalOpen}
        onCancel={() => setAppendModalOpen(false)}
        onOk={() => appendForm.submit()}
        confirmLoading={appendMutation.isPending}
        width={680}
      >
        <Form form={appendForm} layout="vertical" onFinish={(v) => appendMutation.mutate(v)}>
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item name="fee_type_id" label="Fee Type (Exam, Lab, Tuition, etc.)" rules={[{ required: true }]}>
                <Select
                  onChange={(id) => {
                    const ft = feeTypes.find((t: any) => t.id === id);
                    if (ft) {
                      appendForm.setFieldsValue({ billing_cycle: ft.default_cycle, amount: ft.default_amount });
                    }
                  }}
                  options={feeTypes.map((t: any) => ({ value: t.id, label: t.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={7}>
              <Form.Item name="billing_cycle" label="Cycle" rules={[{ required: true }]}>
                <Select options={BILLING_CYCLES} />
              </Form.Item>
            </Col>
            <Col span={7}>
              <Form.Item name="amount" label="Amount (NPR)" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="semester_ids" label="Append to Semesters (Select multiple)">
                <Select
                  mode="multiple"
                  allowClear
                  placeholder="Select semesters (e.g. Sem 1, Sem 2, Sem 3)"
                  options={semesters.map((s: any) => ({ value: s.id, label: `${s.program_name} — ${s.name}` }))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="batch_ids" label="Append to Batches (Select multiple)">
                <Select
                  mode="multiple"
                  allowClear
                  placeholder="Select batches"
                  options={allBatches.map((b: any) => ({ value: b.id, label: `${b.program_name} — ${b.name}` }))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="course_ids" label="Append to Courses / Subjects (Select multiple)">
                <Select
                  mode="multiple"
                  allowClear
                  placeholder="Select courses"
                  options={courses.map((c: any) => ({ value: c.id, label: c.name }))}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </AnimatedPage>
  );
};
