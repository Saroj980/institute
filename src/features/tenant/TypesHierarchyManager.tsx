import React, { useEffect, useState } from 'react';
import {
  ApartmentOutlined,
  DeleteOutlined,
  EditOutlined,
  FolderAddOutlined,
  PlusOutlined,
  SubnodeOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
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
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { StatusBadge, notify } from '../../widgets';

export const TypesHierarchyManager: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState<string>('designation');
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [valModalOpen, setValModalOpen] = useState(false);
  const [editingValue, setEditingValue] = useState<any | null>(null);

  const [catForm] = Form.useForm();
  const [valForm] = Form.useForm();

  const categoriesQuery = useQuery({
    queryKey: ['tenant-type-categories'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/types/categories')).data.data,
  });

  const valuesQuery = useQuery({
    queryKey: ['tenant-lookup-types', selectedCategory],
    enabled: Boolean(selectedCategory),
    queryFn: async () =>
      (
        await tenantClient.get<{ data: any[]; tree: any[]; categories: any[] }>('/tenant/types', {
          params: { category: selectedCategory },
        })
      ).data,
  });

  useEffect(() => {
    if (categoriesQuery.data?.length && !categoriesQuery.data.some((c: any) => c.code === selectedCategory)) {
      setSelectedCategory(categoriesQuery.data[0].code);
    }
  }, [categoriesQuery.data, selectedCategory]);

  const saveCategoryMutation = useMutation({
    mutationFn: async (values: any) => {
      if (editingCategory) {
        return (await tenantClient.put(`/tenant/types/categories/${editingCategory.id}`, values)).data;
      }
      return (await tenantClient.post('/tenant/types/categories', values)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setCatModalOpen(false);
      setEditingCategory(null);
      catForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-type-categories'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-lookup-types'] });
      if (res?.data?.code) {
        setSelectedCategory(res.data.code);
      }
    },
    onError: (err: any) => notify.error('Category Error', err?.response?.data?.message || 'Unable to save category'),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/types/categories/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-type-categories'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-lookup-types'] });
    },
    onError: (err: any) => notify.error('Delete Failed', err?.response?.data?.message || 'Unable to delete category'),
  });

  const saveValueMutation = useMutation({
    mutationFn: async (values: any) => {
      const payload = { ...values, category: selectedCategory };
      if (editingValue) {
        return (await tenantClient.put(`/tenant/types/${editingValue.id}`, payload)).data;
      }
      return (await tenantClient.post('/tenant/types', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setValModalOpen(false);
      setEditingValue(null);
      valForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-lookup-types'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-type-categories'] });
    },
    onError: (err: any) => notify.error('Save Error', err?.response?.data?.message || 'Unable to save type value'),
  });

  const deleteValueMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/types/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-lookup-types'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-type-categories'] });
    },
    onError: (err: any) => notify.error('Delete Failed', err?.response?.data?.message || 'Unable to delete value'),
  });

  const categories = categoriesQuery.data || [];
  const activeCategoryObj = categories.find((c: any) => c.code === selectedCategory);
  const flatValues = valuesQuery.data?.data || [];
  const treeValues = valuesQuery.data?.tree || [];

  const openAddValue = (parentId: number | null = null) => {
    setEditingValue(null);
    valForm.resetFields();
    valForm.setFieldsValue({
      parent_id: parentId,
      is_active: true,
      sort_order: 0,
    });
    setValModalOpen(true);
  };

  const openEditValue = (record: any) => {
    setEditingValue(record);
    valForm.setFieldsValue({
      ...record,
      parent_id: record.parent_id ?? null,
    });
    setValModalOpen(true);
  };

  return (
    <Row gutter={[16, 16]}>
      {/* Left Column: Type Categories */}
      <Col xs={24} lg={8}>
        <div
          style={{
            border: '1px solid #E2E8F0',
            borderRadius: 12,
            padding: 14,
            background: '#FAFAFC',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <Typography.Text strong style={{ fontSize: 14 }}>
                Type Categories
              </Typography.Text>
              <div style={{ fontSize: 12, color: '#64748B' }}>Create & select a type group</div>
            </div>
            <Button
              type="primary"
              size="small"
              icon={<FolderAddOutlined />}
              onClick={() => {
                setEditingCategory(null);
                catForm.resetFields();
                catForm.setFieldsValue({ is_hierarchical: true });
                setCatModalOpen(true);
              }}
            >
              New Type
            </Button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {categories.map((cat: any) => {
              const isSelected = cat.code === selectedCategory;
              return (
                <div
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.code)}
                  style={{
                    cursor: 'pointer',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: isSelected ? '1.5px solid #032DA1' : '1px solid #E2E8F0',
                    background: isSelected ? '#EFF6FF' : '#FFFFFF',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, color: isSelected ? '#032DA1' : '#0F172A', fontSize: 13.5 }}>
                        {cat.name}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748B' }}>
                        {cat.name_np ? `${cat.name_np} • ` : ''}
                        <code>{cat.code}</code>
                      </div>
                    </div>
                    <Space size={4} onClick={(e) => e.stopPropagation()}>
                      <Badge count={cat.values_count || 0} showZero color={isSelected ? '#032DA1' : '#94A3B8'} />
                      <Button
                        type="text"
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => {
                          setEditingCategory(cat);
                          catForm.setFieldsValue(cat);
                          setCatModalOpen(true);
                        }}
                      />
                      {!cat.values_count && (
                        <Popconfirm
                          title="Delete this empty type category?"
                          onConfirm={() => deleteCategoryMutation.mutate(cat.id)}
                        >
                          <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                        </Popconfirm>
                      )}
                    </Space>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Col>

      {/* Right Column: Hierarchical Values Tree */}
      <Col xs={24} lg={16}>
        <div
          style={{
            border: '1px solid #E2E8F0',
            borderRadius: 12,
            padding: 16,
            background: '#FFFFFF',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div>
              <Space align="center">
                <ApartmentOutlined style={{ color: '#032DA1', fontSize: 18 }} />
                <Typography.Title level={5} style={{ margin: 0 }}>
                  {activeCategoryObj?.name || selectedCategory}
                </Typography.Title>
                {activeCategoryObj?.name_np && <Tag color="blue">{activeCategoryObj.name_np}</Tag>}
                <Tag color={activeCategoryObj?.is_hierarchical ? 'geekblue' : 'default'}>
                  {activeCategoryObj?.is_hierarchical ? 'Parent-Child Hierarchy' : 'Flat List'}
                </Tag>
              </Space>
              {activeCategoryObj?.description && (
                <div style={{ fontSize: 12.5, color: '#64748B', marginTop: 2 }}>{activeCategoryObj.description}</div>
              )}
            </div>

            <Button type="primary" icon={<PlusOutlined />} onClick={() => openAddValue(null)}>
              Add Root Value
            </Button>
          </div>

          <Table
            rowKey="id"
            size="small"
            loading={valuesQuery.isLoading}
            dataSource={treeValues}
            pagination={false}
            expandable={{ defaultExpandAllRows: true }}
            locale={{ emptyText: <Empty description="No values yet. Click 'Add Root Value' to start." /> }}
            columns={[
              {
                title: 'Value Name (EN / नेपाली)',
                render: (_: any, r: any) => (
                  <span>
                    <strong>{r.name}</strong>
                    {r.name_np && <span style={{ color: '#64748B', marginLeft: 6 }}>({r.name_np})</span>}
                    {r.level > 0 && (
                      <Tag style={{ marginLeft: 8 }} color="cyan">
                        L{r.level}
                      </Tag>
                    )}
                  </span>
                ),
              },
              {
                title: 'Code',
                dataIndex: 'code',
                width: 150,
                render: (c: string) => <code>{c}</code>,
              },
              {
                title: 'Status',
                dataIndex: 'is_active',
                width: 90,
                render: (a: boolean) => <StatusBadge status={a ? 'active' : 'disabled'} />,
              },
              {
                title: 'Actions',
                width: 220,
                render: (_: any, r: any) => (
                  <Space size={4}>
                    {activeCategoryObj?.is_hierarchical !== false && (
                      <Button size="small" icon={<SubnodeOutlined />} onClick={() => openAddValue(r.id)}>
                        Child
                      </Button>
                    )}
                    <Button size="small" icon={<EditOutlined />} onClick={() => openEditValue(r)}>
                      Edit
                    </Button>
                    <Popconfirm
                      title="Delete this value?"
                      onConfirm={() => deleteValueMutation.mutate(r.id)}
                    >
                      <Button size="small" danger icon={<DeleteOutlined />} />
                    </Popconfirm>
                  </Space>
                ),
              },
            ]}
          />
        </div>
      </Col>

      {/* Create / Edit Type Category Modal */}
      <Modal
        title={editingCategory ? `Edit Type Category: ${editingCategory.name}` : 'Create Custom Type Category'}
        open={catModalOpen}
        onCancel={() => {
          setCatModalOpen(false);
          setEditingCategory(null);
        }}
        onOk={() => catForm.submit()}
        confirmLoading={saveCategoryMutation.isPending}
      >
        <Form form={catForm} layout="vertical" onFinish={(vals) => saveCategoryMutation.mutate(vals)}>
          <Form.Item label="Category Name (English)" name="name" rules={[{ required: true }]}>
            <Input
              placeholder="e.g. Scholarship Tier, Hostel Block, Committee Role"
              onChange={(e) => {
                if (!editingCategory) {
                  const slug = e.target.value
                    .toLowerCase()
                    .trim()
                    .replace(/[^a-z0-9]+/g, '_')
                    .replace(/^_+|_+$/g, '');
                  catForm.setFieldValue('code', slug);
                }
              }}
            />
          </Form.Item>
          <Form.Item label="Category Name (नेपाली)" name="name_np">
            <Input placeholder="e.g. छात्रवृत्ति तह, छात्रावास ब्लक" />
          </Form.Item>
          {!editingCategory && (
            <Form.Item label="Category Code (auto-generated)" name="code">
              <Input placeholder="e.g. scholarship_tier" />
            </Form.Item>
          )}
          <Form.Item label="Description" name="description">
            <Input placeholder="Short explanation of where this type is used" />
          </Form.Item>
          <Form.Item label="Support Parent-Child Hierarchy" name="is_hierarchical" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      {/* Create / Edit Type Value Modal */}
      <Modal
        title={editingValue ? `Edit Value: ${editingValue.name}` : `Add Value under ${activeCategoryObj?.name || selectedCategory}`}
        open={valModalOpen}
        onCancel={() => {
          setValModalOpen(false);
          setEditingValue(null);
        }}
        onOk={() => valForm.submit()}
        confirmLoading={saveValueMutation.isPending}
        width={640}
      >
        <Form form={valForm} layout="vertical" onFinish={(vals) => saveValueMutation.mutate(vals)}>
          <Row gutter={12}>
            {activeCategoryObj?.is_hierarchical !== false && (
              <Col span={24}>
                <Form.Item label="Parent Value (leave empty for Root / Top-Level)" name="parent_id">
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder="Select parent item (optional)"
                    options={flatValues
                      .filter((v: any) => !editingValue || v.id !== editingValue.id)
                      .map((v: any) => ({
                        value: v.id,
                        label: `${'— '.repeat(v.level || 0)}${v.name}${v.name_np ? ` (${v.name_np})` : ''}`,
                      }))}
                  />
                </Form.Item>
              </Col>
            )}
            <Col xs={24} md={12}>
              <Form.Item label="Value Name (English)" name="name" rules={[{ required: true }]}>
                <Input
                  placeholder="e.g. Engineering Faculty / Computer Dept"
                  onChange={(e) => {
                    if (!editingValue) {
                      const slug = e.target.value
                        .toLowerCase()
                        .trim()
                        .replace(/[^a-z0-9]+/g, '_')
                        .replace(/^_+|_+$/g, '');
                      valForm.setFieldValue('code', slug);
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Value Name (नेपाली)" name="name_np">
                <Input placeholder="e.g. इन्जिनियरिङ संकाय" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Code (Auto-generated)" name="code">
                <Input disabled={!!editingValue} placeholder="e.g. engineering_faculty" />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="Sort Order" name="sort_order">
                <Input type="number" placeholder="0" />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="Active" name="is_active" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="Description" name="description">
                <Input placeholder="Optional note or usage context" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </Row>
  );
};
