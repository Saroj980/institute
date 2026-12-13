import React, { useState } from 'react';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import { apiClient } from '../../shared/api/client';
import {
  AnimatedCard,
  AnimatedPage,
  DistributionInfographic,
  RingStatInfographic,
  StaggerGrid,
  StaggerItem,
  StatusBadge,
  notify,
} from '../../widgets';

export const ModulesPlansPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<any | null>(null);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any | null>(null);
  const [moduleForm] = Form.useForm();
  const [planForm] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['module-catalogue'],
    queryFn: async () => (await apiClient.get<{ modules: any[]; plans: any[] }>('/catalogue/modules')).data,
  });

  const saveModuleMutation = useMutation({
    mutationFn: async (values: any) => {
      if (editingModule) {
        return (await apiClient.put(`/catalogue/modules/${editingModule.id}`, values)).data;
      }
      return (await apiClient.post('/catalogue/modules', values)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setModuleModalOpen(false);
      setEditingModule(null);
      moduleForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['module-catalogue'] });
    },
    onError: (err: any) => notify.error('Module Save Failed', err?.response?.data?.message || 'Error saving module'),
  });

  const savePlanMutation = useMutation({
    mutationFn: async (values: any) => {
      if (editingPlan) {
        return (await apiClient.put(`/catalogue/plans/${editingPlan.id}`, values)).data;
      }
      return (await apiClient.post('/catalogue/plans', values)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setPlanModalOpen(false);
      setEditingPlan(null);
      planForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['module-catalogue'] });
    },
    onError: (err: any) => notify.error('Plan Save Failed', err?.response?.data?.message || 'Error saving plan'),
  });

  if (isLoading || !data) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  const coreCount = data.modules.filter((m) => m.is_core).length;
  const optCount = data.modules.length - coreCount;
  const activeModCount = data.modules.filter((m) => m.is_active).length;
  const activeModPct = data.modules.length > 0 ? (activeModCount / data.modules.length) * 100 : 100;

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
            Module Catalogue & Subscription Plans
          </Typography.Title>
          <Typography.Text type="secondary">
            Manage platform modules and commercial subscription plans.
          </Typography.Text>
        </div>
        <Space>
          <Button
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingModule(null);
              moduleForm.resetFields();
              moduleForm.setFieldsValue({ is_core: false, is_active: true });
              setModuleModalOpen(true);
            }}
          >
            Add Module
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingPlan(null);
              planForm.resetFields();
              planForm.setFieldsValue({ billing_cycle: 'yearly', is_active: true, module_ids: [] });
              setPlanModalOpen(true);
            }}
          >
            Add Subscription Plan
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={8}>
          <RingStatInfographic
            title="Active Modules"
            percent={activeModPct}
            caption={`${activeModCount} of ${data.modules.length} catalogue modules active`}
            strokeColor="#0E7490"
          />
        </Col>
        <Col xs={24} md={16}>
          <DistributionInfographic
            title="Catalogue Composition"
            subtitle={`${data.plans.length} subscription plans configured`}
            segments={[
              { label: 'Core Baseline', count: coreCount, color: '#032DA1' },
              { label: 'Optional / Specialized', count: optCount, color: '#7C3AED' },
            ]}
          />
        </Col>
      </Row>

      <StaggerGrid>
        <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
          {data.plans.map((plan) => (
            <Col xs={24} md={8} key={plan.id}>
              <StaggerItem>
                <Card
                  title={plan.name}
                  extra={
                    <Space>
                      <Tag color="blue">{plan.billing_cycle}</Tag>
                      <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => {
                          setEditingPlan(plan);
                          planForm.setFieldsValue({
                            ...plan,
                            module_ids: (plan.modules || []).map((m: any) => m.id),
                          });
                          setPlanModalOpen(true);
                        }}
                      />
                    </Space>
                  }
                >
                  <Typography.Title level={3} style={{ marginTop: 0 }}>
                    NPR {Number(plan.price_npr).toLocaleString()}
                  </Typography.Title>
                  <Typography.Paragraph type="secondary">{plan.description}</Typography.Paragraph>
                  <div>
                    {(plan.modules || []).map((m: any) => (
                      <Tag key={m.id} style={{ marginBottom: 6 }}>
                        {m.name}
                      </Tag>
                    ))}
                  </div>
                </Card>
              </StaggerItem>
            </Col>
          ))}
        </Row>
      </StaggerGrid>

      <AnimatedCard title="Platform Module Catalogue">
        <Table
          rowKey="id"
          pagination={false}
          dataSource={data.modules}
          columns={[
            { title: 'Code', dataIndex: 'code', render: (c) => <code>{c}</code> },
            { title: 'Module', dataIndex: 'name', render: (n) => <Typography.Text strong>{n}</Typography.Text> },
            { title: 'Description', dataIndex: 'description' },
            {
              title: 'Tier',
              dataIndex: 'is_core',
              render: (core) => <Tag color={core ? 'blue' : 'purple'}>{core ? 'Core' : 'Optional'}</Tag>,
            },
            {
              title: 'Status',
              dataIndex: 'is_active',
              render: (a) => <StatusBadge status={a ? 'active' : 'disabled'} />,
            },
            {
              title: 'Actions',
              render: (_, mod: any) => (
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => {
                    setEditingModule(mod);
                    moduleForm.setFieldsValue(mod);
                    setModuleModalOpen(true);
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
        title={editingModule ? `Edit Module: ${editingModule.name}` : 'Add Platform Module'}
        open={moduleModalOpen}
        onCancel={() => setModuleModalOpen(false)}
        onOk={() => moduleForm.submit()}
        confirmLoading={saveModuleMutation.isPending}
        width={820}
      >
        <Form form={moduleForm} layout="vertical" onFinish={(vals) => saveModuleMutation.mutate(vals)}>
          <Row gutter={16}>
            <Col xs={24} md={14}>
              <Form.Item label="Module Name" name="name" rules={[{ required: true }]}>
                <Input
                  placeholder="e.g. Hostel & Mess Management"
                  onChange={(e) => {
                    if (!editingModule) {
                      const slug = e.target.value
                        .toLowerCase()
                        .trim()
                        .replace(/[^a-z0-9]+/g, '_')
                        .replace(/^_+|_+$/g, '');
                      moduleForm.setFieldValue('code', slug);
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={10}>
              <Form.Item label="Module Code (Auto-generated)" name="code">
                <Input disabled={!!editingModule} placeholder="Auto-generated from name" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="Description" name="description">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Row gutter={16}>
            <Col xs={12} md={8}>
              <Form.Item label="Core Module" name="is_core" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
            <Col xs={12} md={8}>
              <Form.Item label="Active" name="is_active" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title={editingPlan ? `Edit Plan: ${editingPlan.name}` : 'Create Subscription Plan'}
        open={planModalOpen}
        onCancel={() => setPlanModalOpen(false)}
        onOk={() => planForm.submit()}
        confirmLoading={savePlanMutation.isPending}
        width={860}
      >
        <Form form={planForm} layout="vertical" onFinish={(vals) => savePlanMutation.mutate(vals)}>
          <Row gutter={16}>
            <Col xs={24} md={14}>
              <Form.Item label="Plan Name" name="name" rules={[{ required: true }]}>
                <Input
                  placeholder="e.g. Pro Campus Plan"
                  onChange={(e) => {
                    if (!editingPlan) {
                      const slug = e.target.value
                        .toLowerCase()
                        .trim()
                        .replace(/[^a-z0-9]+/g, '_')
                        .replace(/^_+|_+$/g, '');
                      planForm.setFieldValue('code', slug);
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={10}>
              <Form.Item label="Plan Code (Auto-generated)" name="code">
                <Input disabled={!!editingPlan} placeholder="Auto-generated from name" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="Billing Cycle" name="billing_cycle" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'monthly', label: 'Monthly' },
                    { value: 'yearly', label: 'Yearly' },
                    { value: 'custom', label: 'Custom' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Price (NPR)" name="price_npr" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="Description" name="description">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item label="Included Modules" name="module_ids">
            <Select
              mode="multiple"
              placeholder="Select modules included in this plan"
              options={data.modules.map((m) => ({ value: m.id, label: m.name }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </AnimatedPage>
  );
};
