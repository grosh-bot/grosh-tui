/**
 * DashboardApp Component
 * Main dashboard component - renders metrics, services, alerts
 */

import React, { useState, useEffect } from 'react';
import { Box, Text } from 'ink';
import { TUIComponentProps, ThemeConfig } from '@grosh/types';
import { MetricsWidget } from './widgets/MetricsWidget';
import { ServicesWidget } from './widgets/ServicesWidget';
import { AlertsWidget } from './widgets/AlertsWidget';

export const DashboardApp: React.FC<TUIComponentProps> = ({
  data,
  theme,
  layout,
  onAlert,
  onRefresh,
}) => {
  const [refreshing, setRefreshing] = useState(false);

  // Handle refresh
  const handleRefresh = () => {
    setRefreshing(true);
    if (onRefresh) {
      onRefresh();
    }
    setTimeout(() => setRefreshing(false), 200);
  };

  return (
    <Box flexDirection="column" padding={1} borderStyle="round" borderColor="cyan">
      {/* Header */}
      <Box marginBottom={1}>
        <Text bold color="green">
          ▓▓▓ GROSH TUI v0.1.0 {refreshing && '⟳'}
        </Text>
        <Text color="gray" marginLeft={2}>
          CPU: {data.metrics.cpu.toFixed(1)}% | MEM: {data.metrics.memory.toFixed(1)}% | DISK:{' '}
          {data.metrics.disk.toFixed(1)}%
        </Text>
      </Box>

      {/* Main Content */}
      <Box flexDirection="column" gap={1}>
        {/* Metrics */}
        <MetricsWidget metrics={data.metrics} theme={theme} />

        {/* Services */}
        {data.services.length > 0 && <ServicesWidget services={data.services} theme={theme} />}

        {/* Alerts */}
        {data.alerts.length > 0 && <AlertsWidget alerts={data.alerts} theme={theme} />}
      </Box>

      {/* Footer */}
      <Box marginTop={1}>
        <Text color="gray" fontSize={10}>
          Press R to refresh • Q to quit
        </Text>
      </Box>
    </Box>
  );
};
