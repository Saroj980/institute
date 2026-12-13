import React, { useState } from 'react';
import { DeleteOutlined, NotificationOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, DualDatePicker, formatBsCompact, notify } from '../../widgets';

export const TenantNoticesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [audienceFilter, setAudienceFilter] = useState<string | undefined>();
  const [form] = Form.useForm();

  const noticesQuery = useQuery({
    queryKey: ['tenant-notices', audienceFilter],
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/notices', { params: { audience: audienceFilter } })).data.data,
  });

  const createMutation = useMutation({
    mutationFn: async (vals: any) => {
      const pubAd = vals.publish_dual?.ad || new Date().toISOString().slice(0, 10);
      const pubBs = vals.publish_dual?.bs || formatBsCompact(pubAd);
      const payload = { ...vals, publish_date_ad: pubAd, publish_date_bs: pubBs };
      delete payload.publish_dual;
      return (await tenantClient.post('/tenant/notices', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setModalOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-notices'] });
    },
    onError: (err: any) => notify.error('Publish Failed', err?.response?.data?.message || 'Unable to publish notice'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/notices/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-notices'] });
    },
  });

  const notices = noticesQuery.data || [];

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Institutional Notice Board
          </Typography.Title>
          <Typography.Text type="secondary">
            Publish bilingual EN/NP notices targeted to Students, Instructors, Staff, or Guardians.
          </Typography.Text>
        </div>

        <Space>
          <Select
            allowClear
            placeholder="Filter by Audience"
            style={{ width: 180 }}
            value={audienceFilter}
            onChange={setAudienceFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'students', label: 'Students' },
              { value: 'instructors', label: 'Instructors' },
              { value: 'staff', label: 'Staff' },
              { value: 'guardians', label: 'Guardians' },
            ]}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              form.resetFields();
              form.setFieldsValue({ target_audience: 'all', priority: 'normal' });
              setModalOpen(true);
            }}
          >
            Publish Notice
          </Button>
        </Space>
      </div>

      {notices.length === 0 ? (
        <AnimatedCard>
          <Empty description="No notices published yet." />
        </AnimatedCard>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {notices.map((n: any) => (
            <AnimatedCard
              key={n.id}
              title={
                <Space>
                  <NotificationOutlined style={{ color: '#032DA1' }} />
                  <span>{n.title}</span>
                  {n.title_np && <Typography.Text type="secondary">({n.title_np})</Typography.Text>}
                </Space>
              }
              extra={
                <Space>
                  <Tag color={n.priority === 'urgent' ? 'red' : n.priority === 'important' ? 'orange' : 'blue'}>
                    {n.priority.toUpperCase()}
                  </Tag>
                  <Tag>{n.target_audience.toUpperCase()}</Tag>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {n.publish_date_bs ? `${n.publish_date_bs} BS` : n.publish_date_ad}
                  </Typography.Text>
                  <Popconfirm title="Delete this notice?" onConfirm={() => deleteMutation.mutate(n.id)}>
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              }
            >
              <Typography.Paragraph style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>{n.body}</Typography.Paragraph>
            </AnimatedCard>
          ))}
        </div>
      )}

      <Modal
        title="Publish Notice"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        width={640}
      >
        <Form form={form} layout="vertical" onFinish={(v) => createMutation.mutate(v)}>
          <Row gutter={12}>
            <Col xs={24} md={12}>
              <Form.Item name="title" label="Notice Title (EN)" rules={[{ required: true }]}>
                <Input placeholder="e.g. Exam Form Submission Deadline" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="title_np" label="Notice Title (नेपाली)">
                <Input placeholder="e.g. परीक्षा फारम बुझाउने सूचना" />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="target_audience" label="Target Audience" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'all', label: 'All (Everyone)' },
                    { value: 'students', label: 'Students' },
                    { value: 'instructors', label: 'Instructors' },
                    { value: 'staff', label: 'Non-Teaching Staff' },
                    { value: 'guardians', label: 'Guardians' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="priority" label="Priority" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'normal', label: 'Normal' },
                    { value: 'important', label: 'Important' },
                    { value: 'urgent', label: 'Urgent' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="publish_dual" label="Publish Date (AD & BS)">
                <DualDatePicker />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="body" label="Notice Details" rules={[{ required: true }]}>
                <Input.TextArea rows={4} placeholder="Write complete notice details..." />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </AnimatedPage>
  );
};
