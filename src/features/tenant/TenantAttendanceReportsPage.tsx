import React, { useMemo, useState } from 'react';
import {
  BarChartOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  MobileOutlined,
  PlusOutlined,
  PrinterOutlined,
  SearchOutlined,
  TableOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Avatar,
  Button,
  Col,
  DatePicker,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Progress,
  Row,
  Segmented,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, DualDatePicker, type DualDateValue, formatBsCompact, formatTime12h, notify } from '../../widgets';

interface ReportSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  half_day: number;
  excused: number;
  total_worked_minutes?: number;
  total_overtime_minutes?: number;
  total_worked_label?: string;
  total_overtime_label?: string;
}

interface MemberSummaryRow {
  member_id: number;
  member_code: string;
  full_name_en: string;
  subtitle: string;
  total_days: number;
  present: number;
  late: number;
  half_day: number;
  absent: number;
  excused: number;
  attendance_pct: number;
  total_worked_minutes: number;
  total_overtime_minutes: number;
  total_worked_label: string;
  total_overtime_label: string;
}

interface AttendanceDeviceRow {
  id: number;
  person_id: number;
  person_type: 'student' | 'instructor' | 'staff';
  device_id: string;
  device_name?: string | null;
  platform: 'android' | 'ios' | 'web' | 'other';
  is_active: boolean;
  registered_at?: string | null;
  last_used_at?: string | null;
  notes?: string | null;
  full_name_en: string;
  primary_phone?: string | null;
  member_code?: string | null;
}

const STATUS_COLORS: Record<string, string> = {
  present: 'green',
  absent: 'red',
  late: 'orange',
  half_day: 'gold',
  excused: 'blue',
  on_leave: 'purple',
};

const PERSON_TYPE_COLORS: Record<string, string> = {
  student: 'blue',
  instructor: 'geekblue',
  staff: 'purple',
};

const MATRIX_CELL_STYLES: Record<string, { bg: string; fg: string; label: string }> = {
  P: { bg: '#DCFCE7', fg: '#15803D', label: 'Present' },
  A: { bg: '#FEE2E2', fg: '#B91C1C', label: 'Absent' },
  L: { bg: '#FFEDD5', fg: '#C2410C', label: 'Late' },
  HD: { bg: '#FEF9C3', fg: '#A16207', label: 'Half Day' },
  LV: { bg: '#DBEAFE', fg: '#1D4ED8', label: 'Leave / Excused' },
  H: { bg: '#E2E8F0', fg: '#475569', label: 'Holiday' },
};

