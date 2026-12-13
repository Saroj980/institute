import type { ThemeConfig } from 'antd';

export const bblearnTheme: ThemeConfig = {
  token: {
    colorPrimary: '#032DA1',
    colorPrimaryBg: '#EEF3FF',
    colorInfo: '#032DA1',
    colorSuccess: '#12B76A',
    colorWarning: '#F79009',
    colorError: '#E3342F',
    colorTextBase: '#0F172A',
    colorText: '#334155',
    colorTextHeading: '#021D6E',
    colorTextSecondary: '#64748B',
    colorTextPlaceholder: '#94A3B8',
    colorBgLayout: '#F4F7FC',
    colorBgContainer: '#FFFFFF',
    colorBorder: '#D5DFF2',
    colorBorderSecondary: '#E6ECF8',
    fontFamily: "'Outfit', 'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontSize: 14,
    borderRadius: 8,
  },
  components: {
    Layout: {
      siderBg: '#FFFFFF',
      headerBg: '#FFFFFF',
      bodyBg: '#F4F7FC',
    },
    Card: {
      borderRadiusLG: 14,
      colorBorderSecondary: '#E6ECF8',
      headerBg: '#FFFFFF',
    },
    Menu: {
      itemSelectedBg: 'rgba(3, 45, 161, 0.08)',
      itemSelectedColor: '#032DA1',
      itemHoverBg: '#EEF3FF',
      itemHoverColor: '#032DA1',
      itemColor: '#1E293B',
    },
    Table: {
      headerBg: '#F1F5FD',
      headerColor: '#021D6E',
      borderColor: '#E2E8F5',
    },
    Descriptions: {
      labelBg: '#F4F7FD',
      titleColor: '#021D6E',
    },
    Button: {
      borderRadius: 8,
      controlHeight: 38,
    },
    Input: {
      borderRadius: 10,
      colorBorder: '#CBD5E1',
      controlHeight: 44,
    },
    Select: {
      borderRadius: 10,
      colorBorder: '#CBD5E1',
      controlHeight: 44,
    },
    InputNumber: {
      borderRadius: 10,
      colorBorder: '#CBD5E1',
      controlHeight: 44,
    },
    DatePicker: {
      borderRadius: 10,
      colorBorder: '#CBD5E1',
      controlHeight: 44,
    },
  },
};
