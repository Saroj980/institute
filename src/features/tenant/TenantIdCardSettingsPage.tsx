import React, { useEffect } from 'react';
import { IdcardOutlined, SaveOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Checkbox, Col, Divider, Form, Input, Row, Switch, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, notify } from '../../widgets';

const STUDENT_FIELD_OPTIONS = [
  { label: 'Program / Course', value: 'program' },
  { label: 'Batch & Shift Group', value: 'batch_group' },
  { label: 'Roll Number', value: 'roll_number' },
  { label: 'IEMIS Number', value: 'iemis_id' },
  { label: 'DOB (BS) & Blood Group', value: 'dob_blood' },
  { label: 'Contact Phone', value: 'contact' },
  { label: 'Address', value: 'address' },
  { label: 'Valid Upto Date', value: 'valid_until' },
];

const STAFF_FIELD_OPTIONS = [
  { label: 'Designation', value: 'designation' },
  { label: 'Department', value: 'department' },
  { label: 'Employment Type', value: 'employment_type' },
  { label: 'Joining Date (BS)', value: 'joining_date' },
  { label: 'DOB (BS) & Blood Group', value: 'dob_blood' },
  { label: 'Contact Phone', value: 'contact' },
  { label: 'Address', value: 'address' },
  { label: 'Valid Upto Date', value: 'valid_until' },
];

export const TenantIdCardSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form] = Form.useForm();

  const settingsQuery = useQuery({
    queryKey: ['tenant-id-card-settings'],
    queryFn: async () => (await tenantClient.get<{ data: any }>('/tenant/id-cards/settings')).data.data,
  });

  useEffect(() => {
    if (settingsQuery.data) {
      form.setFieldsValue(settingsQuery.data);
    }
  }, [settingsQuery.data, form]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const vals = await form.validateFields();
      return (await tenantClient.post('/tenant/id-cards/settings', vals)).data;
    },
    onSuccess: (res) => {
      notify.success('Saved', res?.message || 'ID Card settings updated.');
      void queryClient.invalidateQueries({ queryKey: ['tenant-id-card-settings'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not save settings.'),
  });

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={4} style={{ margin: 0, color: '#0F172A' }}>
              ID Card Settings
            </Typography.Title>
            <Typography.Text type="secondary">
              Configure ID card header details, colors, and which fields appear for Students, Instructors, and Staff.
            </Typography.Text>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button icon={<IdcardOutlined />} onClick={() => navigate('/app/id-cards')}>
              ID Card Generator
            </Button>
            <Button type="primary" icon={<SaveOutlined />} loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
              Save Settings
            </Button>
          </div>
        </div>

        <Form form={form} layout="vertical">
          <Row gutter={[16, 16]}>
            <Col xs={24}>
              <AnimatedCard title="Header, Colors & General Layout" loading={settingsQuery.isLoading}>
                <Row gutter={[16, 8]}>
                  <Col xs={12} sm={6} md={4}>
                    <Form.Item name="show_logo" label="Show Logo" valuePropName="checked">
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
                    <Form.Item name="show_estd_date" label="Show Estd. Date" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={6} md={4}>
                    <Form.Item name="show_qr" label="Show QR Code" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                  </Col>
                </Row>
                <Divider style={{ margin: '8px 0 16px' }} />
                <Row gutter={16}>
                  <Col xs={12} sm={6}>
                    <Form.Item name="header_color" label="Header Color">
                      <Input type="color" style={{ width: '100%', height: 36, padding: 2 }} />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Form.Item name="accent_color" label="Role Strip Color">
                      <Input type="color" style={{ width: '100%', height: 36, padding: 2 }} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={6}>
                    <Form.Item name="sign_label" label="Signature Label">
                      <Input placeholder="Authorized Sign" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={6}>
                    <Form.Item name="default_valid_until" label="Default Valid Upto">
                      <Input placeholder="e.g. 2084-12-30 BS" />
                    </Form.Item>
                  </Col>
                </Row>
              </AnimatedCard>
            </Col>

            <Col xs={24} md={8}>
              <AnimatedCard title="Student ID Card Fields" loading={settingsQuery.isLoading}>
                <Form.Item name="student_fields" style={{ marginBottom: 0 }}>
                  <Checkbox.Group style={{ display: 'flex', flexDirection: 'column', gap: 10 }} options={STUDENT_FIELD_OPTIONS} />
                </Form.Item>
              </AnimatedCard>
            </Col>

            <Col xs={24} md={8}>
              <AnimatedCard title="Instructor ID Card Fields" loading={settingsQuery.isLoading}>
                <Form.Item name="teacher_fields" style={{ marginBottom: 0 }}>
                  <Checkbox.Group style={{ display: 'flex', flexDirection: 'column', gap: 10 }} options={STAFF_FIELD_OPTIONS} />
                </Form.Item>
              </AnimatedCard>
            </Col>

            <Col xs={24} md={8}>
              <AnimatedCard title="Non-Teaching Staff Fields" loading={settingsQuery.isLoading}>
                <Form.Item name="staff_fields" style={{ marginBottom: 0 }}>
                  <Checkbox.Group style={{ display: 'flex', flexDirection: 'column', gap: 10 }} options={STAFF_FIELD_OPTIONS} />
                </Form.Item>
              </AnimatedCard>
            </Col>
          </Row>
        </Form>
      </div>
    </AnimatedPage>
  );
};
