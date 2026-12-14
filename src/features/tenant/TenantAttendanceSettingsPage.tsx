import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  EnvironmentOutlined,
  PlusOutlined,
  PrinterOutlined,
  QrcodeOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Checkbox,
  Col,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  QRCode,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { useTenantAuth } from '../../shared/auth/TenantAuthContext';
import { AnimatedCard, AnimatedPage, TimePickerInput, formatTime12h, notify } from '../../widgets';

interface QrSetting {
  id: number;
  branch_id?: number | null;
  branch_code?: string | null;
  branch_name?: string | null;
  qr_enabled: boolean;
  latitude?: number | null;
  longitude?: number | null;
  radius_meters: number;
  qr_token?: string | null;
  qr_image_path?: string | null;
  qr_image_url?: string | null;
  qr_file_exists?: boolean;
  allow_part_time_unrestricted: boolean;
  allow_student_qr_attendance?: boolean;
}

interface TimeRule {
  id: number;
  academic_session_id?: number | null;
  session_name?: string | null;
  program_id?: number | null;
  program_code?: string | null;
  program_name?: string | null;
  batch_id?: number | null;
  batch_name?: string | null;
  shift: string;
  rule_name?: string | null;
  start_time: string;
  end_time: string;
  late_after_time: string;
  half_day_before_time?: string | null;
  is_active: boolean;
}

