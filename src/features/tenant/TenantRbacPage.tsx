import React, { useState } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Col, Form, Input, Modal, Row, Select, Space, Table, Tabs, Tag, Typography } from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { useTenantAuth } from '../../shared/auth/TenantAuthContext';
import { AnimatedCard, AnimatedPage, StatusBadge, notify } from '../../widgets';

export const TenantRbacPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { branches } = useTenantAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [roleForm] = Form.useForm();

  const rolesQuery = useQuery({
    queryKey: ['tenant-roles'],
    queryFn: async () => (await tenantClient.get<{ roles: any[]; permissions: any[] }>('/tenant/roles')).data,
  });

  const usersQuery = useQuery({
    queryKey: ['tenant-users'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/users')).data.data,
  });

  const createUserMutation = useMutation({
    mutationFn: async (values: any) => (await tenantClient.post('/tenant/users', values)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setModalOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-users'] });
    },
    onError: (err: any) => notify.error('Failed', err?.response?.data?.message || 'Unable to create user'),
  });

  const createRoleMutation = useMutation({
    mutationFn: async (values: any) => (await tenantClient.post('/tenant/roles', values)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setRoleModalOpen(false);
      roleForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-roles'] });
    },
    onError: (err: any) => notify.error('Failed', err?.response?.data?.message || 'Unable to create role'),
  });

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Institution Roles &amp; Users
          </Typography.Title>
          <Typography.Text type="secondary">
            Manage branch-scoped users across the 10 standard education roles.
          </Typography.Text>
        </div>
        <Space>
          <Button icon={<PlusOutlined />} onClick={() => setRoleModalOpen(true)}>
            Create Custom Role
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            Add Institution User
          </Button>
        </Space>
      </div>

      <AnimatedCard>
        <Tabs
          items={[
            {
              key: 'users',
              label: `Users (${usersQuery.data?.length ?? 0})`,
              children: (
                <Table
                  rowKey="id"
                  loading={usersQuery.isLoading}
                  dataSource={usersQuery.data || []}
                  columns={[
                    { title: 'Name', dataIndex: 'name' },
                    { title: 'Email', dataIndex: 'email' },
                    {
                      title: 'Assigned Roles & Branch Scope',
                      render: (_, r: any) => (
                        <Space wrap>
                          {(r.role_assignments || []).map((a: any) => (
                            <Tag color="blue" key={a.id}>
                              {a.role_name} ({a.branch_code || 'All Branches'})
                            </Tag>
                          ))}
                        </Space>
                      ),
                    },
                    { title: 'Status', dataIndex: 'is_active', render: (a) => <StatusBadge status={a ? 'active' : 'disabled'} /> },
                  ]}
                />
              ),
            },
            {
              key: 'roles',
              label: `Roles & Permissions (${rolesQuery.data?.roles?.length ?? 10})`,
              children: (
                <Table
                  rowKey="id"
                  loading={rolesQuery.isLoading}
                  dataSource={rolesQuery.data?.roles || []}
                  pagination={false}
                  columns={[
                    { title: 'Role', dataIndex: 'name', render: (n) => <Typography.Text strong>{n}</Typography.Text> },
                    { title: 'Slug', dataIndex: 'slug', render: (s) => <code>{s}</code> },
                    { title: 'Description', dataIndex: 'description' },
                    {
                      title: 'Permissions',
                      render: (_, r: any) => (
                        <Space wrap>
                          {(r.permissions || []).slice(0, 6).map((p: any) => (
                            <Tag key={p.id} color="cyan">{p.slug}</Tag>
                          ))}
                          {(r.permissions || []).length > 6 && (
                            <Tag>+{r.permissions.length - 6} more</Tag>
                          )}
                        </Space>
                      ),
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </AnimatedCard>

      <Modal
        title="Add Institution User"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createUserMutation.isPending}
        width={800}
      >
        <Form form={form} layout="vertical" onFinish={(vals) => createUserMutation.mutate(vals)}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="Full Name" name="name" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Email" name="email" rules={[{ required: true, type: 'email' }]}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item label="Password" name="password" rules={[{ required: true, min: 8 }]}>
                <Input.Password />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Role" name="role_id" rules={[{ required: true }]}>
                <Select
                  options={(rolesQuery.data?.roles || []).map((r: any) => ({
                    value: r.id,
                    label: r.name,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Branch Scope (Optional)" name="branch_id">
                <Select
                  allowClear
                  placeholder="All Branches"
                  options={branches.map((b) => ({
                    value: b.id,
                    label: `${b.code} — ${b.name}`,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title="Create Custom Role"
        open={roleModalOpen}
        onCancel={() => setRoleModalOpen(false)}
        onOk={() => roleForm.submit()}
        confirmLoading={createRoleMutation.isPending}
        width={800}
      >
        <Form form={roleForm} layout="vertical" onFinish={(vals) => createRoleMutation.mutate(vals)}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="Role Name" name="name" rules={[{ required: true }]}>
                <Input placeholder="e.g. Hostel Warden" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Description" name="description">
                <Input placeholder="Role responsibilities" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="Assign Permissions" name="permission_ids">
            <Select
              mode="multiple"
              placeholder="Select permissions for this role"
              options={(rolesQuery.data?.permissions || []).map((p: any) => ({
                value: p.id,
                label: `${p.name} (${p.slug})`,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </AnimatedPage>
  );
};
