import React, { useEffect, useMemo, useState } from 'react';
import {
  ApartmentOutlined,
  AuditOutlined,
  BankOutlined,
  BarChartOutlined,
  BellOutlined,
  BookOutlined,
  BranchesOutlined,
  CalendarOutlined,
  ControlOutlined,
  DashboardOutlined,
  WalletOutlined,
  FileTextOutlined,
  FormOutlined,
  IdcardOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  NotificationOutlined,
  ReadOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  SettingOutlined,
  SolutionOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import {
  Avatar,
  Badge,
  Button,
  Drawer,
  Dropdown,
  Grid,
  Input,
  Layout,
  Menu,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import type { MenuProps } from 'antd';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTenantAuth } from '../../shared/auth/TenantAuthContext';
import { formatBsDate } from '../../widgets';

const { Header, Sider, Content, Footer } = Layout;

const ROUTE_META: Record<string, { title: string; section: string; groupKey?: string }> = {
  '/app': { title: 'Dashboard', section: 'Workspace' },
  '/app/form-builder': { title: 'Profile & Form Builder', section: 'Admissions & People', groupKey: 'admissions-people' },
  '/app/module/admissions': { title: 'Admissions', section: 'Admissions & People', groupKey: 'admissions-people' },
  '/app/module/students': { title: 'Students', section: 'Admissions & People', groupKey: 'admissions-people' },
  '/app/module/instructors': { title: 'Instructors', section: 'Admissions & People', groupKey: 'admissions-people' },
  '/app/module/staff': { title: 'Non-Teaching Staff', section: 'Admissions & People', groupKey: 'admissions-people' },
  '/app/id-cards': { title: 'ID Card Generator', section: 'ID Cards', groupKey: 'id-cards' },
  '/app/id-cards/settings': { title: 'ID Card Settings', section: 'ID Cards', groupKey: 'id-cards' },
  '/app/certificates': { title: 'Issued Certificates', section: 'Certificates', groupKey: 'certificates' },
  '/app/certificates/issuance': { title: 'Certificate Issuance', section: 'Certificates', groupKey: 'certificates' },
  '/app/certificates/settings': { title: 'Certificate Settings', section: 'Certificates', groupKey: 'certificates' },
  '/app/module/programs': { title: 'Programs / Courses', section: 'Academic', groupKey: 'academic' },
  '/app/module/academic-sessions': { title: 'Academic Years', section: 'Academic', groupKey: 'academic' },
  '/app/module/semesters': { title: 'Semesters & Phases', section: 'Academic', groupKey: 'academic' },
  '/app/module/courses': { title: 'Curriculum & Subjects', section: 'Academic', groupKey: 'academic' },
  '/app/module/intakes': { title: 'Intakes', section: 'Academic', groupKey: 'academic' },
  '/app/module/batches': { title: 'Batches', section: 'Academic', groupKey: 'academic' },
  '/app/module/shifts': { title: 'Shifts & Student Groups', section: 'Academic', groupKey: 'academic' },
  '/app/module/sections': { title: 'Shifts & Groups', section: 'Academic', groupKey: 'academic' },
  '/app/module/attendance': { title: 'Students Attendance', section: 'Attendance', groupKey: 'attendance' },
  '/app/module/attendance/students': { title: 'Students Attendance', section: 'Attendance', groupKey: 'attendance' },
  '/app/module/attendance/teachers': { title: 'Instructors Attendance', section: 'Attendance', groupKey: 'attendance' },
  '/app/module/attendance/staff': { title: 'Non-Teaching Staff Attendance', section: 'Attendance', groupKey: 'attendance' },
  '/app/module/attendance/reports': { title: 'Attendance Reports', section: 'Attendance', groupKey: 'attendance' },
  '/app/module/attendance/settings': { title: 'Attendance Settings', section: 'Attendance', groupKey: 'attendance' },
  '/app/module/exams': { title: 'Exams (Master)', section: 'Examinations', groupKey: 'examinations' },
  '/app/module/exam-offerings': { title: 'Exam Offerings & Dates', section: 'Examinations', groupKey: 'examinations' },
  '/app/module/exam-marks-setup': { title: 'Marks Setup', section: 'Examinations', groupKey: 'examinations' },
  '/app/module/exam-marks': { title: 'Marks & Grade Sheets', section: 'Examinations', groupKey: 'examinations' },
  '/app/module/exam-mark-slips': { title: 'Mark Slips', section: 'Examinations', groupKey: 'examinations' },
  '/app/module/exam-mark-ledger': { title: 'Mark Ledger & Ranking', section: 'Examinations', groupKey: 'examinations' },
  '/app/module/exam-admit-cards': { title: 'Admit Cards & Routine', section: 'Examinations', groupKey: 'examinations' },
  '/app/module/exam-grade-sheet-settings': { title: 'Grade Sheet Settings', section: 'Examinations', groupKey: 'examinations' },
  '/app/module/assessment-schemes': { title: 'Assessment Schemes', section: 'Examinations', groupKey: 'examinations' },
  '/app/module/grading-schemes': { title: 'Grading Schemes', section: 'Examinations', groupKey: 'examinations' },
  '/app/module/grading-scales': { title: 'Nepal Grading Scales', section: 'Examinations', groupKey: 'examinations' },
  '/app/module/fees': { title: 'Fees & Structures', section: 'Finance & Fees', groupKey: 'finance-ops' },
  '/app/module/scholarships': { title: 'Student Fees & Aid', section: 'Finance & Fees', groupKey: 'finance-ops' },
  '/app/module/reports': { title: 'Reports & Analytics', section: 'Reports' },
  '/app/module/notices': { title: 'Notices', section: 'Communication' },
  '/app/module/library': { title: 'Library', section: 'Library' },
  '/app/branches': { title: 'Branches', section: 'Institution Setup', groupKey: 'setup' },
  '/app/roles': { title: 'Roles & Users', section: 'Institution Setup', groupKey: 'setup' },
  '/app/settings': { title: 'Settings & Types', section: 'Institution Setup', groupKey: 'setup' },
  '/app/audit-logs': { title: 'Audit Logs', section: 'Institution Setup', groupKey: 'setup' },
};

export const TenantAppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [quickJump, setQuickJump] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const { institution, user, branches, activeBranchId, setActiveBranchId, logout } = useTenantAuth();

  const currentMeta = useMemo(
    () => ROUTE_META[location.pathname] ?? { title: 'School Workspace', section: 'Portal' },
    [location.pathname]
  );

  const [openKeys, setOpenKeys] = useState<string[]>(() =>
    currentMeta.groupKey ? [currentMeta.groupKey] : []
  );

  useEffect(() => {
    if (!collapsed && currentMeta.groupKey) {
      setOpenKeys((prev) =>
        prev.includes(currentMeta.groupKey!) ? prev : [currentMeta.groupKey!]
      );
    }
  }, [currentMeta.groupKey, collapsed]);

  const handleQuickJump = (value: string) => {
    const query = value.trim().toLowerCase();
    if (!query) return;
    const match = Object.entries(ROUTE_META).find(
      ([, meta]) =>
        meta.title.toLowerCase().includes(query) || meta.section.toLowerCase().includes(query)
    );
    if (match) {
      navigate(match[0]);
      setQuickJump('');
    }
  };

  const menuItems: MenuProps['items'] = [
    {
      key: '/app',
      icon: <DashboardOutlined />,
      label: 'Dashboard',
    },
    {
      key: 'academic',
      icon: <BookOutlined />,
      label: 'Academic',
      children: [
        { key: '/app/module/academic-sessions', icon: <CalendarOutlined />, label: 'Academic Years' },
        { key: '/app/module/programs', icon: <BankOutlined />, label: 'Programs / Courses' },
        { key: '/app/module/semesters', icon: <ControlOutlined />, label: 'Semesters & Phases' },
        { key: '/app/module/courses', icon: <BookOutlined />, label: 'Curriculum & Subjects' },
        { key: '/app/module/intakes', icon: <CalendarOutlined />, label: 'Intakes' },
        { key: '/app/module/batches', icon: <TeamOutlined />, label: 'Batches' },
        { key: '/app/module/shifts', icon: <ApartmentOutlined />, label: 'Shifts & Groups' },
        { key: '/app/module/sections', icon: <BranchesOutlined />, label: 'Shifts & Groups' },
      ],
    },
    {
      key: 'attendance',
      icon: <CalendarOutlined />,
      label: 'Attendance',
      children: [
        { key: '/app/module/attendance/students', label: 'Students Attendance' },
        { key: '/app/module/attendance/teachers', label: 'Instructors Attendance' },
        { key: '/app/module/attendance/staff', label: 'Non-Teaching Staff' },
        { key: '/app/module/attendance/reports', label: 'Attendance Reports' },
        { key: '/app/module/attendance/settings', label: 'Attendance Settings' },
      ],
    },
    {
      key: 'admissions-people',
      icon: <SolutionOutlined />,
      label: 'Admissions & People',
      children: [
        { key: '/app/module/admissions', icon: <SolutionOutlined />, label: 'Admissions' },
        { key: '/app/module/students', icon: <UserOutlined />, label: 'Students' },
        { key: '/app/module/instructors', icon: <TeamOutlined />, label: 'Instructors' },
        { key: '/app/module/staff', icon: <TeamOutlined />, label: 'Non-Teaching Staff' },
        { key: '/app/form-builder', icon: <FormOutlined />, label: 'Profile & Form Builder' },
      ],
    },
    {
      key: 'id-cards',
      icon: <IdcardOutlined />,
      label: 'ID Cards',
      children: [
        { key: '/app/id-cards', icon: <IdcardOutlined />, label: 'ID Card Generator' },
        { key: '/app/id-cards/settings', icon: <SettingOutlined />, label: 'ID Card Settings' },
      ],
    },
    {
      key: 'certificates',
      icon: <SafetyCertificateOutlined />,
      label: 'Certificates',
      children: [
        { key: '/app/certificates', icon: <SafetyCertificateOutlined />, label: 'Issued Certificates' },
        { key: '/app/certificates/issuance', icon: <AuditOutlined />, label: 'Certificate Issuance' },
        { key: '/app/certificates/settings', icon: <SettingOutlined />, label: 'Certificate Settings' },
      ],
    },
    {
      key: 'examinations',
      icon: <FileTextOutlined />,
      label: 'Examinations',
      children: [
        { key: '/app/module/exams', icon: <FileTextOutlined />, label: 'Exams (Master)' },
        { key: '/app/module/exam-offerings', icon: <CalendarOutlined />, label: 'Exam Offerings & Dates' },
        { key: '/app/module/exam-marks-setup', icon: <SettingOutlined />, label: 'Marks Setup' },
        { key: '/app/module/exam-marks', icon: <FormOutlined />, label: 'Marks & Grade Sheets' },
        { key: '/app/module/exam-mark-slips', icon: <FileTextOutlined />, label: 'Mark Slips' },
        { key: '/app/module/exam-mark-ledger', icon: <BarChartOutlined />, label: 'Mark Ledger' },
        { key: '/app/module/exam-admit-cards', icon: <IdcardOutlined />, label: 'Admit Cards & Routine' },
        { key: '/app/module/exam-grade-sheet-settings', icon: <SettingOutlined />, label: 'Grade Sheet Settings' },
        { key: '/app/module/assessment-schemes', icon: <ControlOutlined />, label: 'Assessment Schemes' },
        { key: '/app/module/grading-schemes', icon: <ControlOutlined />, label: 'Grading Schemes' },
        { key: '/app/module/grading-scales', icon: <ControlOutlined />, label: 'Nepal Grading Scales' },
      ],
    },
    {
      key: 'finance-ops',
      icon: <WalletOutlined />,
      label: 'Finance & Fees',
      children: [
        { key: '/app/module/fees', icon: <WalletOutlined />, label: 'Fees & Structures' },
        { key: '/app/module/scholarships', icon: <WalletOutlined />, label: 'Student Fees & Aid' },
      ],
    },
    {
      key: '/app/module/reports',
      icon: <BarChartOutlined />,
      label: 'Reports & Analytics',
    },
    {
      key: '/app/module/notices',
      icon: <NotificationOutlined />,
      label: 'Notices',
    },
    {
      key: '/app/module/library',
      icon: <ReadOutlined />,
      label: 'Library',
    },
    {
      key: 'setup',
      icon: <SettingOutlined />,
      label: 'Institution Setup',
      children: [
        { key: '/app/branches', icon: <BranchesOutlined />, label: 'Branches' },
        { key: '/app/roles', icon: <TeamOutlined />, label: 'Roles & Users' },
        { key: '/app/settings', icon: <SettingOutlined />, label: 'Settings & Types' },
        { key: '/app/audit-logs', icon: <AuditOutlined />, label: 'Audit Logs' },
      ],
    },
  ];

  const sidebarMenu = (
    <div style={{ padding: '10px 6px 24px' }}>
      <Menu
        className="esk-sidebar-menu"
        theme="light"
        mode="inline"
        selectedKeys={[location.pathname]}
        openKeys={!isMobile && collapsed ? [] : openKeys}
        onOpenChange={(keys) => setOpenKeys(keys)}
        items={menuItems}
        onClick={({ key }) => {
          if (key.startsWith('/')) {
            navigate(key);
            if (isMobile) setMobileDrawerOpen(false);
          }
        }}
      />
    </div>
  );

  return (
    <Layout style={{ minHeight: '100vh', background: '#F4F7FC' }}>
      {isMobile ? (
        <Drawer
          placement="left"
          open={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          width={260}
          styles={{ body: { padding: 0 } }}
          title={
            <img
              src="/assets/logo.png"
              alt="BBLearn+"
              style={{ height: 28, objectFit: 'contain' }}
            />
          }
        >
          {sidebarMenu}
        </Drawer>
      ) : (
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          trigger={null}
          width={250}
          collapsedWidth={76}
          theme="light"
          style={{
            background: '#ffffff',
            borderRight: '1px solid #E6ECF8',
            position: 'fixed',
            left: 0,
            top: 0,
            bottom: 0,
            height: '100vh',
            overflowY: 'auto',
            overflowX: 'hidden',
            zIndex: 100,
          }}
        >
          <div
            style={{
              height: 68,
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'flex-start',
              padding: collapsed ? '0 12px' : '0 20px',
              borderBottom: '1px solid #f7f8fb',
            }}
          >
            <img
              src={collapsed ? '/assets/fav.png' : '/assets/logo.png'}
              alt="BBLearn+"
              style={{ height: collapsed ? 28 : 34, objectFit: 'contain' }}
            />
          </div>

          {sidebarMenu}
        </Sider>
      )}

      <Layout
        style={{
          background: 'transparent',
          minWidth: 0,
          marginLeft: isMobile ? 0 : collapsed ? 76 : 250,
          transition: 'margin-left 0.2s',
        }}
      >
        <Header
          style={{
            height: 70,
            padding: isMobile ? '0 12px' : '0 28px',
            background: '#ffffff',
            borderBottom: 'none',
            boxShadow: '0 2px 14px rgba(2, 29, 110, 0.05)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            position: 'sticky',
            top: 0,
            zIndex: 90,
            overflow: 'hidden',
          }}
        >
          <Space size={isMobile ? 8 : 12} align="center" style={{ lineHeight: 'normal', minWidth: 0 }}>
            <Button
              type="text"
              icon={isMobile ? <MenuUnfoldOutlined /> : collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => (isMobile ? setMobileDrawerOpen(true) : setCollapsed(!collapsed))}
              style={{
                color: '#021D6E',
                fontSize: 16,
                height: 38,
                width: 38,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            />
            {!isMobile && (
              <Input
                className="esk-header-search"
                prefix={<SearchOutlined style={{ color: '#64748B' }} />}
                placeholder="Jump to module..."
                value={quickJump}
                onChange={(e) => setQuickJump(e.target.value)}
                onPressEnter={() => handleQuickJump(quickJump)}
                style={{ width: 210, height: 34 }}
                allowClear
              />
            )}
            {branches.length > 0 && (
              <Select
                style={{ width: isMobile ? 135 : 215, height: 34 }}
                value={activeBranchId ?? undefined}
                onChange={setActiveBranchId}
                options={branches.map((b) => ({
                  value: b.id,
                  label: `${b.code} — ${b.name}`,
                }))}
              />
            )}
          </Space>

          <Space size={isMobile ? 8 : 16} align="center" style={{ lineHeight: 'normal', flexShrink: 0 }}>
            {!isMobile && (
              <Tag
                style={{
                  borderRadius: 8,
                  margin: 0,
                  background: '#EEF3FF',
                  color: '#032DA1',
                  border: '1px solid #D5DFF2',
                  fontWeight: 600,
                  padding: '3px 10px',
                }}
                icon={<CalendarOutlined />}
              >
                {formatBsDate(new Date(), false)} BS
              </Tag>
            )}

            <Badge count={0} showZero={false} color="#032DA1">
              <Button
                type="text"
                shape="circle"
                icon={<BellOutlined style={{ fontSize: 18, color: '#021D6E' }} />}
                onClick={() => navigate('/app/module/notices')}
                title="View Notices"
              />
            </Badge>

            <Dropdown
              menu={{
                items: [
                  {
                    key: 'logout',
                    icon: <LogoutOutlined />,
                    label: 'Sign out',
                    onClick: () => logout(),
                  },
                ],
              }}
            >
              <Space style={{ cursor: 'pointer', maxWidth: isMobile ? 40 : 210 }}>
                <Avatar
                  size={34}
                  icon={<UserOutlined />}
                  style={{ backgroundColor: '#032DA1', flexShrink: 0 }}
                />
                {!isMobile && (
                  <div style={{ lineHeight: 1.2, minWidth: 0, maxWidth: 155 }}>
                    <Typography.Text
                      strong
                      ellipsis
                      style={{ display: 'block', fontSize: 13, color: '#021D6E', whiteSpace: 'nowrap' }}
                    >
                      {user?.name}
                    </Typography.Text>
                    <Typography.Text
                      ellipsis
                      style={{ display: 'block', fontSize: 11, color: '#6b6b85', whiteSpace: 'nowrap' }}
                    >
                      {(user?.role || '').replace(/_/g, ' ')}
                    </Typography.Text>
                  </div>
                )}
              </Space>
            </Dropdown>
          </Space>
        </Header>

        <Content style={{ flex: 1, padding: isMobile ? '14px 12px 20px' : '24px 28px 24px', maxWidth: 1440, width: '100%', margin: '0 auto' }}>
          <div className="esk-breadcrumb-row">
            <h1 className="esk-breadcrumb-title">{currentMeta.title}</h1>
            <div className="esk-breadcrumb-trail">
              <span className="esk-breadcrumb-link" onClick={() => navigate('/app')}>
                Dashboard
              </span>
              <span className="esk-breadcrumb-sep">|</span>
              <span>{currentMeta.section}</span>
              {currentMeta.title !== 'Dashboard' && (
                <>
                  <span className="esk-breadcrumb-sep">|</span>
                  <span style={{ color: '#032DA1', fontWeight: 500 }}>{currentMeta.title}</span>
                </>
              )}
            </div>
          </div>

          {children}
        </Content>

        <Footer
          style={{
            position: 'sticky',
            bottom: 0,
            zIndex: 80,
            background: 'rgba(255, 255, 255, 0.96)',
            backdropFilter: 'blur(8px)',
            borderTop: '1px solid #E6ECF8',
            height: 48,
            padding: '0 28px',
            color: '#64748B',
            fontSize: 12.5,
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>
            BBLearn+ ERP • {institution?.name} ({institution?.code})
          </span>
          <span>{formatBsDate(new Date(), false)} BS</span>
        </Footer>
      </Layout>
    </Layout>
  );
};
