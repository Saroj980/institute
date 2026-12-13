import React, { useState } from 'react';
import { AppstoreOutlined, BankOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Checkbox,
  Col,
  Divider,
  Drawer,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import { apiClient } from '../../shared/api/client';
import { AnimatedCard, AnimatedPage, ColumnBarInfographic, StatusBadge, notify } from '../../widgets';

const ACADEMIC_MODELS: Record<string, string> = {
  annual_class_section: 'Annual Class / Section (School)',
  semester_program: 'Semester / Program (College)',
  course_batch_session: 'Course–Batch–Session (Institute)',
  ctevt_competency_batch: 'CTEVT Competency & Batch',
  hybrid_school_technical: 'Hybrid School + Technical (TECS)',
};

export const InstitutionTypesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [configType, setConfigType] = useState<any | null>(null);
  const [viewingInstType, setViewingInstType] = useState<any | null>(null);
  const [academicConfig, setAcademicConfig] = useState<any>({});
  const [selectedModules, setSelectedModules] = useState<Record<number, { allowed: boolean; defaultEnabled: boolean }>>({});
  const [form] = Form.useForm();

  const typesQuery = useQuery({
    queryKey: ['institution-types-all'],
    queryFn: async () => (await apiClient.get<{ data: any[] }>('/institution-types')).data.data,
  });

  const catalogueQuery = useQuery({
    queryKey: ['module-catalogue'],
    queryFn: async () => (await apiClient.get<{ modules: any[] }>('/catalogue/modules')).data,
  });

  const saveMutation = useMutation({
    mutationFn: async (values: any) => {
      if (editing) {
        return (await apiClient.put(`/institution-types/${editing.id}`, values)).data;
      }
      return (await apiClient.post('/institution-types', values)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setModalOpen(false);
      setEditing(null);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['institution-types-all'] });
      queryClient.invalidateQueries({ queryKey: ['institution-types'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Unable to save type'),
  });

  const syncModulesMutation = useMutation({
    mutationFn: async () => {
      if (!configType) return;
      const modules = Object.entries(selectedModules)
        .filter(([, val]) => val.allowed)
        .map(([moduleId, val]) => ({
          module_id: Number(moduleId),
          is_default_enabled: val.defaultEnabled,
        }));

      return (
        await apiClient.put(`/institution-types/${configType.id}/modules`, {
          academic_config: academicConfig,
          modules,
        })
      ).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setConfigType(null);
      queryClient.invalidateQueries({ queryKey: ['institution-types-all'] });
    },
    onError: (err: any) => notify.error('Sync Failed', err?.response?.data?.message || 'Unable to update modules'),
  });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ is_active: true });
    setModalOpen(true);
  };

  const openEdit = (record: any) => {
    setEditing(record);
    form.setFieldsValue(record);
    setModalOpen(true);
  };

  const openModuleConfig = (record: any) => {
    setConfigType(record);
    setAcademicConfig(
      record.academic_config || {
        academic_model: 'annual_class_section',
        multiple_batches_per_year: false,
        lesson_plans_enabled: true,
        ojt_enabled: false,
      }
    );

    const map: Record<number, { allowed: boolean; defaultEnabled: boolean }> = {};
    (catalogueQuery.data?.modules || []).forEach((m: any) => {
      const matched = (record.modules || []).find((rm: any) => rm.id === m.id);
      map[m.id] = {
        allowed: !!matched,
        defaultEnabled: matched ? Boolean(matched.pivot?.is_default_enabled ?? true) : true,
      };
    });
    setSelectedModules(map);
  };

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
            Institution Types & Module Profiles
          </Typography.Title>
          <Typography.Text type="secondary">
            Configure academic models (batches, lesson plans, OJT) and allowed modules per institution type.
          </Typography.Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Add Institution Type
        </Button>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={12}>
          <ColumnBarInfographic
            title="Institutions by Type"
            subtitle="Number of provisioned institutions per profile"
            items={(typesQuery.data || []).map((t: any, idx: number) => ({
              label: t.code.toUpperCase(),
              value: t.institutions_count ?? 0,
              color: ['#032DA1', '#0E7490', '#7C3AED', '#12B76A', '#F79009'][idx % 5],
              hint: `${t.name}: ${t.institutions_count ?? 0} institution(s)`,
            }))}
          />
        </Col>
        <Col xs={24} lg={12}>
          <ColumnBarInfographic
            title="Allowed Modules per Type"
            subtitle="Configured module footprint by institution profile"
            items={(typesQuery.data || []).map((t: any, idx: number) => ({
              label: t.code.toUpperCase(),
              value: t.modules_count ?? 0,
              color: ['#1D4ED8', '#0891B2', '#6D28D9', '#059669', '#D97706'][idx % 5],
              hint: `${t.name}: ${t.modules_count ?? 0} module(s)`,
            }))}
          />
        </Col>
      </Row>

      <AnimatedCard>
        <Table
          rowKey="id"
          loading={typesQuery.isLoading}
          dataSource={typesQuery.data || []}
          pagination={false}
          columns={[
            { title: 'Code', dataIndex: 'code', render: (c) => <Tag color="blue">{c}</Tag> },
            { title: 'Name', dataIndex: 'name', render: (n) => <Typography.Text strong>{n}</Typography.Text> },
            {
              title: 'Academic Model',
              render: (_, r: any) => {
                const model = r.academic_config?.academic_model;
                return model ? <Tag color="purple">{ACADEMIC_MODELS[model] || model}</Tag> : '—';
              },
            },
            {
              title: 'Institutions',
              dataIndex: 'institutions_count',
              render: (cnt, record: any) => (
                <Button
                  size="small"
                  type="link"
                  icon={<BankOutlined />}
                  onClick={() => setViewingInstType(record)}
                  style={{ padding: 0 }}
                >
                  {cnt ?? 0} institution{(cnt ?? 0) === 1 ? '' : 's'}
                </Button>
              ),
            },
            {
              title: 'Allowed Modules',
              dataIndex: 'modules_count',
              render: (cnt) => <Tag color="cyan">{cnt ?? 0} modules</Tag>,
            },
            {
              title: 'Status',
              dataIndex: 'is_active',
              render: (active) => <StatusBadge status={active ? 'active' : 'disabled'} />,
            },
            {
              title: 'Actions',
              render: (_, record) => (
                <Space>
                  <Button size="small" icon={<AppstoreOutlined />} onClick={() => openModuleConfig(record)}>
                    Modules & Profile
                  </Button>
                  <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>
                    Edit
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      </AnimatedCard>

      {/* Add / Edit Type Modal */}
      <Modal
        title={editing ? `Edit Institution Type: ${editing.name}` : 'Add Institution Type'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        width={760}
      >
        <Form form={form} layout="vertical" onFinish={(vals) => saveMutation.mutate(vals)}>
          <Row gutter={16}>
            <Col xs={24} md={14}>
              <Form.Item
                label="Display Name"
                name="name"
                rules={[{ required: true, message: 'Name is required' }]}
              >
                <Input
                  placeholder="e.g. University / Campus"
                  onChange={(e) => {
                    if (!editing) {
                      const slug = e.target.value
                        .toLowerCase()
                        .trim()
                        .replace(/[^a-z0-9]+/g, '_')
                        .replace(/^_+|_+$/g, '');
                      form.setFieldValue('code', slug);
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={10}>
              <Form.Item label="Type Code (Auto-generated)" name="code">
                <Input disabled={!!editing} placeholder="Auto-generated from name" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Description" name="description">
            <Input.TextArea rows={3} placeholder="Describe academic profile and workflow rules..." />
          </Form.Item>

          <Form.Item label="Active" name="is_active" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      {/* Configure Modules & Academic Profile Modal */}
      <Modal
        title={configType ? `Configure Modules & Academic Profile: ${configType.name}` : 'Configure Type'}
        open={!!configType}
        onCancel={() => setConfigType(null)}
        onOk={() => syncModulesMutation.mutate()}
        confirmLoading={syncModulesMutation.isPending}
        okText="Save Profile & Modules"
        width={900}
      >
        <Row gutter={16} style={{ marginBottom: 12 }}>
          <Col xs={24} md={12}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 6 }}>
              Academic Structure Model
            </Typography.Text>
            <Select
              style={{ width: '100%' }}
              value={academicConfig.academic_model}
              onChange={(val) => setAcademicConfig({ ...academicConfig, academic_model: val })}
              options={Object.entries(ACADEMIC_MODELS).map(([value, label]) => ({ value, label }))}
            />
          </Col>
          <Col xs={24} md={12}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 10 }}>
              Batch, Lesson Plan & Technical Capabilities
            </Typography.Text>
            <Space wrap size={16}>
              <Checkbox
                checked={!!academicConfig.multiple_batches_per_year}
                onChange={(e) =>
                  setAcademicConfig({ ...academicConfig, multiple_batches_per_year: e.target.checked })
                }
              >
                Multiple Batches / Year
              </Checkbox>
              <Checkbox
                checked={!!academicConfig.lesson_plans_enabled}
                onChange={(e) =>
                  setAcademicConfig({ ...academicConfig, lesson_plans_enabled: e.target.checked })
                }
              >
                Lesson Plans & Units
              </Checkbox>
              <Checkbox
                checked={!!academicConfig.ojt_enabled}
                onChange={(e) => setAcademicConfig({ ...academicConfig, ojt_enabled: e.target.checked })}
              >
                OJT / Practical
              </Checkbox>
            </Space>
          </Col>
        </Row>

        <Divider style={{ margin: '12px 0' }}>Module Mapping for {configType?.name}</Divider>

        <Table
          rowKey="id"
          size="small"
          pagination={false}
          scroll={{ y: 340 }}
          dataSource={catalogueQuery.data?.modules || []}
          columns={[
            {
              title: 'Module',
              render: (_, mod: any) => (
                <div>
                  <Typography.Text strong>{mod.name}</Typography.Text>
                  <div style={{ fontSize: 12, color: '#64748B' }}>{mod.description}</div>
                </div>
              ),
            },
            {
              title: 'Allowed for Type',
              width: 150,
              render: (_, mod: any) => (
                <Switch
                  checked={!!selectedModules[mod.id]?.allowed}
                  onChange={(checked) =>
                    setSelectedModules((prev) => ({
                      ...prev,
                      [mod.id]: {
                        allowed: checked,
                        defaultEnabled: prev[mod.id]?.defaultEnabled ?? true,
                      },
                    }))
                  }
                />
              ),
            },
            {
              title: 'Default Enabled',
              width: 150,
              render: (_, mod: any) => (
                <Switch
                  disabled={!selectedModules[mod.id]?.allowed}
                  checked={!!selectedModules[mod.id]?.defaultEnabled}
                  onChange={(checked) =>
                    setSelectedModules((prev) => ({
                      ...prev,
                      [mod.id]: {
                        allowed: prev[mod.id]?.allowed ?? false,
                        defaultEnabled: checked,
                      },
                    }))
                  }
                />
              ),
            },
          ]}
        />
      </Modal>

      {/* Institutions under this Type Drawer */}
      <Drawer
        title={viewingInstType ? `Institutions: ${viewingInstType.name}` : 'Institutions'}
        open={!!viewingInstType}
        onClose={() => setViewingInstType(null)}
        width={620}
      >
        {viewingInstType && (
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={viewingInstType.institutions || []}
            locale={{ emptyText: `No institutions created under ${viewingInstType.name} yet.` }}
            columns={[
              { title: 'Code', dataIndex: 'code', render: (c) => <Tag color="blue">{c}</Tag> },
              { title: 'Name', dataIndex: 'name' },
              { title: 'Subdomain', dataIndex: 'subdomain', render: (s) => <code>{s}.bblearnplus.com</code> },
              { title: 'Status', dataIndex: 'status', render: (s) => <StatusBadge status={s} /> },
            ]}
          />
        )}
      </Drawer>
    </AnimatedPage>
  );
};
