import React, { useState } from 'react';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Form, Input, Modal, Popconfirm, Space, Switch, Table, Tag, Typography } from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { notify } from '../../widgets';

export const ExamTypesSettingsManager: React.FC = () => {
  const queryClient = useQueryClient();
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [editingRow, setEditingRow] = useState<any | null>(null);

  const typesQuery = useQuery({
    queryKey: ['tenant-exam-types'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams/types')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: async (vals: { name: string; code?: string }) =>
      (await tenantClient.post('/tenant/exams/types', vals)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      createForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-exam-types'] });
    },
    onError: (err: any) => notify.error('Add Failed', err?.response?.data?.message || 'Unable to add exam type'),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...vals }: { id: number; name: string; is_active?: boolean }) =>
      (await tenantClient.put(`/tenant/exams/types/${id}`, vals)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setEditingRow(null);
      queryClient.invalidateQueries({ queryKey: ['tenant-exam-types'] });
    },
    onError: (err: any) => notify.error('Update Failed', err?.response?.data?.message || 'Unable to update exam type'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/exams/types/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-exam-types'] });
    },
    onError: (err: any) => notify.error('Delete Failed', err?.response?.data?.message || 'Unable to delete exam type'),
  });

  return (
    <div>
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        Exam Types
      </Typography.Title>
      <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
        Create and manage custom exam types (e.g. Unit Test, Pre-Board, Practical Assessment) used when creating exams.
      </Typography.Text>

      <Form
        form={createForm}
        layout="inline"
        onFinish={(vals) => createMutation.mutate(vals)}
        style={{ marginBottom: 16, gap: 8, flexWrap: 'wrap' }}
      >
        <Form.Item name="name" rules={[{ required: true, message: 'Enter exam type name' }]}>
          <Input placeholder="e.g. Pre-Board Exam" style={{ width: 240 }} />
        </Form.Item>
        <Form.Item name="code">
          <Input placeholder="Code (optional, auto-generated)" style={{ width: 200 }} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={createMutation.isPending}>
            Add Exam Type
          </Button>
        </Form.Item>
      </Form>

      <Table
        rowKey="id"
        size="small"
        loading={typesQuery.isLoading}
        dataSource={typesQuery.data || []}
        pagination={false}
        columns={[
          { title: 'Name', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
          { title: 'Code', dataIndex: 'code', render: (c: string) => <Tag>{c}</Tag> },
          {
            title: 'Type',
            render: (_: any, r: any) =>
              r.is_system ? <Tag color="blue">Default</Tag> : <Tag color="purple">Custom</Tag>,
          },
          {
            title: 'Status',
            dataIndex: 'is_active',
            render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? 'Active' : 'Inactive'}</Tag>,
          },
          {
            title: 'Actions',
            align: 'right',
            render: (_: any, r: any) => (
              <Space size="small">
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => {
                    setEditingRow(r);
                    editForm.setFieldsValue({ name: r.name, is_active: Boolean(r.is_active) });
                  }}
                >
                  Edit
                </Button>
                {!r.is_system && (
                  <Popconfirm title="Delete this exam type?" onConfirm={() => deleteMutation.mutate(r.id)}>
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title="Edit Exam Type"
        open={Boolean(editingRow)}
        onCancel={() => setEditingRow(null)}
        onOk={() => editForm.submit()}
        confirmLoading={updateMutation.isPending}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={(vals) => editingRow && updateMutation.mutate({ id: editingRow.id, ...vals })}
        >
          <Form.Item name="name" label="Exam Type Name" rules={[{ required: true, message: 'Name is required' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="is_active" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