export const TenantAttendanceSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { institution: authInstitution } = useTenantAuth();
  const [qrForm] = Form.useForm();
  const [ruleForm] = Form.useForm();

  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [branchInitialized, setBranchInitialized] = useState(false);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<TimeRule | null>(null);
  const [weekendDays, setWeekendDays] = useState<number[]>([6]);

  const settingsQuery = useQuery({
    queryKey: ['tenant-attendance-settings'],
    queryFn: async () =>
      (
        await tenantClient.get<{
          data: {
            institution?: {
              code: string;
              name: string;
              tagline?: string;
              phone?: string;
              email?: string;
              website?: string;
              logo_url?: string;
              address?: string;
            };
            branches: Array<{ id: number; code: string; name: string; is_main?: boolean }>;
            qr_settings: QrSetting[];
            time_rules: TimeRule[];
            weekend_days?: number[];
          };
        }>('/tenant/attendance/settings')
      ).data.data,
  });

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () => (await tenantClient.get<{ data: Array<{ id: number; name: string }> }>('/tenant/academics/sessions')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () => (await tenantClient.get<{ data: Array<{ id: number; code: string; name: string; batches?: Array<{ id: number; name: string; program_id?: number }> }> }>('/tenant/programs')).data.data,
  });

  useEffect(() => {
    if (settingsQuery.data?.weekend_days) {
      setWeekendDays(settingsQuery.data.weekend_days);
    }
  }, [settingsQuery.data?.weekend_days]);

  const saveCalendarMutation = useMutation({
    mutationFn: async () =>
      (
        await tenantClient.post('/tenant/attendance/settings/calendar', {
          weekend_days: weekendDays,
        })
      ).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-settings'] });
      void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-matrix'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not save calendar settings.'),
  });

  const branches = settingsQuery.data?.branches || [];
  const qrSettings = settingsQuery.data?.qr_settings || [];
  const timeRules = settingsQuery.data?.time_rules || [];

  useEffect(() => {
    if (!branchInitialized && branches.length > 0) {
      const main = branches.find((b) => b.is_main) || branches[0];
      setSelectedBranchId(main.id);
      setBranchInitialized(true);
    }
  }, [branches, branchInitialized]);

  const currentQrSetting = qrSettings.find((q) => (q.branch_id ?? null) === selectedBranchId) || null;

  useEffect(() => {
    qrForm.setFieldsValue({
      qr_enabled: currentQrSetting ? Boolean(currentQrSetting.qr_enabled) : true,
      latitude: currentQrSetting?.latitude ?? undefined,
      longitude: currentQrSetting?.longitude ?? undefined,
      radius_meters: currentQrSetting?.radius_meters ?? 100,
      allow_part_time_unrestricted: currentQrSetting ? Boolean(currentQrSetting.allow_part_time_unrestricted) : true,
      allow_student_qr_attendance: currentQrSetting ? Boolean(currentQrSetting.allow_student_qr_attendance ?? true) : true,
    });
  }, [currentQrSetting, selectedBranchId, qrForm]);

  const saveQrMutation = useMutation({
    mutationFn: async ({ regenerate }: { regenerate?: boolean }) => {
      const vals = await qrForm.validateFields();
      return (
        await tenantClient.post('/tenant/attendance/settings/qr', {
          branch_id: selectedBranchId,
          qr_enabled: Boolean(vals.qr_enabled),
          latitude: vals.latitude ?? null,
          longitude: vals.longitude ?? null,
          radius_meters: Number(vals.radius_meters || 100),
          allow_part_time_unrestricted: Boolean(vals.allow_part_time_unrestricted),
          allow_student_qr_attendance: Boolean(vals.allow_student_qr_attendance),
          regenerate_token: Boolean(regenerate),
        })
      ).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-settings'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not save QR settings.'),
  });

  const saveRuleMutation = useMutation({
    mutationFn: async () => {
      const vals = await ruleForm.validateFields();
      return (
        await tenantClient.post('/tenant/attendance/settings/rules', {
          id: editingRule?.id ?? undefined,
          ...vals,
        })
      ).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setRuleModalOpen(false);
      setEditingRule(null);
      ruleForm.resetFields();
      void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-settings'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not save time rule.'),
  });

  const deleteRuleMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/attendance/settings/rules/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-settings'] });
    },
    onError: (err: any) => notify.error('Delete Failed', err?.response?.data?.message || 'Could not delete rule.'),
  });

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      notify.error('Not Supported', 'Browser geolocation is not available.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        qrForm.setFieldsValue({
          latitude: Number(pos.coords.latitude.toFixed(7)),
          longitude: Number(pos.coords.longitude.toFixed(7)),
        });
        notify.success('Location Captured', 'Current latitude & longitude filled.');
      },
      (err) => {
        notify.error('Location Error', err.message || 'Could not read GPS coordinates.');
      },
    );
  };

  const openNewRuleModal = () => {
    setEditingRule(null);
    ruleForm.setFieldsValue({
      academic_session_id: undefined,
      program_id: undefined,
      batch_id: undefined,
      shift: 'morning',
      rule_name: '',
      start_time: '06:30',
      late_after_time: '06:45',
      end_time: '12:30',
      half_day_before_time: '12:00',
      is_active: true,
    });
    setRuleModalOpen(true);
  };

  const openEditRuleModal = (rule: TimeRule) => {
    setEditingRule(rule);
    ruleForm.setFieldsValue({
      academic_session_id: rule.academic_session_id ?? undefined,
      program_id: rule.program_id ?? undefined,
      batch_id: rule.batch_id ?? undefined,
      shift: rule.shift,
      rule_name: rule.rule_name ?? '',
      start_time: rule.start_time,
      late_after_time: rule.late_after_time,
      end_time: rule.end_time,
      half_day_before_time: rule.half_day_before_time || rule.end_time,
      is_active: Boolean(rule.is_active),
    });
    setRuleModalOpen(true);
  };

  const institution = settingsQuery.data?.institution;
  const effectiveSchoolCode = institution?.code || authInstitution?.code || '';
  const selectedBranchObj = branches.find((b) => b.id === selectedBranchId) || null;
  const qrPayload = useMemo(
    () =>
      JSON.stringify({
        type: 'bblearn_attendance_qr',
        institution_code: effectiveSchoolCode,
        branch_id: selectedBranchId,
        branch_code: selectedBranchObj?.code || 'GLOBAL',
        qr_token: currentQrSetting?.qr_token || '',
      }),
    [effectiveSchoolCode, selectedBranchId, selectedBranchObj?.code, currentQrSetting?.qr_token],
  );

  const qrFileExists = Boolean(currentQrSetting?.qr_file_exists && currentQrSetting?.qr_image_url);

  const generateQrMutation = useMutation({
    mutationFn: async () => {
      const canvas = document.querySelector('#attendance-qr-canvas-holder canvas') as HTMLCanvasElement | null;
      if (!canvas) {
        throw new Error('QR canvas is not ready yet.');
      }
      const dataUrl = canvas.toDataURL('image/png');
      return (
        await tenantClient.post('/tenant/attendance/settings/qr/generate', {
          branch_id: selectedBranchId,
          qr_image_data_url: dataUrl,
        })
      ).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-settings'] });
    },
    onError: (err: any) => notify.error('Generate Failed', err?.response?.data?.message || err?.message || 'Could not save QR on server.'),
  });

  const [printingQr, setPrintingQr] = useState(false);

  const handlePrintQrA4 = async () => {
    if (!qrFileExists) {
      notify.error('QR Not Saved on Server', 'Please click "Generate & Save QR" first.');
      return;
    }

    try {
      setPrintingQr(true);
      const res = await tenantClient.get<{ url: string }>('/tenant/attendance/qr-pdf-url', {
        params: selectedBranchId !== null ? { branch_id: selectedBranchId } : {},
      });
      if (res.data?.url) {
        window.open(res.data.url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      notify.error('PDF Error', err?.response?.data?.message || 'Could not open mPDF QR poster.');
    } finally {
      setPrintingQr(false);
    }
  };

  const selectedProgramInModal = Form.useWatch('program_id', ruleForm);
  const allBatches = (programsQuery.data || []).flatMap((p) =>
    (p.batches || []).map((b) => ({ ...b, program_id: b.program_id ?? p.id })),
  );
  const filteredBatches = allBatches.filter(
    (b) => !selectedProgramInModal || b.program_id === selectedProgramInModal,
  );

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={3} style={{ margin: 0 }}>
              Attendance Settings
            </Typography.Title>
            <Typography.Text type="secondary">
              Configure location-restricted QR geofencing for mobile app attendance and Session / Course / Batch / Shift timing rules.
            </Typography.Text>
          </div>
        </div>

        <AnimatedCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: '#EFF6FF',
                  color: '#1D4ED8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18,
                }}
              >
                <EnvironmentOutlined />
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15, color: '#0F172A' }}>
                  Location-Restricted QR Attendance (Geofence)
                </div>
                <div style={{ fontSize: 12, color: '#64748B' }}>
                  Set campus coordinates and allowed radius (meters) so mobile QR scans work only within range.
                </div>
              </div>
            </div>
            <Space wrap>
              <Select
                style={{ width: 340 }}
                value={selectedBranchId ?? 0}
                onChange={(v) => setSelectedBranchId(v === 0 ? null : v)}
                options={[
                  { value: 0, label: 'Global Default (All Branches)' },
                  ...branches.map((b) => ({
                    value: b.id,
                    label: `${b.code} — ${b.name}${b.is_main ? ' (Main)' : ''}`,
                  })),
                ]}
              />
              <Button icon={<EnvironmentOutlined />} onClick={handleUseCurrentLocation}>
                Use Current GPS
              </Button>
            </Space>
          </div>

          <Divider style={{ margin: '12px 0 18px' }} />

          <Form form={qrForm} layout="vertical">
            <Row gutter={20} align="middle">
              <Col xs={24} lg={17}>
                <Row gutter={16}>
                  <Col xs={24} sm={12} md={6}>
                    <Form.Item name="latitude" label="Latitude">
                      <InputNumber style={{ width: '100%' }} step={0.000001} placeholder="e.g. 28.708520" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12} md={6}>
                    <Form.Item name="longitude" label="Longitude">
                      <InputNumber style={{ width: '100%' }} step={0.000001} placeholder="e.g. 80.589750" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12} md={6}>
                    <Form.Item
                      name="radius_meters"
                      label="Allowed Range (Meters)"
                      rules={[{ required: true, message: 'Enter range in meters' }]}
                    >
                      <InputNumber style={{ width: '100%' }} min={10} max={5000} addonAfter="m" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12} md={6}>
                    <Form.Item label="QR Geofence Token">
                      <Input
                        readOnly
                        prefix={<QrcodeOutlined />}
                        value={currentQrSetting?.qr_token || 'Save settings to generate token'}
                      />
                    </Form.Item>
                  </Col>
                </Row>

                <Divider style={{ margin: '4px 0 16px' }} />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                  <Space size={24} wrap>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Form.Item name="qr_enabled" valuePropName="checked" style={{ marginBottom: 0 }}>
                        <Switch />
                      </Form.Item>
                      <span style={{ fontSize: 13, fontWeight: 500, color: '#1E293B' }}>QR Geofence Enabled</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Form.Item name="allow_part_time_unrestricted" valuePropName="checked" style={{ marginBottom: 0 }}>
                        <Switch />
                      </Form.Item>
                      <span style={{ fontSize: 13, fontWeight: 500, color: '#1E293B' }}>Part-Time Instructors Unrestricted</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Form.Item name="allow_student_qr_attendance" valuePropName="checked" style={{ marginBottom: 0 }}>
                        <Switch />
                      </Form.Item>
                      <span style={{ fontSize: 13, fontWeight: 500, color: '#1E293B' }}>Allow Students QR Attendance</span>
                    </div>
                  </Space>

                  <Space wrap>
                    {!qrFileExists && (
                      <Button
                        type="primary"
                        ghost
                        icon={<QrcodeOutlined />}
                        loading={generateQrMutation.isPending}
                        onClick={() => generateQrMutation.mutate()}
                      >
                        Generate &amp; Save QR
                      </Button>
                    )}
                    <Button
                      icon={<PrinterOutlined />}
                      loading={printingQr}
                      disabled={!qrFileExists}
                      onClick={handlePrintQrA4}
                    >
                      Print QR (A4)
                    </Button>
                    <Button
                      type="primary"
                      icon={<SaveOutlined />}
                      loading={saveQrMutation.isPending}
                      onClick={() => saveQrMutation.mutate({ regenerate: false })}
                    >
                      Save QR Settings
                    </Button>
                  </Space>
                </div>
              </Col>

              <Col xs={24} lg={7}>
                <div
                  style={{
                    border: '1px dashed #93C5FD',
                    borderRadius: 12,
                    padding: 14,
                    background: '#F8FAFC',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ background: '#FFFFFF', padding: 8, borderRadius: 10, border: '1px solid #E2E8F0' }}>
                    {qrFileExists ? (
                      <img
                        src={currentQrSetting!.qr_image_url!}
                        alt="Attendance QR Code"
                        style={{ width: 136, height: 136, objectFit: 'contain', display: 'block' }}
                      />
                    ) : (
                      <QRCode
                        type="canvas"
                        value={qrPayload}
                        size={136}
                        bordered={false}
                        status={currentQrSetting?.qr_token ? 'active' : 'loading'}
                      />
                    )}
                  </div>
                  {/* Hidden high-res canvas used once to upload crisp PNG to server when file is missing */}
                  <div id="attendance-qr-canvas-holder" style={{ display: 'none' }}>
                    <QRCode type="canvas" value={qrPayload} size={420} bordered={false} />
                  </div>
                  <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#1E3A8A' }}>
                    School Code: {effectiveSchoolCode || '—'}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748B', marginBottom: 6 }}>
                    {selectedBranchObj ? `${selectedBranchObj.code} • ${selectedBranchObj.name}` : 'Global Default'}
                  </div>
                  <Tag color={qrFileExists ? 'green' : 'orange'}>
                    {qrFileExists ? 'Saved on Server' : 'Not Saved on Server'}
                  </Tag>
                </div>
              </Col>
            </Row>
          </Form>
        </AnimatedCard>

        <AnimatedCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: '#FEF3C7',
                  color: '#B45309',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18,
                }}
              >
                <CalendarOutlined />
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15, color: '#0F172A' }}>
                  Calendar Settings (Weekly Holidays / Weekends)
                </div>
                <div style={{ fontSize: 12, color: '#64748B' }}>
                  Configure which day(s) of the week are holidays (e.g. Saturday only, or Saturday &amp; Sunday). Attendance sheets mark these days as Holiday (H).
                </div>
              </div>
            </div>
            <Space wrap>
              <Button size="small" onClick={() => setWeekendDays([6])}>
                Saturday Only
              </Button>
              <Button size="small" onClick={() => setWeekendDays([0, 6])}>
                Saturday &amp; Sunday
              </Button>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={saveCalendarMutation.isPending}
                onClick={() => saveCalendarMutation.mutate()}
              >
                Save Calendar Settings
              </Button>
            </Space>
          </div>

          <Divider style={{ margin: '10px 0 14px' }} />

          <Checkbox.Group
            value={weekendDays}
            onChange={(vals) => setWeekendDays(vals.map(Number))}
            options={[
              { label: 'Sunday', value: 0 },
              { label: 'Monday', value: 1 },
              { label: 'Tuesday', value: 2 },
              { label: 'Wednesday', value: 3 },
              { label: 'Thursday', value: 4 },
              { label: 'Friday', value: 5 },
              { label: 'Saturday', value: 6 },
            ]}
          />
        </AnimatedCard>

        <AnimatedCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: '#EEF2FF',
                  color: '#4338CA',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18,
                }}
              >
                <ClockCircleOutlined />
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15, color: '#0F172A' }}>
                  Session / Course / Batch / Shift Time Rules
                </div>
                <div style={{ fontSize: 12, color: '#64748B' }}>
                  Regular instructors are evaluated against the rule matching their assigned Course, Batch &amp; Shift.
                </div>
              </div>
            </div>
            <Button type="primary" icon={<PlusOutlined />} onClick={openNewRuleModal}>
              Add Time Rule
            </Button>
          </div>

          <Table
            rowKey="id"
            loading={settingsQuery.isLoading}
            dataSource={timeRules}
            pagination={{ pageSize: 12 }}
            scroll={{ x: 960 }}
            size="middle"
            columns={[
              {
                title: 'Rule / Scope',
                key: 'scope',
                render: (_: unknown, r: TimeRule) => {
                  const isGlobalDefault = !r.academic_session_id && !r.program_id && !r.batch_id && r.shift === 'any';
                  return (
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 600, color: '#0F172A' }}>{r.rule_name || 'Standard Shift Rule'}</span>
                        {isGlobalDefault && <Tag color="purple">Default (All)</Tag>}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                        {r.session_name ? `${r.session_name} • ` : 'All Sessions • '}
                        {r.program_name ? `${r.program_code} (${r.program_name})` : 'All Programs'}
                        {r.batch_name ? ` • ${r.batch_name}` : ''}
                      </div>
                    </div>
                  );
                },
              },
              {
                title: 'Shift',
                dataIndex: 'shift',
                key: 'shift',
                width: 110,
                render: (s: string) => <Tag color="blue">{(s || 'any').toUpperCase()}</Tag>,
              },
              {
                title: 'Start Time',
                dataIndex: 'start_time',
                key: 'start_time',
                width: 115,
                render: (v: string) => formatTime12h(v),
              },
              {
                title: 'Late After',
                dataIndex: 'late_after_time',
                key: 'late_after_time',
                width: 115,
                render: (v: string) => formatTime12h(v),
              },
              {
                title: 'End Time',
                dataIndex: 'end_time',
                key: 'end_time',
                width: 115,
                render: (v: string) => formatTime12h(v),
              },
              {
                title: 'Half-Day Cutoff',
                dataIndex: 'half_day_before_time',
                key: 'half_day_before_time',
                width: 135,
                render: (v: string, r: TimeRule) => formatTime12h(v || r.end_time),
              },
              {
                title: 'Status',
                dataIndex: 'is_active',
                key: 'is_active',
                width: 100,
                render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? 'Active' : 'Inactive'}</Tag>,
              },
              {
                title: 'Actions',
                key: 'actions',
                width: 140,
                render: (_: unknown, r: TimeRule) => (
                  <Space>
                    <Button size="small" onClick={() => openEditRuleModal(r)}>
                      Edit
                    </Button>
                    <Popconfirm
                      title="Delete this timing rule?"
                      onConfirm={() => deleteRuleMutation.mutate(r.id)}
                    >
                      <Button size="small" danger icon={<DeleteOutlined />} />
                    </Popconfirm>
                  </Space>
                ),
              },
            ]}
          />
        </AnimatedCard>
      </div>

      <Modal
        open={ruleModalOpen}
        title={editingRule ? 'Edit Attendance Time Rule' : 'Add Attendance Time Rule'}
        onCancel={() => {
          setRuleModalOpen(false);
          setEditingRule(null);
        }}
        onOk={() => saveRuleMutation.mutate()}
        confirmLoading={saveRuleMutation.isPending}
        width={880}
      >
        <Form form={ruleForm} layout="vertical" style={{ marginTop: 12 }}>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="rule_name" label="Rule Name">
                <Input placeholder="e.g. Morning Shift - Diploma CSE" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="shift" label="Shift" rules={[{ required: true }]}>
                <Select
                  options={[
                    { label: 'Morning', value: 'morning' },
                    { label: 'Day', value: 'day' },
                    { label: 'Evening', value: 'evening' },
                    { label: 'Any Shift', value: 'any' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={8}>
              <Form.Item name="academic_session_id" label="Academic Session (Optional)">
                <Select
                  allowClear
                  placeholder="All Sessions"
                  options={(sessionsQuery.data || []).map((s) => ({
                    value: s.id,
                    label: s.name,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="program_id" label="Program / Course (Optional)">
                <Select
                  allowClear
                  placeholder="All Programs"
                  options={(programsQuery.data || []).map((p) => ({
                    value: p.id,
                    label: `${p.code} — ${p.name}`,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="batch_id" label="Batch (Optional)">
                <Select
                  allowClear
                  placeholder="All Batches"
                  options={filteredBatches.map((b) => ({
                    value: b.id,
                    label: b.name,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={12} sm={6}>
              <Form.Item name="start_time" label="Start Time" rules={[{ required: true }]}>
                <TimePickerInput allowClear={false} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6}>
              <Form.Item name="late_after_time" label="Late After" rules={[{ required: true }]}>
                <TimePickerInput allowClear={false} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6}>
              <Form.Item name="end_time" label="End Time" rules={[{ required: true }]}>
                <TimePickerInput allowClear={false} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6}>
              <Form.Item name="half_day_before_time" label="Half-Day Before">
                <TimePickerInput />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="is_active" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </AnimatedPage>
  );
};
