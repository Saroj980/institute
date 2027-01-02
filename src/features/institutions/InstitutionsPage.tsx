import React, { useState } from 'react';
import { BankOutlined, EditOutlined, EyeOutlined, GlobalOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Avatar,
  Button,
  Col,
  Descriptions,
  Divider,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  Upload,
} from 'antd';
import { apiClient } from '../../shared/api/client';
import {
  AnimatedCard,
  AnimatedPage,
  DistributionInfographic,
  DualDateText,
  ProvisioningInfographic,
  RingStatInfographic,
  StatusBadge,
  notify,
} from '../../widgets';

const STATUS_COLORS: Record<string, string> = {
  active: 'success',
  provisioning: 'processing',
  pending: 'warning',
  suspended: 'error',
  archived: 'default',
};

export const InstitutionsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [typeFilter, setTypeFilter] = useState<number | undefined>();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingInst, setEditingInst] = useState<any | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedProvince, setSelectedProvince] = useState<number | undefined>();
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();

  const institutionsQuery = useQuery({
    queryKey: ['institutions', search, statusFilter, typeFilter],
    queryFn: async () =>
      (
        await apiClient.get('/institutions', {
          params: {
            search: search || undefined,
            status: statusFilter,
            institution_type_id: typeFilter,
          },
        })
      ).data,
  });

  const typesQuery = useQuery({
    queryKey: ['institution-types'],
    queryFn: async () => (await apiClient.get<{ data: any[] }>('/institutions/types')).data.data,
  });

  const provincesQuery = useQuery({
    queryKey: ['provinces'],
    queryFn: async () => (await apiClient.get<{ data: any[] }>('/regions/provinces')).data.data,
  });

  const districtsQuery = useQuery({
    queryKey: ['districts-select', selectedProvince],
    queryFn: async () =>
      (
        await apiClient.get<{ data: any[] }>('/regions/districts', {
          params: { province_id: selectedProvince },
        })
      ).data.data,
  });

  const catalogueQuery = useQuery({
    queryKey: ['module-catalogue'],
    queryFn: async () => (await apiClient.get<{ modules: any[]; plans: any[] }>('/catalogue/modules')).data,
  });

  const detailQuery = useQuery({
    queryKey: ['institution-detail', selectedId],
    enabled: selectedId !== null,
    queryFn: async () => (await apiClient.get<{ data: any }>(`/institutions/${selectedId}`)).data.data,
  });

  const createMutation = useMutation({
    mutationFn: async (values: any) => (await apiClient.post('/institutions', values)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setCreateOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['institutions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: any) => {
      notify.error('Provisioning Failed', err?.response?.data?.message || 'Unable to provision institution.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, values }: { id: number; values: any }) =>
      (await apiClient.put(`/institutions/${id}`, values)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setEditingInst(null);
      queryClient.invalidateQueries({ queryKey: ['institutions'] });
      queryClient.invalidateQueries({ queryKey: ['institution-detail', selectedId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: any) => notify.error('Update Failed', err?.response?.data?.message || 'Unable to update institution'),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) =>
      (await apiClient.patch(`/institutions/${id}/status`, { status })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['institutions'] });
      queryClient.invalidateQueries({ queryKey: ['institution-detail', selectedId] });
    },
  });

  const entitlementMutation = useMutation({
    mutationFn: async ({ id, module_id, status }: { id: number; module_id: number; status: string }) =>
      (await apiClient.post(`/institutions/${id}/entitlements`, { module_id, status })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['institution-detail', selectedId] });
    },
  });

  const handleLogoUpload = async (instId: number, file: File) => {
    const fd = new FormData();
    fd.append('logo', file);
    try {
      const res = await apiClient.post(`/institutions/${instId}/logo`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      notify.fromApiResponse(res.data);
      editForm.setFieldValue('logo_url', res.data.logo_url);
      queryClient.invalidateQueries({ queryKey: ['institutions'] });
    } catch (err: any) {
      notify.error('Logo Upload Failed', err?.response?.data?.message || 'Upload error');
    }
    return false;
  };

  const detail = detailQuery.data;
  const rows = institutionsQuery.data?.data || [];
  const totalInst = institutionsQuery.data?.total ?? rows.length;
  const activeCount = rows.filter((r: any) => r.status === 'active').length;
  const suspendedCount = rows.filter((r: any) => r.status === 'suspended').length;
  const pendingCount = rows.filter((r: any) => r.status === 'pending' || r.status === 'provisioning').length;
  const activePct = rows.length > 0 ? (activeCount / rows.length) * 100 : 100;

  return (
    <AnimatedPage>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Institutions & Tenant Provisioning
          </Typography.Title>
          <Typography.Text type="secondary">
            Manage school profiles, websites, logos, subscription plans, durations, and isolated tenant databases.
          </Typography.Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            form.resetFields();
            form.setFieldsValue({ duration_months: 12 });
            setCreateOpen(true);
          }}
        >
          Provision Institution
        </Button>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={8}>
          <RingStatInfographic
            title="Active Institutions"
            percent={activePct}
            caption={`${activeCount} of ${totalInst} institutions active`}
            strokeColor="#12B76A"
          />
        </Col>
        <Col xs={24} md={16}>
          <DistributionInfographic
            title="Tenant Status Breakdown"
            subtitle="Live registry distribution across provisioned institutions"
            segments={[
              { label: 'Active', count: activeCount, color: '#12B76A' },
              { label: 'Pending / Provisioning', count: pendingCount, color: '#F79009' },
              { label: 'Suspended', count: suspendedCount, color: '#F04438' },
            ]}
          />
        </Col>
      </Row>

      <AnimatedCard>
        <Space wrap style={{ marginBottom: 16 }}>
          <Input.Search
            allowClear
            placeholder="Search name, code, subdomain..."
            style={{ width: 260 }}
            onSearch={(val) => setSearch(val)}
          />
          <Select
            allowClear
            placeholder="Institution Type"
            style={{ width: 190 }}
            value={typeFilter}
            onChange={setTypeFilter}
            options={(typesQuery.data || []).map((t) => ({ value: t.id, label: t.name }))}
          />
          <Select
            allowClear
            placeholder="Status"
            style={{ width: 150 }}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'suspended', label: 'Suspended' },
              { value: 'pending', label: 'Pending' },
            ]}
          />
        </Space>

        <Table
          rowKey="id"
          loading={institutionsQuery.isLoading}
          dataSource={rows}
          columns={[
            {
              title: 'School / Institution',
              render: (_, r: any) => (
                <Space size={10}>
                  <Avatar
                    src={r.logo_url || undefined}
                    icon={<BankOutlined />}
                    style={{ backgroundColor: '#EEF2FF', color: '#032DA1' }}
                  />
                  <div>
                    <Space size={6}>
                      <Tag color="blue" style={{ margin: 0 }}>{r.code}</Tag>
                      <Typography.Text strong>{r.name}</Typography.Text>
                    </Space>
                    <div style={{ fontSize: 12, color: '#64748B' }}>
                      {r.website ? (
                        <a href={r.website} target="_blank" rel="noreferrer">
                          <GlobalOutlined /> {r.website}
                        </a>
                      ) : (
                        `${r.subdomain}.bblearnplus.com`
                      )}
                    </div>
                  </div>
                </Space>
              ),
            },
            { title: 'Type', render: (_, r: any) => <Tag>{r.type?.name}</Tag> },
            {
              title: 'Subscription & Duration',
              render: (_, r: any) =>
                r.active_subscription ? (
                  <div>
                    <Tag color="purple">{r.active_subscription.plan_name}</Tag>
                    <div style={{ fontSize: 11.5, color: '#64748B' }}>
                      <DualDateText value={r.active_subscription.ends_at} inline />
                    </div>
                  </div>
                ) : (
                  <Tag>No plan</Tag>
                ),
            },
            {
              title: 'Tenant DB',
              render: (_, r: any) => (
                <code>{r.database_assignment?.tenant_database?.database_name || '—'}</code>
              ),
            },
            {
              title: 'School Usage & Counts',
              render: (_, r: any) => (
                <Space size={4} wrap>
                  <Tag color="blue" style={{ margin: 0 }}>
                    {r.stats?.students_count ?? 0} Students
                  </Tag>
                  <Tag color="cyan" style={{ margin: 0 }}>
                    {r.stats?.instructors_count ?? 0} Teachers
                  </Tag>
                  <Tag color="gold" style={{ margin: 0 }}>
                    {r.stats?.db_size_mb !== null && r.stats?.db_size_mb !== undefined ? `${r.stats.db_size_mb} MB` : '—'}
                  </Tag>
                </Space>
              ),
            },
            {
              title: 'Status',
              dataIndex: 'status',
              render: (s: string) => <StatusBadge status={s} />,
            },
            {
              title: 'Actions',
              render: (_, r: any) => (
                <Space>
                  <Button
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => {
                      setEditingInst(r);
                      setSelectedProvince(r.province_id);
                      editForm.setFieldsValue({
                        ...r,
                        plan_id: r.active_subscription?.plan_id,
                        duration_months: 12,
                      });
                    }}
                  >
                    Edit
                  </Button>
                  <Button size="small" type="primary" ghost icon={<EyeOutlined />} onClick={() => setSelectedId(r.id)}>
                    Details
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      </AnimatedCard>

      {/* Provision New Institution Modal */}
      <Modal
        title="Provision New Institution"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Create & Provision"
        width={900}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => createMutation.mutate({ ...values, activate: true })}
        >
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="Institution Name" name="name" rules={[{ required: true }]}>
                <Input prefix={<BankOutlined />} placeholder="e.g. Himalayan Secondary School" />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="Custom Code (Optional)" name="code">
                <Input placeholder="Auto (e.g. BBN002)" />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="Institution Type" name="institution_type_id" rules={[{ required: true }]}>
                <Select
                  placeholder="Select type"
                  options={(typesQuery.data || []).map((t) => ({ value: t.id, label: t.name }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item label="Website URL" name="website">
                <Input prefix={<GlobalOutlined />} placeholder="https://school.edu.np" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Logo URL" name="logo_url">
                <Input placeholder="https://.../logo.png" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Contact Phone" name="contact_phone">
                <Input placeholder="+977-98..." />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item label="Subscription Plan" name="plan_id">
                <Select
                  placeholder="Default Standard"
                  options={(catalogueQuery.data?.plans || []).map((p: any) => ({
                    value: p.id,
                    label: `${p.name} (NPR ${p.price_npr.toLocaleString()})`,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={4}>
              <Form.Item label="Duration (Months)" name="duration_months">
                <InputNumber min={1} max={60} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="Province" name="province_id">
                <Select
                  allowClear
                  placeholder="Province"
                  onChange={(val) => {
                    setSelectedProvince(val);
                    form.setFieldValue('district_id', undefined);
                  }}
                  options={(provincesQuery.data || []).map((p: any) => ({ value: p.id, label: p.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="District" name="district_id">
                <Select
                  allowClear
                  placeholder="District"
                  options={(districtsQuery.data || []).map((d: any) => ({ value: d.id, label: d.name }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Divider>Initial Institution Administrator</Divider>

          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item label="Admin Full Name" name="admin_name" rules={[{ required: true }]}>
                <Input placeholder="e.g. Ram Bahadur Thapa" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Admin Email" name="admin_email" rules={[{ required: true, type: 'email' }]}>
                <Input placeholder="principal@school.edu.np" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Initial Password" name="admin_password" rules={[{ required: true, min: 8 }]}>
                <Input.Password placeholder="Min 8 characters" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Edit Institution Modal */}
      <Modal
        title={editingInst ? `Edit Institution: ${editingInst.name}` : 'Edit Institution'}
        open={!!editingInst}
        onCancel={() => setEditingInst(null)}
        onOk={() => editForm.submit()}
        confirmLoading={updateMutation.isPending}
        width={880}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={(values) => editingInst && updateMutation.mutate({ id: editingInst.id, values })}
        >
          <Row gutter={16}>
            <Col xs={24} md={14}>
              <Form.Item label="Institution Name" name="name" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={10}>
              <Form.Item label="Institution Type" name="institution_type_id" rules={[{ required: true }]}>
                <Select options={(typesQuery.data || []).map((t) => ({ value: t.id, label: t.name }))} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="Website URL" name="website">
                <Input prefix={<GlobalOutlined />} placeholder="https://school.edu.np" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Logo URL (or upload below)" name="logo_url">
                <Input placeholder="https://.../logo.png" />
              </Form.Item>
            </Col>
          </Row>

          {editingInst && (
            <div style={{ marginBottom: 16 }}>
              <Upload
                accept="image/*"
                showUploadList={false}
                beforeUpload={(file) => handleLogoUpload(editingInst.id, file)}
              >
                <Button icon={<UploadOutlined />}>Upload School Logo File</Button>
              </Upload>
            </div>
          )}

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="Subdomain" name="subdomain">
                <Input addonAfter=".bblearnplus.com" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Custom Domain" name="custom_domain">
                <Input placeholder="portal.school.edu.np" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item label="Subscription Plan" name="plan_id">
                <Select
                  allowClear
                  options={(catalogueQuery.data?.plans || []).map((p: any) => ({
                    value: p.id,
                    label: `${p.name} (NPR ${p.price_npr.toLocaleString()})`,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={4}>
              <Form.Item label="Duration (Mo)" name="duration_months">
                <InputNumber min={1} max={60} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="Province" name="province_id">
                <Select
                  allowClear
                  onChange={(val) => {
                    setSelectedProvince(val);
                    editForm.setFieldValue('district_id', undefined);
                  }}
                  options={(provincesQuery.data || []).map((p: any) => ({ value: p.id, label: p.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="District" name="district_id">
                <Select
                  allowClear
                  options={(districtsQuery.data || []).map((d: any) => ({ value: d.id, label: d.name }))}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Drawer
        title={detail ? `${detail.name} (${detail.code})` : 'Institution Details'}
        open={selectedId !== null}
        onClose={() => setSelectedId(null)}
        width={640}
      >
        {detail && (
          <>
            <Space style={{ marginBottom: 16 }}>
              <Tag color={STATUS_COLORS[detail.status]}>{detail.status.toUpperCase()}</Tag>
              {detail.status === 'active' ? (
                <Button
                  danger
                  size="small"
                  loading={statusMutation.isPending}
                  onClick={() => statusMutation.mutate({ id: detail.id, status: 'suspended' })}
                >
                  Suspend Institution
                </Button>
              ) : (
                <Button
                  type="primary"
                  size="small"
                  loading={statusMutation.isPending}
                  onClick={() => statusMutation.mutate({ id: detail.id, status: 'active' })}
                >
                  Activate Institution
                </Button>
              )}
            </Space>

            {detail.stats && (
              <div
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: 12,
                  padding: 14,
                  marginBottom: 16,
                }}
              >
                <Typography.Text strong style={{ display: 'block', marginBottom: 12, color: '#021D6E' }}>
                  Live School &amp; Database Summary
                </Typography.Text>
                <Row gutter={[10, 10]}>
                  {[
                    { label: 'Students', val: detail.stats.students_count ?? 0, color: '#032DA1', bg: '#EEF2FF' },
                    { label: 'Teachers', val: detail.stats.instructors_count ?? 0, color: '#0D9488', bg: '#F0FDFA' },
                    { label: 'Staff', val: detail.stats.staff_count ?? 0, color: '#7C3AED', bg: '#F5F3FF' },
                    {
                      label: 'DB Size',
                      val: detail.stats.db_size_mb !== null && detail.stats.db_size_mb !== undefined ? `${detail.stats.db_size_mb} MB` : '—',
                      color: '#D97706',
                      bg: '#FFFBEB',
                    },
                    { label: 'Programs', val: detail.stats.programs_count ?? 0, color: '#1E293B', bg: '#FFFFFF' },
                    { label: 'Courses', val: detail.stats.courses_count ?? 0, color: '#1E293B', bg: '#FFFFFF' },
                    { label: 'Exams', val: detail.stats.exams_count ?? 0, color: '#1E293B', bg: '#FFFFFF' },
                    { label: 'Portal Users', val: detail.stats.users_count ?? 0, color: '#1E293B', bg: '#FFFFFF' },
                  ].map((item) => (
                    <Col xs={12} sm={6} key={item.label}>
                      <div
                        style={{
                          background: item.bg,
                          border: '1px solid #E2E8F0',
                          borderRadius: 10,
                          padding: '10px 12px',
                        }}
                      >
                        <div style={{ fontSize: 11, color: '#64748B', fontWeight: 500 }}>{item.label}</div>
                        <div style={{ fontSize: 17, fontWeight: 700, color: item.color, marginTop: 2 }}>{item.val}</div>
                      </div>
                    </Col>
                  ))}
                </Row>
              </div>
            )}

            <Descriptions bordered size="small" column={1} style={{ marginBottom: 20 }}>
              <Descriptions.Item label="UUID"><code>{detail.uuid}</code></Descriptions.Item>
              <Descriptions.Item label="Type">{detail.type?.name}</Descriptions.Item>
              <Descriptions.Item label="Website">{detail.website || '—'}</Descriptions.Item>
              <Descriptions.Item label="Location">
                {[detail.district?.name, detail.province?.name].filter(Boolean).join(', ') || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Tenant DB">
                <code>{detail.database_assignment?.tenant_database?.database_name || '—'}</code>
              </Descriptions.Item>
              <Descriptions.Item label="DB Status">
                {detail.database_assignment?.tenant_database?.status || '—'}
              </Descriptions.Item>
            </Descriptions>

            {detail.provisioning_jobs?.[0]?.steps_log?.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <Typography.Title level={5}>Provisioning Pipeline</Typography.Title>
                <ProvisioningInfographic steps={detail.provisioning_jobs[0].steps_log} />
              </div>
            )}

            <Typography.Title level={5}>Module Entitlements</Typography.Title>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={catalogueQuery.data?.modules || []}
              columns={[
                { title: 'Module', dataIndex: 'name' },
                {
                  title: 'Enabled',
                  render: (_, mod: any) => {
                    const ent = (detail.entitlements || []).find((e: any) => e.module_id === mod.id);
                    const checked = ent?.status === 'enabled';
                    return (
                      <Switch
                        checked={checked}
                        loading={entitlementMutation.isPending}
                        onChange={(val) =>
                          entitlementMutation.mutate({
                            id: detail.id,
                            module_id: mod.id,
                            status: val ? 'enabled' : 'disabled',
                          })
                        }
                      />
                    );
                  },
                },
              ]}
            />
          </>
        )}
      </Drawer>
    </AnimatedPage>
  );
};
