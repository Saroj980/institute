import React from 'react';
import { Popconfirm } from 'antd';

interface ConfirmActionWidgetProps {
  title: string;
  description: string;
  okText?: string;
  onConfirm: () => void;
  children: React.ReactNode;
}

export const ConfirmActionWidget: React.FC<ConfirmActionWidgetProps> = ({
  title,
  description,
  okText = 'Confirm',
  onConfirm,
  children,
}) => (
  <Popconfirm title={title} description={description} okText={okText} onConfirm={onConfirm}>
    {children}
  </Popconfirm>
);
