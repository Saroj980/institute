import React, { useEffect } from 'react';
import { MobileOutlined } from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import { Col, Form, Input, Modal, Row, Select, Switch, Tag } from 'antd';
import { tenantClient } from '../shared/api/tenantClient';
import { notify } from './NotifyCenter';

export interface RegisteredDeviceInfo {
  id: number;
  device_id: string;
  device_name?: string | null;
  platform: 'android' | 'ios' | 'web' | 'other';
  is_active: boolean;
  notes?: string | null;
}

export interface AttendanceDeviceModalProps {
  open: boolean;
  onClose: () => void;
  personId?: number | null;
  personType: 'student' | 'instructor' | 'staff';
  memberName?: string;
  memberCode?: string | null;
  existingDevice?: RegisteredDeviceInfo | null;
  onSaved?: () => void;
}

export const AttendanceDeviceModal: React.FC<AttendanceDeviceModalProps> = ({
  open,
  onClose,
  personId,
  personType,
  memberName,
  memberCode,
  existingDevice,
  onSaved,
}) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        device_id: existingDevice?.device_id || '',
        device_name: existingDevice?.device_name || '',
        platform: existingDevice?.platform || 'android',
        is_active: existingDevice ? Boolean(existingDevice.is_active) : true,
        notes: existingDevice?.notes || '',
      });
    }
  }, [open, existingDevice, form]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const vals = await form.validateFields();
      return (
        await tenantClient.post('/tenant/attendance/devices', {
          id: existingDevice?.id ?? undefined,
          person_id: personId,
          person_type: personType,
          ...vals,
        })
      ).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      onSaved?.();
      onClose();
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not register device.'),
  });

  return (
    <Modal
      open={open}
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <MobileOutlined />
          <span>{existingDevice ? 'Edit Registered Device' : 'Register App QR Device'}</span>
        </span>
      }
      width={560}
      onCancel={onClose}
      onOk={() => saveMutation.mutate()}
      confirmLoading={saveMutation.isPending}
      okText={existingDevice ? 'Update Device' : 'Register Device'}
    >
      <div
        style={{
          marginTop: 10,
          marginBottom: 14,
          padding: '10px 12px',
          borderRadius: 8,
          background: '#F8FAFC',
          border: '1px solid #E2E8F0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div>
          <div style={{ fontWeight: 600, color: '#0F172A' }}>{memberName || 'Member'}</div>
          <div style={{ fontSize: 12, color: '#64748B' }}>{memberCode || '—'}</div>
        </div>
        <Tag color="blue">{personType.toUpperCase()}</Tag>
      </div>

      <Form form={form} layout="vertical">
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item name="device_id" label="Device ID" rules={[{ required: true, message: 'Enter device ID' }]}>
              <Input placeholder="e.g. ANDROID-9F42B81C" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="device_name" label="Device Model / Name">
              <Input placeholder="e.g. Samsung Galaxy A54" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col xs={12}>
            <Form.Item name="platform" label="Platform" rules={[{ required: true }]}>
              <Select
                options={[
                  { value: 'android', label: 'Android' },
                  { value: 'ios', label: 'iOS (iPhone / iPad)' },
                  { value: 'web', label: 'Web' },
                  { value: 'other', label: 'Other' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={12}>
            <Form.Item name="is_active" label="Device Status" valuePropName="checked">
              <Switch checkedChildren="Active" unCheckedChildren="Blocked" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item name="notes" label="Notes (Optional)">
          <Input placeholder="Optional note..." />
        </Form.Item>
      </Form>
    </Modal>
  );
};
