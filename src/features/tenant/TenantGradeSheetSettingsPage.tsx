import React, { useEffect, useState } from 'react';
import { DeleteOutlined, FileTextOutlined, SaveOutlined, UploadOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Col, Input, Popconfirm, Row, Space, Switch, Tag, Typography, Upload } from 'antd';
import { useNavigate } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, notify } from '../../widgets';
import {
  DEFAULT_GS_SLOTS,
  type FooterSlot,
  FooterSlotsEditor,
  type SignatureItem,
  uploadDocumentSignature,
} from '../../widgets/DocumentFooterSettings';

export const TenantGradeSheetSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [showIssueDate, setShowIssueDate] = useState(true);
  const [slots, setSlots] = useState<FooterSlot[]>(DEFAULT_GS_SLOTS);
  const [newSigName, setNewSigName] = useState('');

  const gsSettingsQuery = useQuery({
    queryKey: ['tenant-grade-sheet-settings'],
    queryFn: async () =>
      (await tenantClient.get<{ data: any; signatures: SignatureItem[] }>('/tenant/certificates/grade-sheet-settings')).data,
  });

  useEffect(() => {
    if (gsSettingsQuery.data?.data) {
      setShowIssueDate(gsSettingsQuery.data.data.show_issue_date ?? true);
      if (Array.isArray(gsSettingsQuery.data.data.footer_slots)) {
        setSlots(gsSettingsQuery.data.data.footer_slots);
      }
    }
  }, [gsSettingsQuery.data]);

  const signatures: SignatureItem[] = gsSettingsQuery.data?.signatures || [];

  const saveMutation = useMutation({
    mutationFn: async () =>
      (
        await tenantClient.post('/tenant/certificates/grade-sheet-settings', {
          show_issue_date: showIssueDate,
          footer_slots: slots,
        })
      ).data,
    onSuccess: (res) => {
      notify.success('Saved', res?.message || 'Grade sheet footer settings updated.');
      void queryClient.invalidateQueries({ queryKey: ['tenant-grade-sheet-settings'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not save settings.'),
  });

  const deleteSigMutation = useMutation({
    mutationFn: async (id: string) => (await tenantClient.delete(`/tenant/certificates/signatures/${id}`)).data,
    onSuccess: (res) => {
      notify.success('Removed', res?.message || 'Signature removed.');
      void queryClient.invalidateQueries({ queryKey: ['tenant-grade-sheet-settings'] });
      void queryClient.invalidateQueries({ queryKey: ['tenant-certificate-settings'] });
    },
  });

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={4} style={{ margin: 0, color: '#0F172A' }}>
              Grade Sheet Footer Settings
            </Typography.Title>
            <Typography.Text type="secondary">
              Configure signature slots, custom labels, stamps/signatures, and issue date for Exam Grade Sheets.
            </Typography.Text>
          </div>
          <Space>
            <Button icon={<FileTextOutlined />} onClick={() => navigate('/app/module/exam-marks')}>
              Marks &amp; Grade Sheets
            </Button>
            <Button type="primary" icon={<SaveOutlined />} loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
              Save Grade Sheet Settings
            </Button>
          </Space>
        </div>

        <AnimatedCard title="Exam Grade Sheet Footer Slots" loading={gsSettingsQuery.isLoading}>
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
            <Switch checked={showIssueDate} onChange={setShowIssueDate} />
            <span style={{ fontWeight: 600, color: '#0F172A' }}>Show Date of Issue in Grade Sheet Footer</span>
          </div>

          <FooterSlotsEditor
            slots={slots}
            onChange={setSlots}
            signatures={signatures}
            onUploadCustom={async (slotKey, file) => {
              const { url } = await uploadDocumentSignature(file, `GradeSheet ${slotKey}`, false);
              if (url) {
                setSlots((prev) => prev.map((s) => (s.key === slotKey ? { ...s, custom_image_url: url } : s)));
                notify.success('Uploaded', 'Custom footer image ready. Click Save Grade Sheet Settings.');
              }
            }}
          />
        </AnimatedCard>

        <AnimatedCard title={`Institution Signature & Seal Library (${signatures.length})`}>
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
                void uploadDocumentSignature(file, newSigName.trim() || file.name, true).then(() => {
                  setNewSigName('');
                  void queryClient.invalidateQueries({ queryKey: ['tenant-grade-sheet-settings'] });
                  void queryClient.invalidateQueries({ queryKey: ['tenant-certificate-settings'] });
                });
                return false;
              }}
            >
              <Button icon={<UploadOutlined />}>Upload to Library</Button>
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
                  <div style={{ height: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                    <img src={sig.image_url} alt={sig.name} style={{ maxHeight: 56, maxWidth: '100%', objectFit: 'contain' }} />
                  </div>
                  <div style={{ marginBottom: 6 }}>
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
      </div>
    </AnimatedPage>
  );
};
