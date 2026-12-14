import React, { useEffect, useState } from 'react';
import {
  DeleteOutlined,
  FileTextOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
  SaveOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Divider,
  Form,
  Input,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Tabs,
  Tag,
  Typography,
  Upload,
} from 'antd';
import { useNavigate } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, notify } from '../../widgets';

interface SignatureItem {
  id: string;
  name: string;
  image_url: string;
}

interface FooterSlot {
  key: string;
  enabled: boolean;
  label: string;
  image_mode: 'none' | 'institution' | 'custom';
  institution_signature_id?: string | null;
  custom_image_url?: string | null;
}

const DEFAULT_CERT_SLOTS: FooterSlot[] = [
  { key: 'left', enabled: true, label: 'Prepared By', image_mode: 'none' },
  { key: 'center', enabled: false, label: 'School Seal', image_mode: 'none' },
  { key: 'right', enabled: true, label: 'Principal', image_mode: 'none' },
];

const DEFAULT_GS_SLOTS: FooterSlot[] = [
  { key: 'left', enabled: true, label: 'CLASS TEACHER', image_mode: 'none' },
  { key: 'center', enabled: true, label: 'PRINCIPAL', image_mode: 'none' },
  { key: 'right', enabled: true, label: 'SCHOOL SEAL', image_mode: 'none' },
];

