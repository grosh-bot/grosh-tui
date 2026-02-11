/**
 * ServicesWidget Component
 * Displays service status
 */

import React from 'react';
import { Box, Text } from 'ink';
import { ServiceStatus, ThemeConfig } from '@grosh/types';

interface ServicesWidgetProps {
  services: ServiceStatus[];
  theme?: ThemeConfig;
}

export const ServicesWidget: React.FC<ServicesWidgetProps> = ({ services }) => {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running':
        return '✓';
      case 'stopped':
        return '✗';
      case 'error':
        return '⚠';
      default:
        return '?';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running':
        return 'green';
      case 'stopped':
        return 'gray';
      case 'error':
        return 'red';
      default:
        return 'yellow';
    }
  };

  return (
    <Box flexDirection="column" borderStyle="single" borderColor="magenta" padding={1}>
      <Text bold color="magenta" marginBottom={1}>
        ⚙️  SERVICES ({services.length})
      </Text>

      <Box flexDirection="column" gap={1}>
        {services.map((service) => (
          <Box key={service.name} flexDirection="row" justifyContent="space-between">
            <Text>
              <Text color={getStatusColor(service.status)}>
                {getStatusIcon(service.status)}
              </Text>
              {' ' + service.name}
            </Text>
            <Text color={getStatusColor(service.status)}>{service.status}</Text>
          </Box>
        ))}
      </Box>
    </Box>
  );
};
