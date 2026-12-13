import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Col, Input, Row, Select, Space, Table, Tabs, Tag, Typography } from 'antd';
import { apiClient } from '../../shared/api/client';
import { AnimatedCard, AnimatedPage, ColumnBarInfographic, DistributionInfographic } from '../../widgets';

export const RegionsPage: React.FC = () => {
  const [provinceFilter, setProvinceFilter] = useState<number | undefined>();
  const [districtFilter, setDistrictFilter] = useState<number | undefined>();
  const [typeFilter, setTypeFilter] = useState<string | undefined>();
  const [search, setSearch] = useState('');
  const [muniPage, setMuniPage] = useState(1);

  const provincesQuery = useQuery({
    queryKey: ['provinces'],
    queryFn: async () => (await apiClient.get<{ data: any[] }>('/regions/provinces')).data.data,
  });

  const districtsQuery = useQuery({
    queryKey: ['districts', provinceFilter, search],
    queryFn: async () =>
      (
        await apiClient.get<{ data: any[] }>('/regions/districts', {
          params: { province_id: provinceFilter, search: search || undefined },
        })
      ).data.data,
  });

  const municipalitiesQuery = useQuery({
    queryKey: ['municipalities', provinceFilter, districtFilter, typeFilter, search, muniPage],
    queryFn: async () =>
      (
        await apiClient.get('/regions/municipalities', {
          params: {
            province_id: provinceFilter,
            district_id: districtFilter,
            type: typeFilter,
            search: search || undefined,
            page: muniPage,
            per_page: 20,
          },
        })
      ).data,
  });

  return (
    <AnimatedPage>
      <div style={{ marginBottom: 16 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Nepal Administrative Regions (Master DB)
        </Typography.Title>
        <Typography.Text type="secondary">
          Replicated from mero_kagaz: 7 Provinces, 77 Districts, and 753 Local Levels.
        </Typography.Text>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={12}>
          <ColumnBarInfographic
            title="Districts per Province"
            subtitle="77 Districts distributed across 7 Provinces"
            items={(provincesQuery.data || []).map((p: any, idx: number) => ({
              label: `P${p.number}`,
              value: p.districts_count ?? 0,
              color: ['#032DA1', '#0E7490', '#12B76A', '#7C3AED', '#F79009', '#2E90FA', '#1D4ED8'][idx % 7],
              hint: `${p.name}: ${p.districts_count ?? 0} districts`,
            }))}
          />
        </Col>
        <Col xs={24} lg={12}>
          <DistributionInfographic
            title="Nepal Local Levels (753 Total)"
            subtitle="Metropolitan, Sub-Metropolitan, Municipalities & Rural Municipalities"
            segments={[
              { label: 'Metropolitan', count: 6, color: '#032DA1' },
              { label: 'Sub-Metropolitan', count: 11, color: '#0E7490' },
              { label: 'Municipality', count: 276, color: '#12B76A' },
              { label: 'Rural Municipality', count: 460, color: '#7C3AED' },
            ]}
          />
        </Col>
      </Row>

      <AnimatedCard>
        <Space wrap style={{ marginBottom: 16 }}>
          <Input.Search
            allowClear
            placeholder="Search English or Nepali name..."
            style={{ width: 260 }}
            onSearch={(val) => {
              setSearch(val);
              setMuniPage(1);
            }}
          />
          <Select
            allowClear
            placeholder="Filter by Province"
            style={{ width: 200 }}
            value={provinceFilter}
            onChange={(val) => {
              setProvinceFilter(val);
              setDistrictFilter(undefined);
              setMuniPage(1);
            }}
            options={(provincesQuery.data || []).map((p) => ({
              value: p.id,
              label: `${p.number}. ${p.name}`,
            }))}
          />
          <Select
            allowClear
            placeholder="Filter by District"
            style={{ width: 200 }}
            value={districtFilter}
            onChange={(val) => {
              setDistrictFilter(val);
              setMuniPage(1);
            }}
            options={(districtsQuery.data || []).map((d) => ({
              value: d.id,
              label: d.name,
            }))}
          />
          <Select
            allowClear
            placeholder="Local Level Type"
            style={{ width: 190 }}
            value={typeFilter}
            onChange={(val) => {
              setTypeFilter(val);
              setMuniPage(1);
            }}
            options={[
              { value: 'metropolitan', label: 'Metropolitan' },
              { value: 'sub_metropolitan', label: 'Sub-Metropolitan' },
              { value: 'municipality', label: 'Municipality' },
              { value: 'rural_municipality', label: 'Rural Municipality' },
            ]}
          />
        </Space>

        <Tabs
          items={[
            {
              key: 'provinces',
              label: `Provinces (${provincesQuery.data?.length ?? 7})`,
              children: (
                <Table
                  rowKey="id"
                  loading={provincesQuery.isLoading}
                  dataSource={provincesQuery.data || []}
                  pagination={false}
                  columns={[
                    { title: '#', dataIndex: 'number', width: 60 },
                    { title: 'Code', dataIndex: 'code', render: (v) => <Tag>{v}</Tag> },
                    { title: 'Name', dataIndex: 'name' },
                    { title: 'Nepali Name', dataIndex: 'name_np' },
                    { title: 'Capital', dataIndex: 'capital' },
                    { title: 'Districts', dataIndex: 'districts_count' },
                  ]}
                />
              ),
            },
            {
              key: 'districts',
              label: `Districts (${districtsQuery.data?.length ?? 77})`,
              children: (
                <Table
                  rowKey="id"
                  loading={districtsQuery.isLoading}
                  dataSource={districtsQuery.data || []}
                  pagination={{ pageSize: 20 }}
                  columns={[
                    { title: 'Name', dataIndex: 'name' },
                    { title: 'Nepali Name', dataIndex: 'name_np' },
                    { title: 'Province', render: (_, r) => r.province?.name },
                    { title: 'Headquarter', dataIndex: 'headquarter' },
                    { title: 'Municipalities', dataIndex: 'municipalities_count' },
                  ]}
                />
              ),
            },
            {
              key: 'municipalities',
              label: `Municipalities (${municipalitiesQuery.data?.total ?? 753})`,
              children: (
                <Table
                  rowKey="id"
                  loading={municipalitiesQuery.isLoading}
                  dataSource={municipalitiesQuery.data?.data || []}
                  pagination={{
                    current: muniPage,
                    pageSize: 20,
                    total: municipalitiesQuery.data?.total || 0,
                    onChange: (p) => setMuniPage(p),
                  }}
                  columns={[
                    { title: 'Name', dataIndex: 'name' },
                    { title: 'Nepali Name', dataIndex: 'name_np' },
                    {
                      title: 'Type',
                      dataIndex: 'type',
                      render: (t: string) => <Tag color="blue">{t.replace('_', ' ')}</Tag>,
                    },
                    { title: 'Wards', dataIndex: 'total_wards', width: 80 },
                    { title: 'District', render: (_, r: any) => r.district?.name },
                    { title: 'Province', render: (_, r: any) => r.district?.province?.name },
                  ]}
                />
              ),
            },
          ]}
        />
      </AnimatedCard>
    </AnimatedPage>
  );
};
