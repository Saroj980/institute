import React, { useEffect, useState } from 'react';
import {
  AppstoreAddOutlined,
  BankOutlined,
  DeleteOutlined,
  EyeOutlined,
  FileTextOutlined,
  GlobalOutlined,
  PlusOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  DatePicker,
  Divider,
  Form,
  Grid,
  Image,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Spin,
  Switch,
  Tabs,
  Typography,
  Upload,
} from 'antd';
import dayjs from 'dayjs';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, formatBsCompact, notify } from '../../widgets';
import { ExamTypesSettingsManager } from './ExamTypesSettingsManager';
import { TypesHierarchyManager } from './TypesHierarchyManager';

export const TenantSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [profileForm] = Form.useForm();
  const screens = Grid.useBreakpoint();
  const isCompact = screens.lg === false;

  const [provinceId, setProvinceId] = useState<number | undefined>();
  const [districtId, setDistrictId] = useState<number | undefined>();
  const [logoPreviewOpen, setLogoPreviewOpen] = useState(false);
  const [localLogoPreview, setLocalLogoPreview] = useState<string | null>(null);
  const watchedLogoUrl = Form.useWatch('logo_url', profileForm);

  const settingsQuery = useQuery({
    queryKey: ['tenant-settings'],
    queryFn: async () => (await tenantClient.get<{ data: any }>('/tenant/settings')).data.data,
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

  useEffect(() => {
    if (settingsQuery.data) {
      const d = settingsQuery.data;
      setProvinceId(d.province_id ?? undefined);
      setDistrictId(d.district_id ?? undefined);
      if (d.logo_url) {
        localStorage.setItem('bblearn_tenant_logo_url', d.logo_url);
      }
      profileForm.setFieldsValue({
        ...d,
        estd_date_ad_picker: d.estd_date_ad ? dayjs(d.estd_date_ad) : undefined,
        social_links: d.social_links || {},
        extra_details: d.extra_details || [],
      });
    }
  }, [settingsQuery.data, profileForm]);

  const saveProfileMutation = useMutation({
    mutationFn: async (values: any) => {
      const adDate = values.estd_date_ad_picker ? values.estd_date_ad_picker.format('YYYY-MM-DD') : null;
      const bsDate = adDate ? formatBsCompact(adDate) : values.estd_date_bs || null;
      const payload = {
        ...values,
        estd_date_ad: adDate,
        estd_date_bs: bsDate,
      };
      delete payload.estd_date_ad_picker;
      return (await tenantClient.put('/tenant/settings', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-settings'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Unable to save settings'),
  });

  const handleLogoUpload = async (file: File) => {
    const objUrl = URL.createObjectURL(file);
    setLocalLogoPreview(objUrl);
    const fd = new FormData();
    fd.append('logo', file);
    try {
      const res = await tenantClient.post('/tenant/settings/logo', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      notify.fromApiResponse(res.data);
      profileForm.setFieldValue('logo_url', res.data.logo_url);
      if (res.data.logo_url) {
        localStorage.setItem('bblearn_tenant_logo_url', res.data.logo_url);
        setLocalLogoPreview(null);
      }
      queryClient.invalidateQueries({ queryKey: ['tenant-settings'] });
    } catch (err: any) {
      setLocalLogoPreview(null);
      notify.error('Upload Failed', err?.response?.data?.message || 'Logo upload error');
    }
    return false;
  };

  const activeLogoUrl = localLogoPreview || watchedLogoUrl || settingsQuery.data?.logo_url || '';

  if (settingsQuery.isLoading) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <AnimatedPage>
      <div style={{ marginBottom: 16 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Institution Profile, Settings & Custom Types
        </Typography.Title>
        <Typography.Text type="secondary">
          Manage main institution branding, PAN, established date, address, social media, designations, and custom lookup types.
        </Typography.Text>
      </div>

      <AnimatedCard>
        <Tabs
          tabPosition={isCompact ? 'top' : 'left'}
          items={[
            {
              key: 'profile',
              label: (
                <span>
                  <BankOutlined /> {isCompact ? 'Profile & Legal' : 'Profile & Legal'}
                </span>
              ),
              children: (
                <Form
                  form={profileForm}
                  layout="vertical"
                  onFinish={(vals) => saveProfileMutation.mutate(vals)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
                    <div
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: 12,
                        border: '1px solid #E2E8F0',
                        background: '#F8FAFC',
                        display: 'grid',
                        placeItems: 'center',
                        overflow: 'hidden',
                      }}
                    >
                      {activeLogoUrl ? (
                        <Image
                          src={activeLogoUrl}
                          alt="Institution Logo"
                          width={64}
                          height={64}
                          style={{ objectFit: 'contain' }}
                        />
                      ) : (
                        <BankOutlined style={{ fontSize: 28, color: '#032DA1' }} />
                      )}
                    </div>
                    <div>
                      <Space wrap>
                        <Upload accept="image/*" showUploadList={false} beforeUpload={handleLogoUpload}>
                          <Button icon={<UploadOutlined />}>Upload Institution Logo</Button>
                        </Upload>
                        {activeLogoUrl && (
                          <Button icon={<EyeOutlined />} onClick={() => setLogoPreviewOpen(true)}>
                            Preview Logo
                          </Button>
                        )}
                      </Space>
                      <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
                        PNG/JPG up to 2MB, or click Preview Logo to inspect on light &amp; dark backgrounds.
                      </div>
                    </div>
                  </div>

                  <Row gutter={16}>
                    <Col xs={24} md={5}>
                      <Form.Item
                        label="Institution Code"
                        name="institution_code"
                        tooltip="Used for SaaS login & auto-generating Student/Instructor/Staff IDs (e.g. BMS)"
                        rules={[
                          { required: true, message: 'Enter institution code' },
                          { pattern: /^[A-Za-z0-9_-]+$/, message: 'Letters, numbers, - or _ only' },
                        ]}
                      >
                        <Input placeholder="e.g. BMS" style={{ textTransform: 'uppercase', fontWeight: 600 }} maxLength={24} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={7}>
                      <Form.Item label="Institution Name (English)" name="name" rules={[{ required: true }]}>
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="Institution Name (Nepali)" name="name_np">
                        <Input placeholder="संस्थाको नाम" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="Tagline / Motto" name="tagline">
                        <Input placeholder="Excellence in Technical Education" />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Row gutter={16}>
                    <Col xs={24} md={6}>
                      <Form.Item label="Established Date (AD)" name="estd_date_ad_picker">
                        <DatePicker
                          style={{ width: '100%' }}
                          onChange={(d) => {
                            if (d) {
                              profileForm.setFieldValue('estd_date_bs', formatBsCompact(d.toDate()));
                            }
                          }}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="Established Date (BS)" name="estd_date_bs">
                        <Input placeholder="e.g. 2055-01-15" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="PAN Number" name="pan_number">
                        <Input placeholder="e.g. 601234567" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="Registration / Affiliation No." name="registration_number">
                        <Input placeholder="e.g. CTEVT-0451" />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Row gutter={16}>
                    <Col xs={24} md={6}>
                      <Form.Item label="Official Email" name="email" rules={[{ type: 'email' }]}>
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="Official Phone (+977)" name="phone">
                        <Input placeholder="+977014123456" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="Website" name="website">
                        <Input prefix={<GlobalOutlined />} placeholder="https://..." />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="Calendar Display Mode" name="calendar_mode">
                        <Select
                          options={[
                            { value: 'dual', label: 'BS + AD Dual' },
                            { value: 'bs_primary', label: 'BS Primary' },
                            { value: 'ad_primary', label: 'AD Primary' },
                          ]}
                        />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Divider>Main Address (Nepal Administrative Regions)</Divider>

                  <Row gutter={16}>
                    <Col xs={24} md={5}>
                      <Form.Item label="Province" name="province_id">
                        <Select
                          allowClear
                          showSearch
                          optionFilterProp="label"
                          onChange={(val) => {
                            setProvinceId(val);
                            setDistrictId(undefined);
                            profileForm.setFieldsValue({ district_id: undefined, municipality_id: undefined });
                          }}
                          options={(provincesQuery.data || []).map((p: any) => ({ value: p.id, label: p.name }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={5}>
                      <Form.Item label="District" name="district_id">
                        <Select
                          allowClear
                          showSearch
                          optionFilterProp="label"
                          onChange={(val) => {
                            setDistrictId(val);
                            profileForm.setFieldValue('municipality_id', undefined);
                          }}
                          options={(districtsQuery.data || []).map((d: any) => ({ value: d.id, label: d.name }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="Municipality / Rural Mun." name="municipality_id">
                        <Select
                          allowClear
                          showSearch
                          optionFilterProp="label"
                          options={(municipalitiesQuery.data || []).map((m: any) => ({ value: m.id, label: m.name }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={3}>
                      <Form.Item label="Ward" name="ward_number">
                        <Input placeholder="10" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={5}>
                      <Form.Item label="Tole / Street" name="address_line">
                        <Input />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Divider>Social Media Links</Divider>

                  <Row gutter={16}>
                    <Col xs={24} md={6}>
                      <Form.Item label="Facebook URL" name={['social_links', 'facebook']}>
                        <Input placeholder="https://facebook.com/..." />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="Instagram URL" name={['social_links', 'instagram']}>
                        <Input placeholder="https://instagram.com/..." />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="YouTube URL" name={['social_links', 'youtube']}>
                        <Input placeholder="https://youtube.com/..." />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label="LinkedIn URL" name={['social_links', 'linkedin']}>
                        <Input placeholder="https://linkedin.com/..." />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Divider>Dynamic Institution Details (Affiliation, School Code, Custom Info)</Divider>
                  <Typography.Paragraph type="secondary" style={{ fontSize: 12.5, marginTop: -8, marginBottom: 12 }}>
                    Add any extra institutional details (e.g. CTEVT Affiliation No, IEMIS Code, Motto). Items toggled ON will appear in the PDF Form Header.
                  </Typography.Paragraph>

                  <Form.List name="extra_details">
                    {(fields, { add, remove }) => (
                      <>
                        {fields.map(({ key, name, ...restField }) => (
                          <Row key={key} gutter={12} align="middle" style={{ marginBottom: 8 }}>
                            <Col xs={24} md={8}>
                              <Form.Item
                                {...restField}
                                name={[name, 'label']}
                                rules={[{ required: true, message: 'Label required' }]}
                                style={{ marginBottom: 0 }}
                              >
                                <Input placeholder="e.g. CTEVT Affiliation No" />
                              </Form.Item>
                            </Col>
                            <Col xs={24} md={10}>
                              <Form.Item
                                {...restField}
                                name={[name, 'value']}
                                rules={[{ required: true, message: 'Value required' }]}
                                style={{ marginBottom: 0 }}
                              >
                                <Input placeholder="e.g. 2701-CTEVT-2079" />
                              </Form.Item>
                            </Col>
                            <Col xs={16} md={4}>
                              <Form.Item
                                {...restField}
                                name={[name, 'show_in_header']}
                                valuePropName="checked"
                                initialValue={true}
                                style={{ marginBottom: 0 }}
                              >
                                <Switch checkedChildren="PDF Header" unCheckedChildren="Hidden" />
                              </Form.Item>
                            </Col>
                            <Col xs={8} md={2}>
                              <Button danger icon={<DeleteOutlined />} onClick={() => remove(name)} />
                            </Col>
                          </Row>
                        ))}
                        <Button
                          type="dashed"
                          icon={<PlusOutlined />}
                          onClick={() => add({ label: '', value: '', show_in_header: true })}
                          style={{ marginBottom: 16 }}
                        >
                          Add Custom Institution Detail
                        </Button>
                      </>
                    )}
                  </Form.List>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Button type="primary" htmlType="submit" loading={saveProfileMutation.isPending}>
                      Save Institution Profile & Settings
                    </Button>
                  </div>
                </Form>
              ),
            },
            {
              key: 'types',
              label: (
                <span>
                  <AppstoreAddOutlined /> Designations & Types
                </span>
              ),
              children: <TypesHierarchyManager />,
            },
            {
              key: 'exam-types',
              label: (
                <span>
                  <FileTextOutlined /> Exam Types
                </span>
              ),
              children: <ExamTypesSettingsManager />,
            },
          ]}
        />
      </AnimatedCard>

      <Modal
        title="Institution Logo Preview"
        open={logoPreviewOpen}
        onCancel={() => setLogoPreviewOpen(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setLogoPreviewOpen(false)}>
            Close
          </Button>,
        ]}
      >
        <Row gutter={16}>
          <Col span={12}>
            <div style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 20, textAlign: 'center', background: '#FFFFFF' }}>
              <div style={{ fontSize: 12, color: '#64748B', marginBottom: 10 }}>Light / PDF Header</div>
              <img src={activeLogoUrl} alt="Logo Light Preview" style={{ maxWidth: 140, maxHeight: 140, objectFit: 'contain' }} />
            </div>
          </Col>
          <Col span={12}>
            <div style={{ border: '1px solid #1E293B', borderRadius: 12, padding: 20, textAlign: 'center', background: '#032DA1' }}>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginBottom: 10 }}>Dark Sidebar / Brand</div>
              <img src={activeLogoUrl} alt="Logo Dark Preview" style={{ maxWidth: 140, maxHeight: 140, objectFit: 'contain' }} />
            </div>
          </Col>
        </Row>
      </Modal>
    </AnimatedPage>
  );
};
