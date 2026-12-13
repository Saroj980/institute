import React, { useState } from 'react';
import {
  CheckCircleOutlined,
  DeleteOutlined,
  DesktopOutlined,
  EditOutlined,
  EyeOutlined,
  FilePdfOutlined,
  FolderAddOutlined,
  MobileOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Col,
  Divider,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, StatusBadge, notify } from '../../widgets';

const CATEGORIES = [
  { key: 'student', label: 'Student Profile' },
  { key: 'instructor', label: 'Instructor / Teacher' },
  { key: 'staff', label: 'Non-Teaching Staff' },
];

export const TenantFormBuilderPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState('student');
  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [editingField, setEditingField] = useState<any | null>(null);
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<any | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [form] = Form.useForm();
  const [sectionForm] = Form.useForm();

  const formQuery = useQuery({
    queryKey: ['tenant-form', category],
    queryFn: async () => (await tenantClient.get(`/tenant/forms/${category}`)).data,
  });

  const createDraftMutation = useMutation({
    mutationFn: async () => (await tenantClient.post(`/tenant/forms/${category}/draft`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-form', category] });
    },
    onError: (err: any) => notify.error('Draft Error', err?.response?.data?.message || 'Unable to create draft'),
  });

  const publishMutation = useMutation({
    mutationFn: async (versionId: number) =>
      (await tenantClient.post(`/tenant/forms/versions/${versionId}/publish`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-form', category] });
    },
    onError: (err: any) => notify.error('Publish Error', err?.response?.data?.message || 'Unable to publish'),
  });

  const saveSectionMutation = useMutation({
    mutationFn: async (values: any) => {
      const targetVersion = formQuery.data?.draft_version;
      if (editingSection) {
        return (await tenantClient.put(`/tenant/forms/sections/${editingSection.id}`, values)).data;
      }
      return (await tenantClient.post(`/tenant/forms/versions/${targetVersion.id}/sections`, values)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setSectionModalOpen(false);
      setEditingSection(null);
      sectionForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-form', category] });
    },
    onError: (err: any) => notify.error('Section Error', err?.response?.data?.message || 'Unable to save section'),
  });

  const deleteSectionMutation = useMutation({
    mutationFn: async (sectionId: number) => (await tenantClient.delete(`/tenant/forms/sections/${sectionId}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-form', category] });
    },
    onError: (err: any) => notify.error('Delete Error', err?.response?.data?.message || 'Unable to delete section'),
  });

  const saveFieldMutation = useMutation({
    mutationFn: async (values: any) => {
      const targetVersion = formQuery.data?.draft_version;
      const payload = { ...values };
      if (typeof payload.options_text === 'string') {
        const lines = payload.options_text
          .split('\n')
          .map((l: string) => l.trim())
          .filter(Boolean);
        payload.options = lines.map((line: string) => {
          const [en, np] = line.split('|').map((s) => s.trim());
          return { label_en: en, label_np: np || null };
        });
        delete payload.options_text;
      }
      if (editingField) {
        return (await tenantClient.put(`/tenant/forms/fields/${editingField.id}`, payload)).data;
      }
      return (await tenantClient.post(`/tenant/forms/versions/${targetVersion.id}/fields`, payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setFieldModalOpen(false);
      setEditingField(null);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-form', category] });
    },
    onError: (err: any) => notify.error('Field Save Error', err?.response?.data?.message || 'Unable to save field'),
  });

  const data = formQuery.data;
  const draft = data?.draft_version;
  const active = data?.active_version;
  const displayVersion = draft || active;
  const sections: any[] = displayVersion?.sections || [];
  const allFields: any[] = displayVersion?.fields || [];

  const openAddField = (presetSectionId?: number | null) => {
    setEditingField(null);
    form.resetFields();
    form.setFieldsValue({
      section_id: presetSectionId ?? sections[0]?.id ?? null,
      field_type: 'short_text',
      sensitivity: 'internal',
      calendar_mode: 'dual',
      is_required: false,
    });
    setFieldModalOpen(true);
  };

  const openEditField = (record: any) => {
    setEditingField(record);
    const optionsText = (record.options || [])
      .map((o: any) => (o.label_np ? `${o.label_en} | ${o.label_np}` : o.label_en))
      .join('\n');
    form.setFieldsValue({
      ...record,
      options_text: optionsText,
    });
    setFieldModalOpen(true);
  };

  const handleEditClick = async (record: any) => {
    if (draft) {
      openEditField(record);
      return;
    }
    try {
      const res = await tenantClient.post(`/tenant/forms/${category}/draft`);
      notify.fromApiResponse(res.data);
      await queryClient.invalidateQueries({ queryKey: ['tenant-form', category] });
      const draftFields: any[] = res.data?.data?.fields || [];
      const cloned = draftFields.find((f: any) => f.field_key === record.field_key) || record;
      openEditField(cloned);
    } catch (err: any) {
      notify.error('Draft Error', err?.response?.data?.message || 'Unable to open draft for editing');
    }
  };

  const openPdfPreviewNewTab = () => {
    const mode = draft ? 'draft' : 'active';
    window.open(`/app/form-preview/${category}?mode=${mode}`, '_blank');
  };

  const openMpdfNewTab = async () => {
    const mode = draft ? 'draft' : 'active';
    setPdfLoading(true);
    try {
      const res = await tenantClient.get(`/tenant/forms/${category}/pdf`, {
        params: { mode },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err: any) {
      notify.error('PDF Error', err?.response?.data?.message || 'Unable to generate mPDF preview');
    } finally {
      setPdfLoading(false);
    }
  };

  const fieldColumns = [
    {
      title: 'Field Label (EN / नेपाली)',
      render: (_: any, r: any) => (
        <div>
          <div style={{ fontWeight: 500 }}>
            {r.label_en}{' '}
            {Boolean(r.is_system) && <Tag color="blue">System</Tag>}
            {Boolean(r.is_required) && <Tag color="red">Required</Tag>}
          </div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {r.label_np || '—'} • <code>{r.field_key}</code>
            {r.placeholder ? ` • Placeholder: "${r.placeholder}"` : ''}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'field_type',
      width: 150,
      render: (t: string) => <Tag color="geekblue">{t}</Tag>,
    },
    {
      title: 'Sensitivity',
      dataIndex: 'sensitivity',
      width: 140,
      render: (s: string) => (
        <Tag color={s === 'highly_restricted' ? 'red' : s === 'confidential' ? 'orange' : 'default'}>{s}</Tag>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      width: 100,
      render: (s: string) => <StatusBadge status={s} />,
    },
    {
      title: 'Action',
      width: 90,
      render: (_: any, r: any) => (
        <Button size="small" icon={<EditOutlined />} onClick={() => handleEditClick(r)}>
          Edit
        </Button>
      ),
    },
  ];

  const ungroupedFields = allFields.filter((f: any) => !f.section_id);
  const selectedFieldType = Form.useWatch('field_type', form);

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
            Dynamic Profile & Form Builder
          </Typography.Title>
          <Typography.Text type="secondary">
            Group fields into sections (e.g. Person Info, Address), configure EN/NP labels & placeholders, and preview PDF forms.
          </Typography.Text>
        </div>

        <Space wrap>
          <Button icon={<FilePdfOutlined />} loading={pdfLoading} onClick={openMpdfNewTab}>
            mPDF Preview (New Tab)
          </Button>
          <Button icon={<EyeOutlined />} onClick={openPdfPreviewNewTab}>
            Print View (New Tab)
          </Button>
          <Button icon={<EyeOutlined />} onClick={() => setPreviewOpen(true)}>
            Responsive Preview
          </Button>
          {!draft ? (
            <Button type="primary" icon={<EditOutlined />} loading={createDraftMutation.isPending} onClick={() => createDraftMutation.mutate()}>
              Create New Draft Version
            </Button>
          ) : (
            <>
              <Button
                icon={<FolderAddOutlined />}
                onClick={() => {
                  setEditingSection(null);
                  sectionForm.resetFields();
                  setSectionModalOpen(true);
                }}
              >
                Add Section / Group
              </Button>
              <Button icon={<PlusOutlined />} onClick={() => openAddField(null)}>
                Add Field
              </Button>
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                loading={publishMutation.isPending}
                onClick={() => publishMutation.mutate(draft.id)}
              >
                Publish v{draft.version_number}
              </Button>
            </>
          )}
        </Space>
      </div>

      <Tabs
        activeKey={category}
        onChange={setCategory}
        items={CATEGORIES.map((c) => ({ key: c.key, label: c.label }))}
      />

      {formQuery.isLoading ? (
        <Spin />
      ) : (
        <>
          <Alert
            type={draft ? 'warning' : 'info'}
            showIcon
            style={{ marginBottom: 16 }}
            message={
              draft
                ? `Editing Draft v${draft.version_number} (Published active version: v${active?.version_number || 1}). Create sections to group fields cleanly, then Publish.`
                : `Viewing Published Active Version v${active?.version_number || 1}. Click "Create New Draft Version" to group, add, or edit fields.`
            }
          />

          {sections.length === 0 && allFields.length === 0 ? (
            <AnimatedCard>
              <Empty description="No sections or fields configured yet." />
            </AnimatedCard>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {sections.map((sec: any) => {
                const secFields = allFields.filter((f: any) => f.section_id === sec.id);
                return (
                  <AnimatedCard
                    key={sec.id}
                    title={
                      <Space>
                        <span>{sec.name}</span>
                        {sec.name_np && <Typography.Text type="secondary">({sec.name_np})</Typography.Text>}
                        <Tag color="blue">{secFields.length} fields</Tag>
                      </Space>
                    }
                    extra={
                      draft ? (
                        <Space>
                          <Button size="small" icon={<PlusOutlined />} onClick={() => openAddField(sec.id)}>
                            Add Field Here
                          </Button>
                          <Button
                            size="small"
                            icon={<EditOutlined />}
                            onClick={() => {
                              setEditingSection(sec);
                              sectionForm.setFieldsValue(sec);
                              setSectionModalOpen(true);
                            }}
                          >
                            Rename
                          </Button>
                          <Popconfirm
                            title="Delete this section? Fields inside will move to Ungrouped."
                            onConfirm={() => deleteSectionMutation.mutate(sec.id)}
                          >
                            <Button size="small" danger icon={<DeleteOutlined />} />
                          </Popconfirm>
                        </Space>
                      ) : null
                    }
                  >
                    <Table
                      rowKey="id"
                      size="small"
                      pagination={false}
                      dataSource={secFields}
                      columns={fieldColumns}
                      locale={{ emptyText: 'No fields in this group yet.' }}
                    />
                  </AnimatedCard>
                );
              })}

              {ungroupedFields.length > 0 && (
                <AnimatedCard
                  title={
                    <Space>
                      <span>Ungrouped Fields</span>
                      <Tag>{ungroupedFields.length} fields</Tag>
                    </Space>
                  }
                >
                  <Table rowKey="id" size="small" pagination={false} dataSource={ungroupedFields} columns={fieldColumns} />
                </AnimatedCard>
              )}
            </div>
          )}
        </>
      )}

      {/* Add / Edit Section Modal */}
      <Modal
        title={editingSection ? `Edit Section: ${editingSection.name}` : 'Create Field Group / Section'}
        open={sectionModalOpen}
        onCancel={() => {
          setSectionModalOpen(false);
          setEditingSection(null);
        }}
        onOk={() => sectionForm.submit()}
        confirmLoading={saveSectionMutation.isPending}
      >
        <Form form={sectionForm} layout="vertical" onFinish={(v) => saveSectionMutation.mutate(v)}>
          <Form.Item name="name" label="Section / Group Name (EN)" rules={[{ required: true }]}>
            <Input placeholder="e.g. Personal Information, Address Details, Academic History" />
          </Form.Item>
          <Form.Item name="name_np" label="Section Name (नेपाली)">
            <Input placeholder="e.g. व्यक्तिगत विवरण, ठेगाना विवरण" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="sort_order" label="Display Order">
                <Input type="number" placeholder="e.g. 1" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="is_collapsible" label="Collapsible Group" valuePropName="checked" initialValue={true}>
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Add / Edit Field Modal */}
      <Modal
        title={editingField ? `Edit Field: ${editingField.label_en}` : 'Add Dynamic Profile Field'}
        open={fieldModalOpen}
        onCancel={() => {
          setFieldModalOpen(false);
          setEditingField(null);
        }}
        onOk={() => form.submit()}
        confirmLoading={saveFieldMutation.isPending}
        width={680}
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveFieldMutation.mutate(v)}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="section_id" label="Field Group / Section">
                <Select
                  allowClear
                  placeholder="Select group (e.g. Person Info, Address)"
                  options={sections.map((s: any) => ({
                    value: s.id,
                    label: s.name_np ? `${s.name} (${s.name_np})` : s.name,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="field_type" label="Field Type" rules={[{ required: true }]}>
                <Select
                  disabled={Boolean(editingField?.is_system)}
                  placeholder="Select field input type"
                  options={(data?.field_types || []).map((t: string) => ({ value: t, label: t }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="label_en" label="Label (English)" rules={[{ required: true }]}>
                <Input placeholder="e.g. Full Name, Date of Birth, Permanent Address" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="label_np" label="Label (नेपाली)">
                <Input placeholder="e.g. पूरा नाम, जन्म मिति, स्थायी ठेगाना" />
              </Form.Item>
            </Col>
            {!editingField && (
              <Col span={12}>
                <Form.Item name="field_key" label="Internal Field Key (auto if empty)">
                  <Input placeholder="e.g. scholarship_tier" />
                </Form.Item>
              </Col>
            )}
            <Col span={editingField ? 12 : 12}>
              <Form.Item name="placeholder" label="Input Placeholder Text">
                <Input placeholder="e.g. Enter full name as per citizenship / +977-98XXXXXXXX" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="help_en" label="Help Text (English)">
                <Input placeholder="e.g. Include country code +977 for Nepal numbers" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="sensitivity" label="Sensitivity Classification">
                <Select
                  placeholder="Select data sensitivity tier"
                  options={[
                    { value: 'public_portal', label: 'Public / Portal' },
                    { value: 'internal', label: 'Internal' },
                    { value: 'confidential', label: 'Confidential' },
                    { value: 'highly_restricted', label: 'Highly Restricted' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="is_required" label="Required Field" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
            {['single_select', 'multi_select', 'radio', 'checkbox'].includes(selectedFieldType) && (
              <Col span={24}>
                <Form.Item
                  name="options_text"
                  label="Options (one per line, optional Nepali after | )"
                >
                  <Input.TextArea
                    rows={3}
                    placeholder={'e.g.\nMerit 50% | मेरिट ५०%\nFull Scholarship | पूर्ण छात्रवृत्ति'}
                  />
                </Form.Item>
              </Col>
            )}
          </Row>
        </Form>
      </Modal>

      {/* Responsive Form Preview Drawer */}
      <Drawer
        title="Responsive Form Preview"
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        width={previewDevice === 'mobile' ? 420 : 760}
        extra={
          <Space>
            <Button size="small" icon={<FilePdfOutlined />} onClick={openPdfPreviewNewTab}>
              Open PDF View
            </Button>
            <Segmented
              value={previewDevice}
              onChange={(v) => setPreviewDevice(v as 'desktop' | 'mobile')}
              options={[
                { value: 'desktop', icon: <DesktopOutlined />, label: 'Desktop' },
                { value: 'mobile', icon: <MobileOutlined />, label: 'Mobile' },
              ]}
            />
          </Space>
        }
      >
        <div
          style={{
            maxWidth: previewDevice === 'mobile' ? 360 : '100%',
            margin: '0 auto',
            border: '1px solid #E2E8F0',
            borderRadius: 14,
            padding: 16,
            background: '#FAFAFC',
          }}
        >
          {(displayVersion?.sections || []).map((sec: any) => {
            const secFields = (displayVersion?.fields || []).filter((f: any) => f.section_id === sec.id && f.status === 'active');
            if (secFields.length === 0) return null;
            return (
              <div key={sec.id} style={{ marginBottom: 20 }}>
                <Divider titlePlacement="left" style={{ marginTop: 0 }}>
                  {sec.name} {sec.name_np ? `(${sec.name_np})` : ''}
                </Divider>
                <Row gutter={[12, 12]}>
                  {secFields.map((f: any) => (
                    <Col xs={24} md={previewDevice === 'mobile' ? 24 : 12} key={f.id}>
                      <div style={{ fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>
                        {f.label_en} {f.label_np ? `• ${f.label_np}` : ''}{' '}
                        {Boolean(f.is_required) && <span style={{ color: '#F04438' }}>*</span>}
                      </div>
                      {['single_select', 'multi_select'].includes(f.field_type) ? (
                        <Select
                          mode={f.field_type === 'multi_select' ? 'multiple' : undefined}
                          style={{ width: '100%' }}
                          placeholder={f.placeholder || `Select ${f.label_en}`}
                          options={(f.options || []).map((o: any) => ({ value: o.option_code, label: o.label_en }))}
                        />
                      ) : f.field_type === 'long_text' ? (
                        <Input.TextArea rows={2} placeholder={f.placeholder || `Enter ${f.label_en}`} />
                      ) : (
                        <Input placeholder={f.placeholder || `Enter ${f.label_en}`} />
                      )}
                    </Col>
                  ))}
                </Row>
              </div>
            );
          })}
        </div>
      </Drawer>
    </AnimatedPage>
  );
};
