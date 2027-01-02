import React, { useMemo, useState } from 'react';
import {
  AppstoreOutlined,
  AuditOutlined,
  BankOutlined,
  BellOutlined,
  CalendarOutlined,
  ClusterOutlined,
  ControlOutlined,
  CreditCardOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  EnvironmentOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SearchOutlined,
  SettingOutlined,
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
  Space,
  Tag,
  Typography,
} from 'antd';
import type { MenuProps } from 'antd';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../shared/auth/AuthContext';
import { formatBsDate } from '../widgets';

const { Header, Sider, Content, Footer } = Layout;

const ROUTE_META: Record<string, { title: string; section: string }> = {
  '/super-admin': { title: 'Dashboard', section: 'Overview' },
  '/super-admin/institutions': { title: 'Institutions', section: 'Tenants & Databases' },
  '/super-admin/institution-types': { title: 'Institution Types', section: 'Tenants & Databases' },
  '/super-admin/databases': { title: 'Tenant Databases', section: 'Tenants & Databases' },
  '/super-admin/modules': { title: 'Modules & Plans', section: 'Modules & Billing' },
  '/super-admin/subscriptions': { title: 'Subscriptions', section: 'Modules & Billing' },
  '/super-admin/users': { title: 'Platform Users', section: 'Platform & Ops' },
  '/super-admin/regions': { title: 'Admin Regions', section: 'Platform & Ops' },
  '/super-admin/system': { title: 'System Controls', section: 'Platform & Ops' },
  '/super-admin/settings': { title: 'Platform Settings', section: 'Platform & Ops' },
  '/super-admin/logs': { title: 'Logs & Activity', section: 'Platform & Ops' },
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [quickJump, setQuickJump] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const { user, logout } = useAuth();

  const currentMeta = useMemo(
    () => ROUTE_META[location.pathname] ?? { title: 'Super Admin', section: 'Platform' },
    [location.pathname]
  );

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
      type: 'group',
      label: collapsed ? null : 'DASHBOARD',
      children: [
        { key: '/super-admin', icon: <DashboardOutlined />, label: 'Dashboard' },
      ],
    },
    {
      type: 'group',
      label: collapsed ? null : 'TENANTS & DATABASES',
      children: [
        { key: '/super-admin/institutions', icon: <BankOutlined />, label: 'Institutions' },
        { key: '/super-admin/institution-types', icon: <ClusterOutlined />, label: 'Institution Types' },
        { key: '/super-admin/databases', icon: <DatabaseOutlined />, label: 'Tenant Databases' },
      ],
    },
    {
      type: 'group',
      label: collapsed ? null : 'MODULES & BILLING',
      children: [
        { key: '/super-admin/modules', icon: <AppstoreOutlined />, label: 'Modules & Plans' },
        { key: '/super-admin/subscriptions', icon: <CreditCardOutlined />, label: 'Subscriptions' },
      ],
    },
    {
      type: 'group',
      label: collapsed ? null : 'PLATFORM & OPS',
      children: [
        { key: '/super-admin/users', icon: <TeamOutlined />, label: 'Platform Users' },
        { key: '/super-admin/regions', icon: <EnvironmentOutlined />, label: 'Admin Regions' },
        { key: '/super-admin/system', icon: <ControlOutlined />, label: 'System Controls' },
        { key: '/super-admin/settings', icon: <SettingOutlined />, label: 'Platform Settings' },
        { key: '/super-admin/logs', icon: <AuditOutlined />, label: 'Logs & Activity' },
      ],
    },
  ];

  const sidebarMenu = (
    <div style={{ padding: '8px 6px 24px' }}>
      <Menu
        className="esk-sidebar-menu"
        theme="light"
        mode="inline"
        selectedKeys={[location.pathname]}
        items={menuItems}
        onClick={({ key }) => {
          navigate(key);
          if (isMobile) setMobileDrawerOpen(false);
        }}
      />
    </div>
  );

  return (
    <Layout style={{ minHeight: '100vh', background: '#f3f5fa' }}>
      {isMobile ? (
        <Drawer
          placement="left"
          open={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          width={255}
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
          width={245}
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
          background: '#f7f8fb',
          minWidth: 0,
          marginLeft: isMobile ? 0 : collapsed ? 76 : 245,
          transition: 'margin-left 0.2s',
        }}
      >
        <Header
          style={{
            height: 70,
            padding: isMobile ? '0 12px' : '0 28px',
            background: '#ffffff',
            borderBottom: 'none',
            boxShadow: '0 2px 14px rgba(36, 22, 101, 0.04)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            position: 'sticky',
            top: 0,
            zIndex: 20,
            overflow: 'hidden',
          }}
        >
          <Space size={isMobile ? 8 : 14} style={{ minWidth: 0 }}>
            <Button
              type="text"
              icon={isMobile ? <MenuUnfoldOutlined /> : collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => (isMobile ? setMobileDrawerOpen(true) : setCollapsed(!collapsed))}
              style={{ color: '#021D6E', fontSize: 16 }}
            />
            {!isMobile && (
              <>
                <Input
                  className="esk-header-search"
                  prefix={<SearchOutlined style={{ color: '#6b6b85' }} />}
                  placeholder="Search section..."
                  value={quickJump}
                  onChange={(e) => setQuickJump(e.target.value)}
                  onPressEnter={() => handleQuickJump(quickJump)}
                  style={{ width: 237 }}
                  allowClear
                />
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
                <Button
                  size="small"
                  type="link"
                  href="/login"
                  target="_blank"
                  style={{ color: '#032DA1', fontWeight: 600 }}
                >
                  Open School Login ↗
                </Button>
              </>
            )}
          </Space>

          <Space size={isMobile ? 8 : 20} style={{ flexShrink: 0 }}>
            <Badge
              count={0}
              showZero={false}
              color="#032DA1"
            >
              <Button
                type="text"
                shape="circle"
                icon={<BellOutlined style={{ fontSize: 18, color: '#021D6E' }} />}
                onClick={() => navigate('/super-admin/logs')}
                title="View Logs & Activity"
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
                    <Typography.Text strong ellipsis style={{ display: 'block', fontSize: 13, color: '#021D6E', whiteSpace: 'nowrap' }}>
                      {user?.name}
                    </Typography.Text>
                    <Typography.Text ellipsis style={{ display: 'block', fontSize: 11, color: '#6b6b85', whiteSpace: 'nowrap' }}>
                      {user?.role?.name || 'Platform Admin'}
                    </Typography.Text>
                  </div>
                )}
              </Space>
            </Dropdown>
          </Space>
        </Header>

        <Content style={{ padding: isMobile ? '14px 12px 12px' : '24px 28px 12px', maxWidth: 1440, width: '100%', margin: '0 auto' }}>
          <div className="esk-breadcrumb-row">
            <h1 className="esk-breadcrumb-title">{currentMeta.title}</h1>
            <div className="esk-breadcrumb-trail">
              <span className="esk-breadcrumb-link" onClick={() => navigate('/super-admin')}>
                Dashboard
              </span>
              <span className="esk-breadcrumb-sep">|</span>
              <span>{currentMeta.section}</span>
              {currentMeta.title !== 'Dashboard' && (
                <>
                  <span className="esk-breadcrumb-sep">|</span>
                  <span style={{ color: '#021D6E', fontWeight: 500 }}>{currentMeta.title}</span>
                </>
              )}
            </div>
          </div>

          {children}
        </Content>

        <Footer
          style={{
            background: 'transparent',
            height: 64,
            padding: '16px 28px',
            color: '#6b6b85',
            fontSize: 13,
            maxWidth: 1440,
            width: '100%',
            margin: '0 auto',
          }}
        >
          BBLearn+ EMS Control Panel • Master DB
        </Footer>
      </Layout>
    </Layout>
  );
};
