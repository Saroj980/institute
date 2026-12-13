import React, { useState } from 'react';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Col, Form, Input, Modal, Row, Select, Space, Table, Tag, Typography } from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, StatusBadge, notify } from '../../widgets';

export const TenantBranchesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [provinceId, setProvinceId] = useState<number | undefined>();
  const [districtId, setDistrictId] = useState<number | undefined>();
  const [form] = Form.useForm();

  const branchesQuery = useQuery({
    queryKey: ['tenant-branches'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/branches')).data.data,
  });

  const provincesQuery = useQuery({
    queryKey: ['tenant-provinces'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/regions/provinces')).data.data,
  });

  const districtsQuery = useQuery({
    queryKey: ['tenant-districts', provinceId],
    enabled: !!provinceId,
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/regions/districts', { params: { province_id: provinceId } })).data.data,
  });

  const municipalitiesQuery = useQuery({
    queryKey: ['tenant-municipalities', districtId],
    enabled: !!districtId,
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/regions/municipalities', { params: { district_id: districtId } })).data.data,
  });

  const saveMutation = useMutation({
    mutationFn: async (values: any) => {
      if (editing) {
        return (await tenantClient.put(`/tenant/branches/${editing.id}`, values)).data;
      }
      return (await tenantClient.post('/tenant/branches', values)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setModalOpen(false);
      setEditing(null);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-branches'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Unable to save branch'),
  });

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Institution Branches
          </Typography.Title>
          <Typography.Text type="secondary">
            Manage campus locations under one isolated tenant database with Nepal administrative regions.
          </Typography.Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setEditing(null);
            setProvinceId(undefined);
            setDistrictId(undefined);
            form.resetFields();
            form.setFieldsValue({ status: 'active' });
            setModalOpen(true);
          }}
        >
          Add Branch
        </Button>
      </div>

      <AnimatedCard>
        <Table
          rowKey="id"
          loading={branchesQuery.isLoading}
          dataSource={branchesQuery.data || []}
          pagination={false}
          columns={[
            {
              title: 'Branch',
              render: (_, r: any) => (
                <Space>
                  <Tag color="blue">{r.code}</Tag>
                  <div>
                    <Typography.Text strong>{r.name}</Typography.Text>
                    {r.is_main && <Tag color="purple" style={{ marginLeft: 8 }}>Main</Tag>}
                    {r.name_np && <div style={{ fontSize: 12, color: '#64748B' }}>{r.name_np}</div>}
                  </div>
                </Space>
              ),
            },
            { title: 'Phone', dataIndex: 'phone', render: (p) => p || '—' },
            {
              title: 'Location',
              render: (_, r: any) =>
                [r.municipality_name, r.ward_number ? `Ward ${r.ward_number}` : null, r.district_name, r.province_name]
                  .filter(Boolean)
                  .join(', ') || r.address_line || '—',
            },
            { title: 'Status', dataIndex: 'status', render: (s) => <StatusBadge status={s} /> },
            {
              title: 'Actions',
              render: (_, r: any) => (
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => {
                    setEditing(r);
                    setProvinceId(r.province_id ?? undefined);
                    setDistrictId(r.district_id ?? undefined);
                    form.setFieldsValue(r);
                    setModalOpen(true);
                  }}
                >
                  Edit
                </Button>
              ),
            },
          ]}
        />
      </AnimatedCard>

      <Modal
        title={editing ? `Edit Branch: ${editing.name}` : 'Create New Branch'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        width={860}
      >
        <Form form={form} layout="vertical" onFinish={(vals) => saveMutation.mutate(vals)}>
          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item label="Branch Code" name="code" rules={[{ required: true }]}>
                <Input disabled={!!editing} placeholder="e.g. KTM01" style={{ textTransform: 'uppercase' }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Branch Name (English)" name="name" rules={[{ required: true }]}>
                <Input placeholder="e.g. Baneshwor Campus" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Branch Name (Nepali)" name="name_np">
                <Input placeholder="e.g. बानेश्वर शाखा" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item label="Phone (String / +977)" name="phone">
                <Input placeholder="+9779812345678" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Email" name="email" rules={[{ type: 'email' }]}>
                <Input placeholder="branch@school.edu.np" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Status" name="status" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Inactive' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={6}>
              <Form.Item label="Province" name="province_id">
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  onChange={(val) => {
                    setProvinceId(val);
                    setDistrictId(undefined);
                    form.setFieldsValue({ district_id: undefined, municipality_id: undefined });
                  }}
                  options={(provincesQuery.data || []).map((p: any) => ({ value: p.id, label: p.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="District" name="district_id">
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  onChange={(val) => {
                    setDistrictId(val);
                    form.setFieldValue('municipality_id', undefined);
                  }}
                  options={(districtsQuery.data || []).map((d: any) => ({ value: d.id, label: d.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Municipality / Rural Mun." name="municipality_id">
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={(municipalitiesQuery.data || []).map((m: any) => ({ value: m.id, label: m.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={4}>
              <Form.Item label="Ward No." name="ward_number">
                <Input placeholder="e.g. 10" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Tole / Street Address" name="address_line">
            <Input placeholder="Street / Tole / Landmark" />
          </Form.Item>
        </Form>
      </Modal>
    </AnimatedPage>
  );
};
