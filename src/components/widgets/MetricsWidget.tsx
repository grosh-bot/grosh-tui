/**
 * MetricsWidget Component
 * Displays system metrics (CPU, Memory, Disk)
 */

import React from 'react';
import { Box, Text } from 'ink';
import { SystemMetrics, ThemeConfig } from '@grosh/types';
import { ProgressBar } from '../ProgressBar';

interface MetricsWidgetProps {
  metrics: SystemMetrics;
  theme?: ThemeConfig;
}

export const MetricsWidget: React.FC<MetricsWidgetProps> = ({ metrics, theme }) => {
  const getColor = (value: number) => {
    if (value >= 80) return 'red';
    if (value >= 60) return 'yellow';
    return 'green';
  };

  const hours = Math.floor(metrics.uptime / 3600);
  const minutes = Math.floor((metrics.uptime % 3600) / 60);

  return (
    <Box flexDirection="column" borderStyle="single" borderColor="blue" padding={1}>
      <Text bold color="cyan" marginBottom={1}>
        📊 SYSTEM METRICS
      </Text>

      <Box flexDirection="column" gap={1}>
        {/* CPU */}
        <Box flexDirection="row" justifyContent="space-between">
          <Text>CPU Usage</Text>
          <Text color={getColor(metrics.cpu)}>{metrics.cpu.toFixed(1)}%</Text>
        </Box>
        <ProgressBar value={metrics.cpu} max={100} width={40} />

        {/* Memory */}
        <Box flexDirection="row" justifyContent="space-between" marginTop={1}>
          <Text>Memory Usage</Text>
          <Text color={getColor(metrics.memory)}>{metrics.memory.toFixed(1)}%</Text>
        </Box>
        <ProgressBar value={metrics.memory} max={100} width={40} />

        {/* Disk */}
        <Box flexDirection="row" justifyContent="space-between" marginTop={1}>
          <Text>Disk Usage</Text>
          <Text color={getColor(metrics.disk)}>{metrics.disk.toFixed(1)}%</Text>
        </Box>
        <ProgressBar value={metrics.disk} max={100} width={40} />

        {/* Uptime */}
        <Box flexDirection="row" justifyContent="space-between" marginTop={1}>
          <Text>System Uptime</Text>
          <Text color="green">
            {hours}h {minutes}m
          </Text>
        </Box>
      </Box>
    </Box>
  );
};