const FooterSlotsEditor: React.FC<{
  slots: FooterSlot[];
  onChange: (next: FooterSlot[]) => void;
  signatures: SignatureItem[];
  onUploadCustom: (slotKey: string, file: File) => Promise<void>;
}> = ({ slots, onChange, signatures, onUploadCustom }) => {
  const updateSlot = (key: string, patch: Partial<FooterSlot>) => {
    onChange(slots.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  };

  const addSlot = () => {
    onChange([
      ...slots,
      {
        key: `slot-${Date.now()}`,
        enabled: true,
        label: `Signatory ${slots.length + 1}`,
        image_mode: 'none',
      },
    ]);
  };

  const removeSlot = (key: string) => {
    onChange(slots.filter((s) => s.key !== key));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button size="small" icon={<PlusOutlined />} onClick={addSlot}>
          Add Footer Slot
        </Button>
      </div>
      <Row gutter={[14, 14]}>
        {slots.map((slot, idx) => {
          const selectedInstSig = signatures.find((sig) => sig.id === slot.institution_signature_id);
          const previewUrl =
            slot.image_mode === 'institution'
              ? selectedInstSig?.image_url
              : slot.image_mode === 'custom'
                ? slot.custom_image_url
                : null;

          return (
            <Col xs={24} md={8} key={slot.key}>
              <div
                style={{
                  border: '1px solid #E2E8F0',
                  borderRadius: 10,
                  padding: 14,
                  background: slot.enabled ? '#FFFFFF' : '#F8FAFC',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ color: '#0F172A' }}>Footer Slot #{idx + 1}</strong>
                  <Space size={6}>
                    <Switch
                      size="small"
                      checked={slot.enabled}
                      checkedChildren="Shown"
                      unCheckedChildren="Hidden"
                      onChange={(v) => updateSlot(slot.key, { enabled: v })}
                    />
                    <Button
                      size="small"
                      danger
                      type="text"
                      icon={<DeleteOutlined />}
                      title="Remove slot"
                      onClick={() => removeSlot(slot.key)}
                    />
                  </Space>
                </div>

                <div>
                  <div style={{ fontSize: 12, color: '#64748B', marginBottom: 4 }}>Signature / Seal Label</div>
                  <Input
                    value={slot.label}
                    disabled={!slot.enabled}
                    placeholder="e.g. Principal"
                    onChange={(e) => updateSlot(slot.key, { label: e.target.value })}
                  />
                </div>

                <div>
                  <div style={{ fontSize: 12, color: '#64748B', marginBottom: 4 }}>Signature / Seal Image</div>
                  <Select
                    style={{ width: '100%' }}
                    disabled={!slot.enabled}
                    value={slot.image_mode || 'none'}
                    onChange={(v) => updateSlot(slot.key, { image_mode: v })}
                    options={[
                      { value: 'none', label: 'None (Line Only)' },
                      { value: 'institution', label: 'Use Institution Signature' },
                      { value: 'custom', label: 'Upload Custom Image' },
                    ]}
                  />
                </div>

                {slot.enabled && slot.image_mode === 'institution' && (
                  <Select
                    allowClear
                    style={{ width: '100%' }}
                    placeholder="Select from Institution Library"
                    value={slot.institution_signature_id || undefined}
                    onChange={(v) => updateSlot(slot.key, { institution_signature_id: v || null })}
                    options={signatures.map((sig) => ({ value: sig.id, label: sig.name }))}
                  />
                )}

                {slot.enabled && slot.image_mode === 'custom' && (
                  <Upload
                    accept="image/*"
                    showUploadList={false}
                    beforeUpload={(file) => {
                      void onUploadCustom(slot.key, file);
                      return false;
                    }}
                  >
                    <Button icon={<UploadOutlined />} block>
                      {slot.custom_image_url ? 'Replace Custom Image' : 'Upload Signature / Seal'}
                    </Button>
                  </Upload>
                )}

                {slot.enabled && previewUrl && (
                  <div
                    style={{
                      border: '1px dashed #CBD5E1',
                      borderRadius: 8,
                      padding: 8,
                      textAlign: 'center',
                      background: '#F8FAFC',
                    }}
                  >
                    <img src={previewUrl} alt={slot.label} style={{ maxHeight: 54, maxWidth: '100%', objectFit: 'contain' }} />
                  </div>
                )}
              </div>
            </Col>
          );
        })}
      </Row>
    </div>
  );
};

export const TenantCertificateSettingsPage: React.FC<{ defaultTab?: 'certificate' | 'gradesheet' | 'signatures' }> = ({
  defaultTab = 'certificate',
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [certForm] = Form.useForm();
  const [activeTab, setActiveTab] = useState<'certificate' | 'gradesheet' | 'signatures'>(defaultTab);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const [certSlots, setCertSlots] = useState<FooterSlot[]>(DEFAULT_CERT_SLOTS);
  const [gsShowIssueDate, setGsShowIssueDate] = useState(true);
  const [gsSlots, setGsSlots] = useState<FooterSlot[]>(DEFAULT_GS_SLOTS);
  const [newSigName, setNewSigName] = useState('');

  const certSettingsQuery = useQuery({
    queryKey: ['tenant-certificate-settings'],
    queryFn: async () =>
      (await tenantClient.get<{ data: any; signatures: SignatureItem[] }>('/tenant/certificates/settings')).data,
  });

  const gsSettingsQuery = useQuery({
    queryKey: ['tenant-grade-sheet-settings'],
    queryFn: async () =>
      (await tenantClient.get<{ data: any; signatures: SignatureItem[] }>('/tenant/certificates/grade-sheet-settings')).data,
  });

  useEffect(() => {
    if (certSettingsQuery.data?.data) {
      certForm.setFieldsValue(certSettingsQuery.data.data);
      if (Array.isArray(certSettingsQuery.data.data.footer_slots)) {
        setCertSlots(certSettingsQuery.data.data.footer_slots);
      }
    }
  }, [certSettingsQuery.data, certForm]);

  useEffect(() => {
    if (gsSettingsQuery.data?.data) {
      setGsShowIssueDate(gsSettingsQuery.data.data.show_issue_date ?? true);
      if (Array.isArray(gsSettingsQuery.data.data.footer_slots)) {
        setGsSlots(gsSettingsQuery.data.data.footer_slots);
      }
    }
  }, [gsSettingsQuery.data]);

  const signatures: SignatureItem[] = certSettingsQuery.data?.signatures || gsSettingsQuery.data?.signatures || [];

  const saveCertMutation = useMutation({
    mutationFn: async () => {
      const vals = await certForm.validateFields();
      return (
        await tenantClient.post('/tenant/certificates/settings', {
          ...vals,
          footer_slots: certSlots,
        })
      ).data;
    },
    onSuccess: (res) => {
      notify.success('Saved', res?.message || 'Certificate settings updated.');
      void queryClient.invalidateQueries({ queryKey: ['tenant-certificate-settings'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not save settings.'),
  });

  const saveGsMutation = useMutation({
    mutationFn: async () =>
      (
        await tenantClient.post('/tenant/certificates/grade-sheet-settings', {
          show_issue_date: gsShowIssueDate,
          footer_slots: gsSlots,
        })
      ).data,
    onSuccess: (res) => {
      notify.success('Saved', res?.message || 'Grade sheet footer settings updated.');
      void queryClient.invalidateQueries({ queryKey: ['tenant-grade-sheet-settings'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not save settings.'),
  });

  const uploadSignatureFile = async (file: File, name: string, saveToLibrary: boolean): Promise<string | null> => {
    const fd = new FormData();
    fd.append('image', file);
    fd.append('name', name);
    fd.append('save_to_library', saveToLibrary ? '1' : '0');
    const res = await tenantClient.post<{ data: SignatureItem; message: string }>('/tenant/certificates/signatures', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    if (saveToLibrary) {
      notify.success('Uploaded', res.data?.message || 'Signature added to institution library.');
      setNewSigName('');
      void queryClient.invalidateQueries({ queryKey: ['tenant-certificate-settings'] });
      void queryClient.invalidateQueries({ queryKey: ['tenant-grade-sheet-settings'] });
    }
    return res.data?.data?.image_url || null;
  };

  const deleteSigMutation = useMutation({
    mutationFn: async (id: string) => (await tenantClient.delete(`/tenant/certificates/signatures/${id}`)).data,
    onSuccess: (res) => {
      notify.success('Removed', res?.message || 'Signature removed.');
      void queryClient.invalidateQueries({ queryKey: ['tenant-certificate-settings'] });
      void queryClient.invalidateQueries({ queryKey: ['tenant-grade-sheet-settings'] });
    },
  });

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={4} style={{ margin: 0, color: '#0F172A' }}>
              Certificate &amp; Grade Sheet Document Settings
            </Typography.Title>
            <Typography.Text type="secondary">
              Configure header details, institution signature library, certificate footers, and exam grade sheet footers.
            </Typography.Text>
          </div>
          <Space>
            <Button icon={<SafetyCertificateOutlined />} onClick={() => navigate('/app/certificates/issuance')}>
              Certificate Issuance
            </Button>
          </Space>
        </div>

        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as 'certificate' | 'gradesheet' | 'signatures')}
          items={[
            {
              key: 'certificate',
              label: (
                <span>
                  <SafetyCertificateOutlined /> Certificate Settings
                </span>
              ),
              children: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <Form form={certForm} layout="vertical">
                    <AnimatedCard
                      title="Header Details, Colors & Defaults"
                      loading={certSettingsQuery.isLoading}
                      extra={
                        <Button
                          type="primary"
                          icon={<SaveOutlined />}
                          loading={saveCertMutation.isPending}
                          onClick={() => saveCertMutation.mutate()}
                        >
                          Save Certificate Settings
                        </Button>
                      }
                    >
                      <Row gutter={[16, 8]}>
                        <Col xs={12} sm={6} md={4}>
                          <Form.Item name="show_affiliation" label="Show Affiliation" valuePropName="checked">
                            <Switch />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={6} md={4}>
                          <Form.Item name="show_address" label="Show Address" valuePropName="checked">
                            <Switch />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={6} md={4}>
                          <Form.Item name="show_contact" label="Show Contact" valuePropName="checked">
                            <Switch />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={6} md={4}>
                          <Form.Item name="show_reg_estd" label="Show Reg / Estd" valuePropName="checked">
                            <Switch />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={6} md={4}>
                          <Form.Item name="show_tagline" label="Show Tagline" valuePropName="checked">
                            <Switch />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={6} md={4}>
                          <Form.Item name="show_watermark" label="Show Watermark" valuePropName="checked">
                            <Switch />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={6} md={4}>
                          <Form.Item name="show_student_photo" label="Show Photo" valuePropName="checked">
                            <Switch />
                          </Form.Item>
                        </Col>
                      </Row>

                      <Divider style={{ margin: '8px 0 16px' }} />

                      <Row gutter={16}>
                        <Col xs={12} sm={6}>
                          <Form.Item name="border_color" label="Border & Text Color">
                            <Input type="color" style={{ width: '100%', height: 36, padding: 2 }} />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={6}>
                          <Form.Item name="badge_color" label="Title Pill Color">
                            <Input type="color" style={{ width: '100%', height: 36, padding: 2 }} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} sm={6}>
                          <Form.Item name="default_character_remark" label="Default Moral Character">
                            <Input placeholder="Good" />
                          </Form.Item>
                        </Col>
                        <Col xs={24} sm={6}>
                          <Form.Item name="default_course_duration" label="Default Course Duration">
                            <Input placeholder="Three Year Course" />
                          </Form.Item>
                        </Col>
                      </Row>
                    </AnimatedCard>
                  </Form>

                  <AnimatedCard title="Certificate Footer Slots (Signatures & Seals)">
                    <FooterSlotsEditor
                      slots={certSlots}
                      onChange={setCertSlots}
                      signatures={signatures}
                      onUploadCustom={async (slotKey, file) => {
                        const url = await uploadSignatureFile(file, `Cert ${slotKey}`, false);
                        if (url) {
                          setCertSlots((prev) =>
                            prev.map((s) => (s.key === slotKey ? { ...s, custom_image_url: url } : s)),
                          );
                          notify.success('Uploaded', 'Custom footer image ready. Click Save Certificate Settings.');
                        }
                      }}
                    />
                  </AnimatedCard>
                </div>
              ),
            },
            {
              key: 'gradesheet',
              label: (
                <span>
                  <FileTextOutlined /> Exam Grade Sheet Footer
                </span>
              ),
              children: (
                <AnimatedCard
                  title="Exam Grade Sheet Footer Configuration"
                  loading={gsSettingsQuery.isLoading}
                  extra={
                    <Button
                      type="primary"
                      icon={<SaveOutlined />}
                      loading={saveGsMutation.isPending}
                      onClick={() => saveGsMutation.mutate()}
                    >
                      Save Grade Sheet Footer
                    </Button>
                  }
                >
                  <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Switch checked={gsShowIssueDate} onChange={setGsShowIssueDate} />
                    <span style={{ fontWeight: 600, color: '#0F172A' }}>Show Date of Issue in Grade Sheet Footer</span>
                  </div>

                  <FooterSlotsEditor
                    slots={gsSlots}
                    onChange={setGsSlots}
                    signatures={signatures}
                    onUploadCustom={async (slotKey, file) => {
                      const url = await uploadSignatureFile(file, `GradeSheet ${slotKey}`, false);
                      if (url) {
                        setGsSlots((prev) =>
                          prev.map((s) => (s.key === slotKey ? { ...s, custom_image_url: url } : s)),
                        );
                        notify.success('Uploaded', 'Custom footer image ready. Click Save Grade Sheet Footer.');
                      }
                    }}
                  />
                </AnimatedCard>
              ),
            },
            {
              key: 'signatures',
              label: (
                <span>
                  <UploadOutlined /> Institution Signatures &amp; Seals ({signatures.length})
                </span>
              ),
              children: (
                <AnimatedCard title="Institution Signature & Seal Library">
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
                    <Input
                      style={{ width: 260 }}
                      placeholder="Label (e.g. Principal Sign, School Seal)"
                      value={newSigName}
                      onChange={(e) => setNewSigName(e.target.value)}
                    />
                    <Upload
                      accept="image/*"
                      showUploadList={false}
                      beforeUpload={(file) => {
                        void uploadSignatureFile(file, newSigName.trim() || file.name, true);
                        return false;
                      }}
                    >
                      <Button type="primary" icon={<UploadOutlined />}>
                        Upload Signature / Seal
                      </Button>
                    </Upload>
                  </div>

                  <Row gutter={[14, 14]}>
                    {signatures.map((sig) => (
                      <Col xs={12} sm={8} md={6} key={sig.id}>
                        <div
                          style={{
                            border: '1px solid #E2E8F0',
                            borderRadius: 10,
                            padding: 12,
                            textAlign: 'center',
                            background: '#FFFFFF',
                          }}
                        >
                          <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                            <img src={sig.image_url} alt={sig.name} style={{ maxHeight: 60, maxWidth: '100%', objectFit: 'contain' }} />
                          </div>
                          <div style={{ fontWeight: 600, fontSize: 13, color: '#0F172A', marginBottom: 6 }}>
                            <Tag color="blue">{sig.name}</Tag>
                          </div>
                          <Popconfirm title="Remove this signature?" onConfirm={() => deleteSigMutation.mutate(sig.id)}>
                            <Button size="small" danger icon={<DeleteOutlined />}>
                              Remove
                            </Button>
                          </Popconfirm>
                        </div>
                      </Col>
                    ))}
                  </Row>
                </AnimatedCard>
              ),
            },
          ]}
        />
      </div>
    </AnimatedPage>
  );
};
