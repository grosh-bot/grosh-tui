/**
 * ProgressBar Component
 * Simple progress bar for metrics display
 */

import React from 'react';
import { Text } from 'ink';

interface ProgressBarProps {
  value: number;
  max: number;
  width?: number;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ value, max, width = 30 }) => {
  const percentage = Math.min(Math.max(value / max, 0), 1);
  const filled = Math.round(width * percentage);
  const empty = width - filled;

  const getColor = (pct: number) => {
    if (pct >= 0.8) return 'red';
    if (pct >= 0.6) return 'yellow';
    return 'green';
  };

  const bar =
    '█'.repeat(filled) +
    '░'.repeat(empty);

  return <Text color={getColor(percentage)}>[{bar}]</Text>;
};
