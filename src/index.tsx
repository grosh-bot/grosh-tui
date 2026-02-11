/**
 * Grosh TUI - Main Entry Point
 * Reusable terminal UI component library
 */

import React from 'react';
import { render } from 'ink';
import { TUIComponentProps, TUIOptions } from '@grosh/types';
import { DashboardApp } from './components/DashboardApp';
import { createTheme } from './theme/createTheme';

export { DashboardApp } from './components/DashboardApp';
export * from './components';
export * from './renderer';
export * from './theme';

/**
 * Launch the Grosh TUI with given options
 */
export async function launchTUI(props: TUIComponentProps): Promise<void> {
  const theme = props.theme || createTheme('cyberpunk');

  const app = render(
    <DashboardApp
      data={props.data}
      theme={theme}
      layout={props.layout}
      onAlert={props.onAlert}
      onRefresh={props.onRefresh}
    />
  );

  return app.waitUntilExit();
}

/**
 * Create TUI options
 */
export function createTUIOptions(overrides?: Partial<TUIOptions>): TUIOptions {
  return {
    updateInterval: 1000,
    refreshOnFocus: true,
    ...overrides,
  };
}

// For Bun direct execution
if (import.meta.main) {
  console.log('Grosh TUI v0.1.0 - Ready for integration');
  console.log('Usage: import { launchTUI } from "@grosh/tui"');
}
