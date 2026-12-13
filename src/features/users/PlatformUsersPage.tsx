import React, { useState } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Form, Input, Modal, Select, Switch, Table, Tag, Typography } from 'antd';
import { apiClient } from '../../shared/api/client';
import { AnimatedCard, AnimatedPage, notify } from '../../widgets';

export const PlatformUsersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['platform-users'],
    queryFn: async () => (await apiClient.get<{ users: any[]; roles: any[] }>('/platform-users')).data,
  });

  const createMutation = useMutation({
    mutationFn: async (values: any) => (await apiClient.post('/platform-users', values)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['platform-users'] });
    },
    onError: (err: any) => notify.error('Create Failed', err?.response?.data?.message || 'Failed to create user'),
  });

  const toggleMutation = useMutation({
    mutationFn: async (id: number) => (await apiClient.patch(`/platform-users/${id}/toggle-status`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['platform-users'] });
    },
    onError: (err: any) => notify.error('Update Failed', err?.response?.data?.message || 'Failed to update status'),
  });

  return (
    <AnimatedPage>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Platform Administrators & Roles
          </Typography.Title>
          <Typography.Text type="secondary">
            Manage Super Admin, Operations, and Support accounts for the Control Panel.
          </Typography.Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          Add Platform Admin
        </Button>
      </div>

      <AnimatedCard style={{ marginBottom: 16 }}>
        <Table
          rowKey="id"
          loading={isLoading}
          dataSource={data?.users || []}
          pagination={false}
          columns={[
            { title: 'Name', dataIndex: 'name' },
            { title: 'Email', dataIndex: 'email' },
            {
              title: 'Role',
              render: (_, r: any) => <Tag color="blue">{r.role?.name || '—'}</Tag>,
            },
            { title: 'Last Login', dataIndex: 'last_login_at', render: (v) => v || 'Never' },
            {
              title: 'Active',
              render: (_, r: any) => (
                <Switch
                  checked={r.is_active}
                  loading={toggleMutation.isPending}
                  onChange={() => toggleMutation.mutate(r.id)}
                />
              ),
            },
          ]}
        />
      </AnimatedCard>

      <Modal
        title="Add Platform Administrator"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        width={780}
      >
        <Form form={form} layout="vertical" onFinish={(vals) => createMutation.mutate(vals)}>
          <Form.Item label="Full Name" name="name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item label="Email" name="email" rules={[{ required: true, type: 'email' }]}>
            <Input />
          </Form.Item>
          <Form.Item label="Password" name="password" rules={[{ required: true, min: 8 }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item label="Platform Role" name="role_id" rules={[{ required: true }]}>
            <Select
              options={(data?.roles || []).map((r: any) => ({ value: r.id, label: r.name }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </AnimatedPage>
  );
};
