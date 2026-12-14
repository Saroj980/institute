import React from 'react';
import { DeleteOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { Button, Col, Input, Row, Select, Space, Switch, Upload } from 'antd';
import { tenantClient } from '../shared/api/tenantClient';
import { notify } from './index';

export interface SignatureItem {
  id: string;
  name: string;
  image_url: string;
}

export interface FooterSlot {
  key: string;
  enabled: boolean;
  label: string;
  image_mode: 'none' | 'institution' | 'custom';
  institution_signature_id?: string | null;
  custom_image_url?: string | null;
}

export const DEFAULT_CERT_SLOTS: FooterSlot[] = [
  { key: 'left', enabled: true, label: 'Prepared By', image_mode: 'none' },
  { key: 'center', enabled: false, label: 'School Seal', image_mode: 'none' },
  { key: 'right', enabled: true, label: 'Principal', image_mode: 'none' },
];

export const DEFAULT_GS_SLOTS: FooterSlot[] = [
  { key: 'left', enabled: true, label: 'CLASS TEACHER', image_mode: 'none' },
  { key: 'center', enabled: true, label: 'PRINCIPAL', image_mode: 'none' },
  { key: 'right', enabled: true, label: 'SCHOOL SEAL', image_mode: 'none' },
];

export async function uploadDocumentSignature(
  file: File,
  name: string,
  saveToLibrary: boolean,
): Promise<{ item: SignatureItem | null; url: string | null }> {
  const fd = new FormData();
  fd.append('image', file);
  fd.append('name', name);
  fd.append('save_to_library', saveToLibrary ? '1' : '0');
  const res = await tenantClient.post<{ data: SignatureItem; message: string }>('/tenant/certificates/signatures', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  if (saveToLibrary) {
    notify.success('Uploaded', res.data?.message || 'Signature added to institution library.');
  }
  return { item: res.data?.data || null, url: res.data?.data?.image_url || null };
}

export const FooterSlotsEditor: React.FC<{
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