export const TenantAttendanceReportsPage: React.FC = () => {
  const queryClient = useQueryClient();

  // Primary Audience & Workspace View
  const [audience, setAudience] = useState<'students' | 'teachers' | 'staff'>('students');
  const [workspaceView, setWorkspaceView] = useState<'summary' | 'matrix' | 'daily' | 'devices'>('summary');

  // Filters
  const [periodMode, setPeriodMode] = useState<'weekly' | 'monthly' | 'yearly' | 'custom'>('monthly');
  const [fromDual, setFromDual] = useState<DualDateValue>(() => {
    const ad = dayjs().startOf('month').format('YYYY-MM-DD');
    return { ad, bs: formatBsCompact(ad) };
  });
  const [toDual, setToDual] = useState<DualDateValue>(() => {
    const ad = dayjs().format('YYYY-MM-DD');
    return { ad, bs: formatBsCompact(ad) };
  });
  const [selectedMonth, setSelectedMonth] = useState<Dayjs>(() => dayjs());
  const [calendarMode, setCalendarMode] = useState<'bs' | 'ad'>('bs');
  const [bsYear, setBsYear] = useState<number>(() => {
    const parts = formatBsCompact(dayjs().format('YYYY-MM-DD')).split('-');
    return Number(parts[0]) || 2083;
  });
  const [bsMonth, setBsMonth] = useState<number>(() => {
    const parts = formatBsCompact(dayjs().format('YYYY-MM-DD')).split('-');
    return Number(parts[1]) || 8;
  });
  const [academicSessionId, setAcademicSessionId] = useState<number | undefined>();
  const [branchId, setBranchId] = useState<number | undefined>();
  const [programId, setProgramId] = useState<number | undefined>();
  const [batchId, setBatchId] = useState<number | undefined>();
  const [shift, setShift] = useState<string | undefined>();
  const [sectionId, setSectionId] = useState<number | undefined>();
  const [search, setSearch] = useState('');

  // Actions & Modals
  const [printingMatrix, setPrintingMatrix] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [progressMember, setProgressMember] = useState<any | null>(null);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<AttendanceDeviceRow | null>(null);
  const [deviceForm] = Form.useForm();
  const watchedMemberType = Form.useWatch('person_type', deviceForm) || 'student';

  const handlePeriodChange = (mode: 'weekly' | 'monthly' | 'yearly' | 'custom') => {
    setPeriodMode(mode);
    const today = dayjs();
    let start = today.startOf('month');
    let end = today;
    if (mode === 'weekly') {
      start = today.startOf('week');
      end = today.endOf('week');
    } else if (mode === 'monthly') {
      start = today.startOf('month');
      end = today;
    } else if (mode === 'yearly') {
      start = today.startOf('year');
      end = today;
    } else {
      return;
    }
    const startAd = start.format('YYYY-MM-DD');
    const endAd = end.format('YYYY-MM-DD');
    setFromDual({ ad: startAd, bs: formatBsCompact(startAd) });
    setToDual({ ad: endAd, bs: formatBsCompact(endAd) });
  };

  const settingsQuery = useQuery({
    queryKey: ['tenant-attendance-settings'],
    queryFn: async () =>
      (await tenantClient.get<{ data: { branches: Array<{ id: number; code: string; name: string }> } }>('/tenant/attendance/settings')).data.data,
  });

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () =>
      (await tenantClient.get<{ data: Array<{ id: number; code: string; name: string; is_current?: boolean }> }>('/tenant/academics/sessions')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () =>
      (
        await tenantClient.get<{
          data: Array<{
            id: number;
            code: string;
            name: string;
            batches?: Array<{ id: number; name: string; batch_code?: string; program_id?: number; academic_session_id?: number; shift?: string }>;
          }>;
        }>('/tenant/programs')
      ).data.data,
  });

  const sectionsQuery = useQuery({
    queryKey: ['tenant-class-sections'],
    queryFn: async () =>
      (await tenantClient.get<{ data: Array<{ id: number; name: string; program_id?: number; batch_id?: number; academic_session_id?: number; shift?: string }> }>('/tenant/academics/sections')).data.data,
  });

  const fromAd = fromDual.ad || dayjs().startOf('month').format('YYYY-MM-DD');
  const toAd = toDual.ad || dayjs().format('YYYY-MM-DD');

  const reportsQuery = useQuery({
    queryKey: [
      'tenant-attendance-reports',
      audience,
      fromAd,
      toAd,
      academicSessionId,
      branchId,
      programId,
      batchId,
      shift,
      sectionId,
    ],
    enabled: workspaceView === 'summary' || workspaceView === 'daily',
    queryFn: async () =>
      (
        await tenantClient.get<{ data: { summary: ReportSummary; member_summary: MemberSummaryRow[]; records: any[] } }>('/tenant/attendance/reports', {
          params: {
            type: audience,
            from_date: fromAd,
            to_date: toAd,
            ...(academicSessionId ? { academic_session_id: academicSessionId } : {}),
            ...(branchId ? { branch_id: branchId } : {}),
            ...(programId ? { program_id: programId } : {}),
            ...(batchId ? { batch_id: batchId } : {}),
            ...(shift ? { shift } : {}),
            ...(audience === 'students' && sectionId ? { section_id: sectionId } : {}),
          },
        })
      ).data.data,
  });

  const matrixQuery = useQuery({
    queryKey: [
      'tenant-attendance-matrix',
      audience,
      calendarMode,
      calendarMode === 'bs' ? `${bsYear}-${bsMonth}` : selectedMonth.format('YYYY-MM'),
      academicSessionId,
      branchId,
      programId,
      batchId,
      shift,
      sectionId,
    ],
    enabled: workspaceView === 'matrix',
    queryFn: async () =>
      (
        await tenantClient.get<{
          data: {
            type: string;
            calendar: string;
            month: string;
            month_label: string;
            from_date?: string;
            to_date?: string;
            end_day: number;
            weekend_days: number[];
            working_days_count: number;
            days: Array<{ day: number; day_label?: string; alt_day?: string; date: string; bs_date?: string; weekday: string; day_of_week: number; is_holiday: boolean }>;
            rows: any[];
          };
        }>('/tenant/attendance/reports/matrix', {
          params: {
            type: audience,
            calendar: calendarMode,
            ...(calendarMode === 'bs'
              ? { bs_year: bsYear, bs_month: bsMonth }
              : { month: selectedMonth.format('YYYY-MM') }),
            ...(academicSessionId ? { academic_session_id: academicSessionId } : {}),
            ...(branchId ? { branch_id: branchId } : {}),
            ...(programId ? { program_id: programId } : {}),
            ...(batchId ? { batch_id: batchId } : {}),
            ...(shift ? { shift } : {}),
            ...(audience === 'students' && sectionId ? { section_id: sectionId } : {}),
          },
        })
      ).data.data,
  });

  const deviceTypeParam = audience === 'teachers' ? 'instructor' : audience === 'staff' ? 'staff' : 'student';

  const devicesQuery = useQuery({
    queryKey: ['tenant-attendance-devices', deviceTypeParam, search],
    enabled: workspaceView === 'devices',
    queryFn: async () =>
      (
        await tenantClient.get<{ data: AttendanceDeviceRow[] }>('/tenant/attendance/devices', {
          params: {
            person_type: deviceTypeParam,
            ...(search.trim() ? { search: search.trim() } : {}),
          },
        })
      ).data.data,
  });

  const memberOptionsQuery = useQuery({
    queryKey: ['tenant-persons-for-device', watchedMemberType],
    enabled: deviceModalOpen,
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/persons', { params: { category: watchedMemberType } })).data.data,
  });

  const saveDeviceMutation = useMutation({
    mutationFn: async () => {
      const vals = await deviceForm.validateFields();
      return (
        await tenantClient.post('/tenant/attendance/devices', {
          id: editingDevice?.id ?? undefined,
          ...vals,
        })
      ).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setDeviceModalOpen(false);
      setEditingDevice(null);
      deviceForm.resetFields();
      void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-devices'] });
      void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-member-history'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not save device.'),
  });

  const deleteDeviceMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/attendance/devices/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-devices'] });
      void queryClient.invalidateQueries({ queryKey: ['tenant-attendance-member-history'] });
    },
    onError: (err: any) => notify.error('Delete Failed', err?.response?.data?.message || 'Could not remove device.'),
  });

  const openNewDeviceModal = () => {
    setEditingDevice(null);
    deviceForm.setFieldsValue({
      person_type: deviceTypeParam,
      person_id: undefined,
      device_id: '',
      device_name: '',
      platform: 'android',
      is_active: true,
      notes: '',
    });
    setDeviceModalOpen(true);
  };

  const openEditDeviceModal = (row: AttendanceDeviceRow) => {
    setEditingDevice(row);
    deviceForm.setFieldsValue({
      person_type: row.person_type,
      person_id: row.person_id,
      device_id: row.device_id,
      device_name: row.device_name || '',
      platform: row.platform,
      is_active: Boolean(row.is_active),
      notes: row.notes || '',
    });
    setDeviceModalOpen(true);
  };

  const summary = reportsQuery.data?.summary || {
    total: 0,
    present: 0,
    absent: 0,
    late: 0,
    half_day: 0,
    excused: 0,
    total_worked_label: '0m',
    total_overtime_label: '0m',
  };

  const q = search.trim().toLowerCase();

  const filteredMemberSummary = useMemo(() => {
    const list = reportsQuery.data?.member_summary || [];
    if (!q) return list;
    return list.filter(
      (m) => m.full_name_en.toLowerCase().includes(q) || (m.member_code || '').toLowerCase().includes(q),
    );
  }, [reportsQuery.data?.member_summary, q]);

  const filteredDailyRecords = useMemo(() => {
    const list = reportsQuery.data?.records || [];
    if (!q) return list;
    return list.filter(
      (r: any) =>
        String(r.full_name_en || '').toLowerCase().includes(q) ||
        String(r.student_number || r.employee_code || '').toLowerCase().includes(q),
    );
  }, [reportsQuery.data?.records, q]);

  const filteredMatrixRows = useMemo(() => {
    const list = matrixQuery.data?.rows || [];
    if (!q) return list;
    return list.filter(
      (r: any) =>
        String(r.full_name_en || '').toLowerCase().includes(q) ||
        String(r.member_code || '').toLowerCase().includes(q),
    );
  }, [matrixQuery.data?.rows, q]);

  const allBatches = useMemo(
    () =>
      (programsQuery.data || []).flatMap((p) =>
        (p.batches || []).map((b) => ({
          ...b,
          program_id: b.program_id ?? p.id,
        })),
      ),
    [programsQuery.data],
  );

  const filteredBatches = useMemo(() => {
    return allBatches.filter((b) => {
      if (academicSessionId && b.academic_session_id && b.academic_session_id !== academicSessionId) return false;
      if (programId && b.program_id && b.program_id !== programId) return false;
      if (shift && b.shift && b.shift.toLowerCase() !== shift.toLowerCase()) return false;
      return true;
    });
  }, [allBatches, academicSessionId, programId, shift]);

  const filteredSections = useMemo(() => {
    const all = sectionsQuery.data || [];
    return all.filter((s) => {
      if (academicSessionId && s.academic_session_id && s.academic_session_id !== academicSessionId) return false;
      if (programId && s.program_id && s.program_id !== programId) return false;
      if (batchId && s.batch_id && s.batch_id !== batchId) return false;
      if (shift && s.shift && s.shift.toLowerCase() !== shift.toLowerCase()) return false;
      return true;
    });
  }, [sectionsQuery.data, academicSessionId, programId, batchId, shift]);

  const memberHistoryQuery = useQuery({
    queryKey: [
      'tenant-attendance-member-history',
      audience,
      progressMember?.member_id,
      workspaceView === 'matrix' ? matrixQuery.data?.from_date : fromAd,
      workspaceView === 'matrix' ? matrixQuery.data?.to_date : toAd,
    ],
    enabled: Boolean(progressMember?.member_id),
    queryFn: async () =>
      (
        await tenantClient.get<{
          data: {
            type: string;
            person_type: 'student' | 'instructor' | 'staff';
            from_date: string | null;
            to_date: string | null;
            member: {
              member_id: number;
              person_id: number | null;
              member_code: string;
              full_name_en: string;
              phone: string | null;
              email: string | null;
              subtitle: string;
            };
            device: {
              id: number;
              device_id: string;
              device_name: string | null;
              platform: string;
              is_active: boolean;
              registered_at: string | null;
              notes: string | null;
            } | null;
            summary: {
              total_days: number;
              present: number;
              late: number;
              half_day: number;
              absent: number;
              excused: number;
              attendance_pct: number;
              total_worked_label: string;
              total_overtime_label: string;
            };
            history: Array<{
              id: number;
              attendance_date_ad: string;
              attendance_date_bs: string;
              weekday: string;
              status: string;
              check_in_label: string;
              check_out_label: string;
              worked_hours_label: string;
              overtime_minutes: number;
              overtime_label: string;
              latitude: number | null;
              longitude: number | null;
              location_label: string;
              source: string;
              device_id: string | null;
              remarks: string | null;
            }>;
          };
        }>('/tenant/attendance/reports/member-history', {
          params: {
            type: audience,
            member_id: progressMember.member_id,
            ...(workspaceView === 'matrix' && matrixQuery.data?.from_date && matrixQuery.data?.to_date
              ? { from_date: matrixQuery.data.from_date, to_date: matrixQuery.data.to_date }
              : { from_date: fromAd, to_date: toAd }),
          },
        })
      ).data.data,
  });

  const [printingMemberPdf, setPrintingMemberPdf] = useState(false);
  const [exportingMemberExcel, setExportingMemberExcel] = useState(false);

  const handleMemberHistoryPdf = async () => {
    if (!progressMember?.member_id) return;
    try {
      setPrintingMemberPdf(true);
      const res = await tenantClient.get<{ url: string }>('/tenant/attendance/reports/member-history/pdf-url', {
        params: {
          type: audience,
          member_id: progressMember.member_id,
          ...(workspaceView === 'matrix' && matrixQuery.data?.from_date && matrixQuery.data?.to_date
            ? { from_date: matrixQuery.data.from_date, to_date: matrixQuery.data.to_date }
            : { from_date: fromAd, to_date: toAd }),
        },
      });
      if (res.data?.url) {
        window.open(res.data.url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      notify.error('PDF Error', err?.response?.data?.message || 'Could not generate member attendance PDF.');
    } finally {
      setPrintingMemberPdf(false);
    }
  };

  const handleMemberHistoryExcel = async () => {
    if (!progressMember?.member_id) return;
    try {
      setExportingMemberExcel(true);
      const res = await tenantClient.get<{ url: string }>('/tenant/attendance/reports/member-history/excel-url', {
        params: {
          type: audience,
          member_id: progressMember.member_id,
          ...(workspaceView === 'matrix' && matrixQuery.data?.from_date && matrixQuery.data?.to_date
            ? { from_date: matrixQuery.data.from_date, to_date: matrixQuery.data.to_date }
            : { from_date: fromAd, to_date: toAd }),
        },
      });
      if (res.data?.url) {
        const link = document.createElement('a');
        link.href = res.data.url;
        link.setAttribute('download', '');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err: any) {
      notify.error('Excel Error', err?.response?.data?.message || 'Could not generate member attendance Excel.');
    } finally {
      setExportingMemberExcel(false);
    }
  };

  const openMemberDeviceUpdate = () => {
    const detail = memberHistoryQuery.data;
    if (!detail?.member?.person_id) return;
    if (detail.device) {
      setEditingDevice({
        id: detail.device.id,
        person_id: detail.member.person_id,
        person_type: detail.person_type,
        device_id: detail.device.device_id,
        device_name: detail.device.device_name,
        platform: (detail.device.platform || 'android') as 'android' | 'ios' | 'web' | 'other',
        is_active: detail.device.is_active,
        registered_at: detail.device.registered_at || '',
        notes: detail.device.notes,
        full_name_en: detail.member.full_name_en,
        member_code: detail.member.member_code,
      });
      deviceForm.setFieldsValue({
        person_type: detail.person_type,
        person_id: detail.member.person_id,
        device_id: detail.device.device_id,
        device_name: detail.device.device_name || '',
        platform: detail.device.platform || 'android',
        is_active: detail.device.is_active,
        notes: detail.device.notes || '',
      });
    } else {
      setEditingDevice(null);
      deviceForm.resetFields();
      deviceForm.setFieldsValue({
        person_type: detail.person_type,
        person_id: detail.member.person_id,
        platform: 'android',
        is_active: true,
      });
    }
    setDeviceModalOpen(true);
  };

  const handleExportExcel = async () => {
    try {
      setExportingExcel(true);
      const res = await tenantClient.get<{ url: string }>('/tenant/attendance/reports/excel-url', {
        params: {
          view: workspaceView === 'matrix' ? 'matrix' : workspaceView === 'daily' ? 'daily' : 'summary',
          type: audience,
          calendar: calendarMode,
          ...(calendarMode === 'bs'
            ? { bs_year: bsYear, bs_month: bsMonth }
            : { month: selectedMonth.format('YYYY-MM') }),
          from_date: fromAd,
          to_date: toAd,
          ...(academicSessionId ? { academic_session_id: academicSessionId } : {}),
          ...(branchId ? { branch_id: branchId } : {}),
          ...(programId ? { program_id: programId } : {}),
          ...(batchId ? { batch_id: batchId } : {}),
          ...(shift ? { shift } : {}),
          ...(audience === 'students' && sectionId ? { section_id: sectionId } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        },
      });
      if (res.data?.url) {
        const link = document.createElement('a');
        link.href = res.data.url;
        link.setAttribute('download', '');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err: any) {
      notify.error('Excel Export Error', err?.response?.data?.message || 'Could not generate Excel (.xlsx) file.');
    } finally {
      setExportingExcel(false);
    }
  };

  const handlePrintMatrixPdf = async () => {
    try {
      setPrintingMatrix(true);
      const res = await tenantClient.get<{ url: string }>('/tenant/attendance/reports/matrix-pdf-url', {
        params: {
          type: audience,
          calendar: calendarMode,
          ...(calendarMode === 'bs'
            ? { bs_year: bsYear, bs_month: bsMonth }
            : { month: selectedMonth.format('YYYY-MM') }),
          ...(academicSessionId ? { academic_session_id: academicSessionId } : {}),
          ...(branchId ? { branch_id: branchId } : {}),
          ...(programId ? { program_id: programId } : {}),
          ...(batchId ? { batch_id: batchId } : {}),
          ...(shift ? { shift } : {}),
          ...(audience === 'students' && sectionId ? { section_id: sectionId } : {}),
        },
      });
      if (res.data?.url) {
        window.open(res.data.url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      notify.error('PDF Error', err?.response?.data?.message || 'Could not generate attendance sheet PDF.');
    } finally {
      setPrintingMatrix(false);
    }
  };

  const audienceLabel =
    audience === 'students' ? 'Students' : audience === 'teachers' ? 'Instructors' : 'Non-Teaching Staff';

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Layer 1: Header + Primary Audience Switcher + Primary Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={3} style={{ margin: 0 }}>
              Attendance Analytics &amp; Reports
            </Typography.Title>
            <Typography.Text type="secondary">
              Track {audienceLabel} attendance progress, monthly Excel sheets, working hours, OT, and App QR devices.
            </Typography.Text>
          </div>

          <Space wrap size={10}>
            {workspaceView === 'matrix' && (
              <>
                <Button icon={<PrinterOutlined />} loading={printingMatrix} onClick={handlePrintMatrixPdf}>
                  Print PDF (mPDF)
                </Button>
                <Button
                  type="primary"
                  icon={<DownloadOutlined />}
                  loading={exportingExcel}
                  disabled={!filteredMatrixRows.length}
                  onClick={handleExportExcel}
                >
                  Export Excel (.xlsx)
                </Button>
              </>
            )}
            {(workspaceView === 'summary' || workspaceView === 'daily') && (
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                loading={exportingExcel}
                disabled={!filteredDailyRecords.length}
                onClick={handleExportExcel}
              >
                Export Excel (.xlsx)
              </Button>
            )}
            {workspaceView === 'devices' && (
              <Button type="primary" icon={<PlusOutlined />} onClick={openNewDeviceModal}>
                Register Device
              </Button>
            )}
          </Space>
        </div>

        {/* Layer 2: Audience Tabs + Unified Workspace Mode + Filter Bar */}
        <AnimatedCard>
          <Tabs
            activeKey={audience}
            onChange={(k) => setAudience(k as 'students' | 'teachers' | 'staff')}
            style={{ marginBottom: 8 }}
            items={[
              {
                key: 'students',
                label: (
                  <span style={{ fontWeight: 600, padding: '0 4px' }}>
                    <TeamOutlined style={{ marginRight: 6 }} />
                    Students
                  </span>
                ),
              },
              {
                key: 'teachers',
                label: (
                  <span style={{ fontWeight: 600, padding: '0 4px' }}>
                    <UserOutlined style={{ marginRight: 6 }} />
                    Instructors
                  </span>
                ),
              },
              {
                key: 'staff',
                label: (
                  <span style={{ fontWeight: 600, padding: '0 4px' }}>
                    <UserOutlined style={{ marginRight: 6 }} />
                    Non-Teaching Staff
                  </span>
                ),
              },
            ]}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <Segmented
                value={workspaceView}
                onChange={(v) => setWorkspaceView(v as 'summary' | 'matrix' | 'daily' | 'devices')}
                options={[
                  { label: 'Summary & Progress', value: 'summary', icon: <BarChartOutlined /> },
                  { label: 'Monthly Excel Sheet', value: 'matrix', icon: <TableOutlined /> },
                  { label: 'Daily Logs', value: 'daily', icon: <FileTextOutlined /> },
                  { label: 'App Devices', value: 'devices', icon: <MobileOutlined /> },
                ]}
              />

              {workspaceView === 'matrix' && (
                <Space wrap size={8}>
                  <div
                    role="group"
                    aria-label="Calendar Mode"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: 3,
                      borderRadius: 9,
                      backgroundColor: '#F1F5F9',
                      border: '1px solid #CBD5E1',
                      gap: 2,
                    }}
                  >
                    {([
                      { key: 'bs', label: 'BS Month', badge: 'ने' },
                      { key: 'ad', label: 'AD Month', badge: 'EN' },
                    ] as const).map((item) => {
                      const active = calendarMode === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setCalendarMode(item.key)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            padding: '4px 10px',
                            borderRadius: 6,
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: 12,
                            fontWeight: active ? 600 : 500,
                            backgroundColor: active ? '#163B8C' : 'transparent',
                            color: active ? '#FFFFFF' : '#475569',
                            boxShadow: active ? '0 1px 2px rgba(15, 23, 42, 0.14)' : 'none',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <span
                            style={{
                              fontSize: 9.5,
                              fontWeight: 700,
                              padding: '1px 4px',
                              borderRadius: 4,
                              backgroundColor: active ? 'rgba(255,255,255,0.2)' : '#E2E8F0',
                              color: active ? '#FFFFFF' : '#475569',
                              lineHeight: 1.2,
                            }}
                          >
                            {item.badge}
                          </span>
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {calendarMode === 'bs' ? (
                    <>
                      <Select
                        style={{ width: 95 }}
                        value={bsYear}
                        onChange={setBsYear}
                        options={[2079, 2080, 2081, 2082, 2083, 2084, 2085, 2086].map((y) => ({
                          value: y,
                          label: `${y} BS`,
                        }))}
                      />
                      <Select
                        style={{ width: 130 }}
                        value={bsMonth}
                        onChange={setBsMonth}
                        options={[
                          { value: 1, label: 'Baisakh' },
                          { value: 2, label: 'Jestha' },
                          { value: 3, label: 'Ashadh' },
                          { value: 4, label: 'Shrawan' },
                          { value: 5, label: 'Bhadra' },
                          { value: 6, label: 'Ashwin' },
                          { value: 7, label: 'Kartik' },
                          { value: 8, label: 'Mangsir' },
                          { value: 9, label: 'Poush' },
                          { value: 10, label: 'Magh' },
                          { value: 11, label: 'Falgun' },
                          { value: 12, label: 'Chaitra' },
                        ]}
                      />
                    </>
                  ) : (
                    <DatePicker
                      picker="month"
                      allowClear={false}
                      value={selectedMonth}
                      onChange={(val) => val && setSelectedMonth(val)}
                    />
                  )}
                  {matrixQuery.data && (
                    <Space size={4} wrap>
                      <Tag color="purple">{matrixQuery.data.month_label}</Tag>
                      <Tag color="blue">Days: 1–{matrixQuery.data.end_day}</Tag>
                      <Tag color="geekblue">Working: {matrixQuery.data.working_days_count}</Tag>
                    </Space>
                  )}
                </Space>
              )}

              {(workspaceView === 'summary' || workspaceView === 'daily') && (
                <Space wrap size={8}>
                  <Segmented
                    size="small"
                    value={periodMode}
                    onChange={(v) => handlePeriodChange(v as 'weekly' | 'monthly' | 'yearly' | 'custom')}
                    options={[
                      { label: 'Weekly', value: 'weekly' },
                      { label: 'Monthly', value: 'monthly' },
                      { label: 'Yearly', value: 'yearly' },
                      { label: 'Custom', value: 'custom' },
                    ]}
                  />
                </Space>
              )}
            </div>

            {(workspaceView === 'summary' || workspaceView === 'daily') && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
                <div>
                  <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11.5, marginBottom: 4 }}>
                    From Date (AD &amp; BS)
                  </Typography.Text>
                  <DualDatePicker
                    value={fromDual}
                    onChange={(val) => {
                      setPeriodMode('custom');
                      setFromDual(val);
                    }}
                  />
                </div>
                <div>
                  <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11.5, marginBottom: 4 }}>
                    To Date (AD &amp; BS)
                  </Typography.Text>
                  <DualDatePicker
                    value={toDual}
                    onChange={(val) => {
                      setPeriodMode('custom');
                      setToDual(val);
                    }}
                  />
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              <Input
                allowClear
                prefix={<SearchOutlined style={{ color: '#94A3B8' }} />}
                placeholder={`Search ${audienceLabel.toLowerCase()} name, code, or device...`}
                style={{ width: 250 }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {workspaceView !== 'devices' && (
                <>
                  <Select
                    allowClear
                    placeholder="All Branches"
                    style={{ width: 175 }}
                    value={branchId}
                    onChange={(v) => setBranchId(v)}
                    options={(settingsQuery.data?.branches || []).map((b) => ({
                      value: b.id,
                      label: `${b.code} — ${b.name}`,
                    }))}
                  />
                  {audience !== 'staff' && (
                    <>
                      <Select
                        allowClear
                        placeholder="All Sessions"
                        style={{ width: 175 }}
                        value={academicSessionId}
                        onChange={(v) => {
                          setAcademicSessionId(v);
                          setBatchId(undefined);
                          setSectionId(undefined);
                        }}
                        options={(sessionsQuery.data || []).map((s) => ({
                          value: s.id,
                          label: s.is_current ? `${s.name} (Current)` : s.name,
                        }))}
                      />
                      <Select
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="All Programs"
                        style={{ width: 215 }}
                        value={programId}
                        onChange={(v) => {
                          setProgramId(v);
                          setBatchId(undefined);
                          setSectionId(undefined);
                        }}
                        options={(programsQuery.data || []).map((p) => ({
                          value: p.id,
                          label: `${p.code} — ${p.name}`,
                        }))}
                      />
                      <Select
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="All Batches"
                        style={{ width: 175 }}
                        value={batchId}
                        onChange={(v) => {
                          setBatchId(v);
                          setSectionId(undefined);
                        }}
                        options={filteredBatches.map((b) => ({
                          value: b.id,
                          label: b.name,
                        }))}
                      />
                      <Select
                        allowClear
                        placeholder="All Shifts"
                        style={{ width: 140 }}
                        value={shift}
                        onChange={(v) => {
                          setShift(v);
                          setSectionId(undefined);
                        }}
                        options={[
                          { value: 'morning', label: 'Morning' },
                          { value: 'day', label: 'Day' },
                          { value: 'evening', label: 'Evening' },
                        ]}
                      />
                    </>
                  )}
                  {audience === 'students' && (
                    <Select
                      allowClear
                      placeholder="All Shift Groups"
                      style={{ width: 175 }}
                      value={sectionId}
                      onChange={(v) => setSectionId(v)}
                      options={filteredSections.map((s) => ({
                        value: s.id,
                        label: s.name,
                      }))}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        </AnimatedCard>

        {/* Layer 3: Compact Executive KPI Strip */}
        {(workspaceView === 'summary' || workspaceView === 'daily') && (
          <Row gutter={[12, 12]}>
            <Col xs={12} sm={8} md={audience !== 'students' ? 4 : 6}>
              <AnimatedCard>
                <div style={{ borderLeft: '3px solid #16A34A', paddingLeft: 10 }}>
                  <div style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>Present</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#15803D', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <CheckCircleOutlined style={{ fontSize: 16 }} />
                    <span>{summary.present}</span>
                  </div>
                </div>
              </AnimatedCard>
            </Col>
            <Col xs={12} sm={8} md={audience !== 'students' ? 4 : 6}>
              <AnimatedCard>
                <div style={{ borderLeft: '3px solid #EA580C', paddingLeft: 10 }}>
                  <div style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>Late / Half Day</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#C2410C', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ClockCircleOutlined style={{ fontSize: 16 }} />
                    <span>{summary.late + summary.half_day}</span>
                  </div>
                </div>
              </AnimatedCard>
            </Col>
            <Col xs={12} sm={8} md={audience !== 'students' ? 4 : 6}>
              <AnimatedCard>
                <div style={{ borderLeft: '3px solid #DC2626', paddingLeft: 10 }}>
                  <div style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>Absent</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#B91C1C', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <CloseCircleOutlined style={{ fontSize: 16 }} />
                    <span>{summary.absent}</span>
                  </div>
                </div>
              </AnimatedCard>
            </Col>
            <Col xs={12} sm={8} md={audience !== 'students' ? 4 : 6}>
              <AnimatedCard>
                <div style={{ borderLeft: '3px solid #2563EB', paddingLeft: 10 }}>
                  <div style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>Leave / Excused</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#1D4ED8' }}>{summary.excused}</div>
                </div>
              </AnimatedCard>
            </Col>
            {audience !== 'students' && (
              <>
                <Col xs={12} sm={12} md={4}>
                  <AnimatedCard>
                    <div style={{ borderLeft: '3px solid #4338CA', paddingLeft: 10 }}>
                      <div style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>Working Hours</div>
                      <div style={{ fontSize: 22, fontWeight: 700, color: '#3730A3' }}>
                        {summary.total_worked_label || '0m'}
                      </div>
                    </div>
                  </AnimatedCard>
                </Col>
                <Col xs={12} sm={12} md={4}>
                  <AnimatedCard>
                    <div style={{ borderLeft: '3px solid #7C3AED', paddingLeft: 10 }}>
                      <div style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>Overtime (OT)</div>
                      <div style={{ fontSize: 22, fontWeight: 700, color: '#6D28D9' }}>
                        +{summary.total_overtime_label || '0m'}
                      </div>
                    </div>
                  </AnimatedCard>
                </Col>
              </>
            )}
          </Row>
        )}

        {/* Layer 4: Focused Content Workspace */}
        <AnimatedCard>
          {workspaceView === 'summary' && (
            <Table
              rowKey="member_id"
              loading={reportsQuery.isLoading}
              dataSource={filteredMemberSummary}
              pagination={{ pageSize: 20, showSizeChanger: true }}
              scroll={{ x: 1000 }}
              size="middle"
              locale={{ emptyText: <Empty description={`No ${audienceLabel.toLowerCase()} attendance found for this period.`} /> }}
              columns={[
                {
                  title: audienceLabel,
                  key: 'member',
                  render: (_: unknown, m: MemberSummaryRow) => (
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                      onClick={() => setProgressMember(m)}
                    >
                      <Avatar style={{ backgroundColor: '#1D4ED8', flexShrink: 0 }}>
                        {(m.full_name_en || '?').charAt(0).toUpperCase()}
                      </Avatar>
                      <div>
                        <div style={{ fontWeight: 600, color: '#163B8C' }}>{m.full_name_en}</div>
                        <div style={{ fontSize: 12, color: '#64748B' }}>
                          <code>{m.member_code || '—'}</code> • {m.subtitle}
                        </div>
                      </div>
                    </div>
                  ),
                },
                { title: 'Days', dataIndex: 'total_days', width: 70 },
                { title: 'Present', dataIndex: 'present', width: 80, render: (v: number) => <Tag color="green">{v}</Tag> },
                { title: 'Late', dataIndex: 'late', width: 70, render: (v: number) => <Tag color="orange">{v}</Tag> },
                { title: 'Half Day', dataIndex: 'half_day', width: 85, render: (v: number) => <Tag color="gold">{v}</Tag> },
                { title: 'Absent', dataIndex: 'absent', width: 75, render: (v: number) => <Tag color="red">{v}</Tag> },
                {
                  title: 'Attendance Progress',
                  dataIndex: 'attendance_pct',
                  width: 170,
                  render: (v: number) => (
                    <Progress
                      percent={v}
                      size="small"
                      strokeColor={v >= 75 ? '#16A34A' : v >= 50 ? '#EA580C' : '#DC2626'}
                    />
                  ),
                },
                ...(audience !== 'students'
                  ? [
                      {
                        title: 'Working Hours',
                        dataIndex: 'total_worked_label',
                        width: 120,
                        render: (v: string) => <strong style={{ color: '#1E3A8A' }}>{v || '0m'}</strong>,
                      },
                      {
                        title: 'Overtime (OT)',
                        dataIndex: 'total_overtime_label',
                        width: 115,
                        render: (v: string, m: MemberSummaryRow) =>
                          m.total_overtime_minutes > 0 ? (
                            <Tag color="purple">
                              <strong>+{v}</strong>
                            </Tag>
                          ) : (
                            <span style={{ color: '#64748B' }}>0m</span>
                          ),
                      },
                    ]
                  : []),
                {
                  title: 'Details',
                  key: 'details',
                  width: 105,
                  render: (_: unknown, m: MemberSummaryRow) => (
                    <Button size="small" icon={<BarChartOutlined />} onClick={() => setProgressMember(m)}>
                      Progress
                    </Button>
                  ),
                },
              ]}
            />
          )}

          {workspaceView === 'matrix' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                <Space size={6} wrap>
                  {Object.entries(MATRIX_CELL_STYLES).map(([code, st]) => (
                    <Tag key={code} style={{ backgroundColor: st.bg, color: st.fg, border: 'none', fontWeight: 600 }}>
                      {code} = {st.label}
                    </Tag>
                  ))}
                </Space>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  Click any member row to inspect detailed attendance progress
                </Typography.Text>
              </div>

              <Table
                rowKey="member_id"
                loading={matrixQuery.isLoading}
                dataSource={filteredMatrixRows}
                pagination={{ pageSize: 25, showSizeChanger: true }}
                scroll={{ x: 'max-content' }}
                size="small"
                bordered
                locale={{ emptyText: <Empty description={`No ${audienceLabel.toLowerCase()} found for this month.`} /> }}
                columns={[
                  {
                    title: audienceLabel,
                    key: 'member',
                    fixed: 'left',
                    width: 210,
                    render: (_: unknown, r: any) => (
                      <div style={{ cursor: 'pointer' }} onClick={() => setProgressMember(r)}>
                        <div style={{ fontWeight: 600, color: '#0F172A', fontSize: 12.5 }}>{r.full_name_en}</div>
                        <div style={{ fontSize: 11, color: '#64748B' }}>{r.member_code}</div>
                      </div>
                    ),
                  },
                  ...(matrixQuery.data?.days || []).map((d) => ({
                    title: (
                      <div style={{ textAlign: 'center', lineHeight: 1.2, whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 700, fontSize: 11, color: '#0F172A' }}>{d.day_label || d.day}</div>
                        {d.alt_day && <div style={{ fontSize: 9, color: '#94A3B8' }}>{d.alt_day}</div>}
                        <div style={{ fontSize: 9.5, color: d.is_holiday ? '#475569' : '#64748B', fontWeight: d.is_holiday ? 600 : 400 }}>{d.weekday}</div>
                      </div>
                    ),
                    key: `day_${d.day}`,
                    width: 62,
                    align: 'center' as const,
                    onHeaderCell: () => ({
                      style: d.is_holiday ? { backgroundColor: '#E2E8F0' } : undefined,
                    }),
                    onCell: () => ({
                      style: d.is_holiday ? { backgroundColor: '#F1F5F9' } : undefined,
                    }),
                    render: (_: unknown, r: any) => {
                      const code = r.days_map?.[String(d.day)] || '—';
                      const st = MATRIX_CELL_STYLES[code];
                      return st ? (
                        <span
                          style={{
                            display: 'inline-block',
                            minWidth: 24,
                            padding: '1px 4px',
                            borderRadius: 4,
                            fontSize: 11,
                            fontWeight: 700,
                            backgroundColor: st.bg,
                            color: st.fg,
                          }}
                        >
                          {code}
                        </span>
                      ) : (
                        <span style={{ color: '#94A3B8' }}>—</span>
                      );
                    },
                  })),
                  {
                    title: 'P',
                    dataIndex: 'present',
                    width: 45,
                    align: 'center',
                    render: (v: number) => <strong style={{ color: '#15803D' }}>{v}</strong>,
                  },
                  {
                    title: 'A',
                    dataIndex: 'absent',
                    width: 45,
                    align: 'center',
                    render: (v: number) => <strong style={{ color: '#B91C1C' }}>{v}</strong>,
                  },
                  {
                    title: 'Progress',
                    dataIndex: 'attendance_pct',
                    width: 115,
                    render: (v: number, r: any) => (
                      <div style={{ cursor: 'pointer' }} onClick={() => setProgressMember(r)}>
                        <Progress
                          percent={v}
                          size="small"
                          strokeColor={v >= 75 ? '#16A34A' : v >= 50 ? '#EA580C' : '#DC2626'}
                        />
                      </div>
                    ),
                  },
                  ...(audience !== 'students'
                    ? [
                        {
                          title: 'Work / OT',
                          key: 'work_ot',
                          width: 115,
                          render: (_: unknown, r: any) => (
                            <div style={{ fontSize: 11.5 }}>
                              <strong>{r.total_worked_label || '0m'}</strong>
                              {r.total_overtime_minutes > 0 && (
                                <div style={{ color: '#6D28D9', fontWeight: 600 }}>+{r.total_overtime_label} OT</div>
                              )}
                            </div>
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          )}

          {workspaceView === 'daily' && (
            <Table
              rowKey="id"
              loading={reportsQuery.isLoading}
              dataSource={filteredDailyRecords}
              pagination={{ pageSize: 20, showSizeChanger: true }}
              scroll={{ x: 1020 }}
              size="middle"
              locale={{ emptyText: <Empty description={`No daily logs found for ${audienceLabel.toLowerCase()}.`} /> }}
              columns={[
                {
                  title: 'Date',
                  key: 'date',
                  width: 140,
                  render: (_: unknown, r: any) => (
                    <div style={{ fontSize: 12 }}>
                      <div style={{ fontWeight: 600 }}>{r.attendance_date_ad}</div>
                      {r.attendance_date_bs && <div style={{ color: '#64748B' }}>{r.attendance_date_bs} BS</div>}
                    </div>
                  ),
                },
                {
                  title: audienceLabel,
                  key: 'member',
                  render: (_: unknown, r: any) => (
                    <div
                      style={{ cursor: 'pointer' }}
                      onClick={() =>
                        setProgressMember({
                          member_id: r.student_profile_id || r.instructor_profile_id || r.staff_profile_id,
                          full_name_en: r.full_name_en,
                          member_code: r.student_number || r.employee_code || '',
                        })
                      }
                    >
                      <div style={{ fontWeight: 600, color: '#163B8C' }}>{r.full_name_en}</div>
                      <div style={{ fontSize: 12, color: '#64748B' }}>
                        {r.student_number || r.employee_code || '—'}
                      </div>
                    </div>
                  ),
                },
                {
                  title: audience === 'staff' ? 'Designation / Dept' : 'Program / Section',
                  key: 'scope',
                  render: (_: unknown, r: any) =>
                    audience === 'staff' ? (
                      <div style={{ fontSize: 12 }}>
                        <div>{r.designation_name || '—'}</div>
                        <div style={{ color: '#64748B' }}>{r.department_name || 'General Staff'}</div>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12 }}>
                        <div>{r.program_name || r.program_code || 'General'}</div>
                        <div style={{ color: '#64748B' }}>
                          {r.section_name || r.batch_name || '—'} {r.shift ? `• ${r.shift}` : ''}
                        </div>
                      </div>
                    ),
                },
                ...(audience !== 'students'
                  ? [
                      {
                        title: 'Check In / Out',
                        key: 'times',
                        width: 185,
                        render: (_: unknown, r: any) => (
                          <div style={{ fontSize: 12 }}>
                            In: <strong>{formatTime12h(r.check_in_time)}</strong> | Out:{' '}
                            <strong>{formatTime12h(r.check_out_time)}</strong>
                          </div>
                        ),
                      },
                      {
                        title: 'Worked / OT',
                        key: 'work_ot',
                        width: 140,
                        render: (_: unknown, r: any) => (
                          <div style={{ fontSize: 12 }}>
                            <div>
                              Work: <strong>{r.worked_hours_label || '—'}</strong>
                            </div>
                            {r.overtime_minutes > 0 && (
                              <Tag color="purple" style={{ marginTop: 2 }}>
                                OT +{r.overtime_label}
                              </Tag>
                            )}
                          </div>
                        ),
                      },
                    ]
                  : []),
                {
                  title: 'Device / Source',
                  key: 'device',
                  width: 150,
                  render: (_: unknown, r: any) =>
                    r.device_id ? (
                      <Tag color="cyan" icon={<MobileOutlined />}>
                        {r.device_id}
                      </Tag>
                    ) : (
                      <Tag>{r.source === 'qr' ? 'App QR' : 'Manual'}</Tag>
                    ),
                },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  key: 'status',
                  width: 120,
                  render: (s: string) => (
                    <Tag color={STATUS_COLORS[s] || 'default'}>{(s || '').replace('_', ' ').toUpperCase()}</Tag>
                  ),
                },
                { title: 'Remarks', dataIndex: 'remarks', key: 'remarks', render: (v: string) => v || '—' },
              ]}
            />
          )}

          {workspaceView === 'devices' && (
            <Table
              rowKey="id"
              loading={devicesQuery.isLoading}
              dataSource={devicesQuery.data || []}
              pagination={{ pageSize: 15 }}
              scroll={{ x: 920 }}
              locale={{
                emptyText: (
                  <Empty description={`No ${audienceLabel.toLowerCase()} devices registered yet. Click "Register Device" to add one.`} />
                ),
              }}
              columns={[
                {
                  title: audienceLabel,
                  key: 'member',
                  render: (_: unknown, d: AttendanceDeviceRow) => (
                    <div>
                      <div style={{ fontWeight: 600, color: '#0F172A' }}>{d.full_name_en}</div>
                      <div style={{ fontSize: 12, color: '#64748B' }}>
                        <code>{d.member_code || '—'}</code> {d.primary_phone ? `• ${d.primary_phone}` : ''}
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Category',
                  dataIndex: 'person_type',
                  width: 125,
                  render: (t: string) => (
                    <Tag color={PERSON_TYPE_COLORS[t] || 'default'}>{(t || '').toUpperCase()}</Tag>
                  ),
                },
                {
                  title: 'Registered Device ID',
                  dataIndex: 'device_id',
                  render: (v: string) => <code style={{ fontWeight: 600, color: '#1E3A8A' }}>{v}</code>,
                },
                {
                  title: 'Model & Platform',
                  key: 'devinfo',
                  render: (_: unknown, d: AttendanceDeviceRow) => (
                    <div style={{ fontSize: 12 }}>
                      <div style={{ fontWeight: 500 }}>{d.device_name || '—'}</div>
                      <Tag style={{ marginTop: 2 }}>{(d.platform || 'android').toUpperCase()}</Tag>
                    </div>
                  ),
                },
                {
                  title: 'Status',
                  dataIndex: 'is_active',
                  width: 100,
                  render: (v: boolean) => <Tag color={v ? 'green' : 'red'}>{v ? 'Active' : 'Blocked'}</Tag>,
                },
                {
                  title: 'Actions',
                  key: 'actions',
                  width: 130,
                  render: (_: unknown, d: AttendanceDeviceRow) => (
                    <Space>
                      <Button size="small" icon={<EditOutlined />} onClick={() => openEditDeviceModal(d)}>
                        Edit
                      </Button>
                      <Popconfirm title="Remove this registered device?" onConfirm={() => deleteDeviceMutation.mutate(d.id)}>
                        <Button size="small" danger icon={<DeleteOutlined />} />
                      </Popconfirm>
                    </Space>
                  ),
                },
              ]}
            />
          )}
        </AnimatedCard>
      </div>

      {/* Member Attendance History, Device & Export Drawer */}
      <Drawer
        open={Boolean(progressMember)}
        title={
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: '#0F172A' }}>
                {memberHistoryQuery.data?.member?.full_name_en || progressMember?.full_name_en || 'Member'}
              </div>
              <div style={{ fontSize: 12, color: '#64748B', fontWeight: 400 }}>
                {memberHistoryQuery.data?.member?.member_code || progressMember?.member_code || '—'}
                {memberHistoryQuery.data?.member?.subtitle ? ` • ${memberHistoryQuery.data.member.subtitle}` : ''}
              </div>
            </div>
            <Space size={8}>
              <Button
                size="small"
                icon={<PrinterOutlined />}
                loading={printingMemberPdf}
                onClick={handleMemberHistoryPdf}
              >
                Print PDF
              </Button>
              <Button
                size="small"
                type="primary"
                icon={<DownloadOutlined />}
                loading={exportingMemberExcel}
                onClick={handleMemberHistoryExcel}
              >
                Export Excel (.xlsx)
              </Button>
            </Space>
          </div>
        }
        onClose={() => setProgressMember(null)}
        width={900}
      >
        {progressMember && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Registered Device Card with Update Option */}
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                border: '1px solid #CBD5E1',
                background: '#F8FAFC',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    background: '#DBEAFE',
                    color: '#163B8C',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 18,
                  }}
                >
                  <MobileOutlined />
                </div>
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>
                    Registered App Device
                  </div>
                  {memberHistoryQuery.data?.device ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                      <code style={{ fontWeight: 700, color: '#0F172A', fontSize: 13 }}>
                        {memberHistoryQuery.data.device.device_id}
                      </code>
                      <Tag color="blue" style={{ margin: 0 }}>
                        {(memberHistoryQuery.data.device.platform || 'android').toUpperCase()}
                      </Tag>
                      {memberHistoryQuery.data.device.device_name && (
                        <span style={{ fontSize: 12.5, color: '#475569' }}>
                          {memberHistoryQuery.data.device.device_name}
                        </span>
                      )}
                      <Tag color={memberHistoryQuery.data.device.is_active ? 'green' : 'red'} style={{ margin: 0 }}>
                        {memberHistoryQuery.data.device.is_active ? 'Active' : 'Blocked'}
                      </Tag>
                    </div>
                  ) : (
                    <div style={{ fontSize: 12.5, color: '#64748B', marginTop: 2 }}>
                      No mobile device registered for QR attendance yet.
                    </div>
                  )}
                </div>
              </div>
              <Button
                size="small"
                icon={<EditOutlined />}
                disabled={!memberHistoryQuery.data?.member?.person_id}
                onClick={openMemberDeviceUpdate}
              >
                {memberHistoryQuery.data?.device ? 'Update Device' : 'Register Device'}
              </Button>
            </div>

            {/* Summary KPIs */}
            {(() => {
              const s = memberHistoryQuery.data?.summary;
              const pct = Number(s?.attendance_pct ?? progressMember.attendance_pct ?? 0);
              return (
                <Row gutter={[10, 10]} align="middle">
                  <Col xs={24} sm={6} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Progress
                      type="circle"
                      percent={pct}
                      size={74}
                      strokeColor={pct >= 75 ? '#16A34A' : pct >= 50 ? '#EA580C' : '#DC2626'}
                    />
                    <div>
                      <div style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>Attendance</div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#0F172A' }}>
                        {s?.total_days ?? progressMember.total_days ?? 0} Days
                      </div>
                      {audience !== 'students' && s && (
                        <div style={{ fontSize: 11.5, color: '#1E3A8A', marginTop: 2 }}>
                          Work: <strong>{s.total_worked_label}</strong> • OT: <strong>+{s.total_overtime_label}</strong>
                        </div>
                      )}
                    </div>
                  </Col>
                  <Col xs={6} sm={4}>
                    <div style={{ padding: 8, borderRadius: 8, background: '#F0FDF4', textAlign: 'center' }}>
                      <div style={{ fontSize: 11, color: '#15803D', fontWeight: 600 }}>Present</div>
                      <div style={{ fontSize: 17, fontWeight: 700, color: '#15803D' }}>
                        {s?.present ?? progressMember.present ?? 0}
                      </div>
                    </div>
                  </Col>
                  <Col xs={6} sm={4}>
                    <div style={{ padding: 8, borderRadius: 8, background: '#FFF7ED', textAlign: 'center' }}>
                      <div style={{ fontSize: 11, color: '#C2410C', fontWeight: 600 }}>Late</div>
                      <div style={{ fontSize: 17, fontWeight: 700, color: '#C2410C' }}>
                        {s?.late ?? progressMember.late ?? 0}
                      </div>
                    </div>
                  </Col>
                  <Col xs={6} sm={5}>
                    <div style={{ padding: 8, borderRadius: 8, background: '#FEFCE8', textAlign: 'center' }}>
                      <div style={{ fontSize: 11, color: '#A16207', fontWeight: 600 }}>Half Day</div>
                      <div style={{ fontSize: 17, fontWeight: 700, color: '#A16207' }}>
                        {s?.half_day ?? progressMember.half_day ?? 0}
                      </div>
                    </div>
                  </Col>
                  <Col xs={6} sm={5}>
                    <div style={{ padding: 8, borderRadius: 8, background: '#FEF2F2', textAlign: 'center' }}>
                      <div style={{ fontSize: 11, color: '#B91C1C', fontWeight: 600 }}>Absent</div>
                      <div style={{ fontSize: 17, fontWeight: 700, color: '#B91C1C' }}>
                        {s?.absent ?? progressMember.absent ?? 0}
                      </div>
                    </div>
                  </Col>
                </Row>
              );
            })()}

            {/* Attendance History List with In/Out Time & Location */}
            <Table
              rowKey="id"
              size="small"
              loading={memberHistoryQuery.isLoading}
              dataSource={memberHistoryQuery.data?.history || []}
              pagination={{ pageSize: 12, showSizeChanger: true }}
              scroll={{ x: 760 }}
              locale={{ emptyText: <Empty description="No attendance records found for this period." /> }}
              columns={[
                {
                  title: 'Date (AD / BS)',
                  key: 'date',
                  width: 135,
                  render: (_: unknown, h: any) => (
                    <div style={{ fontSize: 12 }}>
                      <div style={{ fontWeight: 600, color: '#0F172A' }}>{h.attendance_date_ad}</div>
                      <div style={{ color: '#64748B', fontSize: 11 }}>
                        {h.attendance_date_bs || '—'} ({h.weekday})
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 100,
                  render: (st: string) => (
                    <Tag color={STATUS_COLORS[st] || 'default'}>{(st || '').replace('_', ' ').toUpperCase()}</Tag>
                  ),
                },
                ...(audience !== 'students'
                  ? [
                      {
                        title: 'In / Out Time',
                        key: 'inout',
                        width: 155,
                        render: (_: unknown, h: any) => (
                          <div style={{ fontSize: 12 }}>
                            <div>
                              In: <strong>{h.check_in_label}</strong>
                            </div>
                            <div style={{ color: '#475569' }}>
                              Out: <strong>{h.check_out_label}</strong>
                            </div>
                          </div>
                        ),
                      },
                      {
                        title: 'Work / OT',
                        key: 'work',
                        width: 110,
                        render: (_: unknown, h: any) => (
                          <div style={{ fontSize: 12 }}>
                            <div>{h.worked_hours_label}</div>
                            {h.overtime_minutes > 0 && (
                              <Tag color="purple" style={{ marginTop: 2 }}>
                                +{h.overtime_label}
                              </Tag>
                            )}
                          </div>
                        ),
                      },
                    ]
                  : []),
                {
                  title: 'Location & Source',
                  key: 'location',
                  width: 185,
                  render: (_: unknown, h: any) => (
                    <div style={{ fontSize: 12 }}>
                      {h.latitude !== null && h.longitude !== null ? (
                        <a
                          href={`https://maps.google.com/?q=${h.latitude},${h.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: '#163B8C', fontWeight: 500 }}
                        >
                          <EnvironmentOutlined /> {h.location_label}
                        </a>
                      ) : (
                        <span style={{ color: '#475569' }}>
                          <EnvironmentOutlined /> {h.location_label}
                        </span>
                      )}
                      {h.device_id && (
                        <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                          <code>{h.device_id}</code>
                        </div>
                      )}
                    </div>
                  ),
                },
                {
                  title: 'Remarks',
                  dataIndex: 'remarks',
                  render: (v: string) => <span style={{ fontSize: 12, color: '#475569' }}>{v || '—'}</span>,
                },
              ]}
            />
          </div>
        )}
      </Drawer>

      {/* Register / Edit Device Modal */}
      <Modal
        open={deviceModalOpen}
        title={editingDevice ? 'Edit Registered Device' : 'Register Attendance Device'}
        width={620}
        onCancel={() => {
          setDeviceModalOpen(false);
          setEditingDevice(null);
        }}
        onOk={() => saveDeviceMutation.mutate()}
        confirmLoading={saveDeviceMutation.isPending}
        okText="Save Device"
      >
        <Form form={deviceForm} layout="vertical" style={{ marginTop: 12 }}>
          <Row gutter={12}>
            <Col xs={24} sm={10}>
              <Form.Item name="person_type" label="Member Type" rules={[{ required: true }]}>
                <Select
                  disabled={Boolean(editingDevice)}
                  onChange={() => deviceForm.setFieldValue('person_id', undefined)}
                  options={[
                    { value: 'student', label: 'Student' },
                    { value: 'instructor', label: 'Instructor' },
                    { value: 'staff', label: 'Non-Teaching Staff' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={14}>
              <Form.Item name="person_id" label="Select Member" rules={[{ required: true, message: 'Select a member' }]}>
                <Select
                  showSearch
                  disabled={Boolean(editingDevice)}
                  optionFilterProp="label"
                  loading={memberOptionsQuery.isLoading}
                  placeholder="Search name or code..."
                  options={(memberOptionsQuery.data || []).map((p: any) => ({
                    value: p.id,
                    label: `${p.full_name_en} (${p.student_number || p.instructor_code || p.staff_code || p.person_code})`,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>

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
              <Form.Item name="is_active" label="Device Active" valuePropName="checked">
                <Switch checkedChildren="Active" unCheckedChildren="Blocked" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="notes" label="Notes (Optional)">
            <Input placeholder="Optional device verification notes..." />
          </Form.Item>
        </Form>
      </Modal>
    </AnimatedPage>
  );
};
