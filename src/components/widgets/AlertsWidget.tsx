/**
 * AlertsWidget Component
 * Displays alerts
 */

import React from 'react';
import { Box, Text } from 'ink';
import { Alert, ThemeConfig } from '@grosh/types';

interface AlertsWidgetProps {
  alerts: Alert[];
  theme?: ThemeConfig;
}

export const AlertsWidget: React.FC<AlertsWidgetProps> = ({ alerts }) => {
  const getAlertIcon = (level: string) => {
    switch (level) {
      case 'info':
        return 'ℹ';
      case 'warn':
        return '⚠';
      case 'error':
        return '✗';
      case 'critical':
        return '⛔';
      default:
        return '•';
    }
  };

  const getAlertColor = (level: string) => {
    switch (level) {
      case 'info':
        return 'blue';
      case 'warn':
        return 'yellow';
      case 'error':
        return 'red';
      case 'critical':
        return 'red';
      default:
        return 'gray';
    }
  };

  return (
    <Box flexDirection="column" borderStyle="single" borderColor="red" padding={1}>
      <Text bold color="red" marginBottom={1}>
        🔔 ALERTS ({alerts.length})
      </Text>

      <Box flexDirection="column" gap={1}>
        {alerts.slice(0, 5).map((alert) => (
          <Box key={alert.id} flexDirection="row" gap={1}>
            <Text color={getAlertColor(alert.level)}>{getAlertIcon(alert.level)}</Text>
            <Text>{alert.message.substring(0, 60)}</Text>
          </Box>
        ))}
        {alerts.length > 5 && <Text color="gray">... and {alerts.length - 5} more</Text>}
      </Box>
    </Box>
  );
};
