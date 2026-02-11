# 🎮 Grosh TUI - Terminal UI Component Library

Reusable cyberpunk terminal dashboard component library built with React + Ink.

## Features

- 🎨 **Themeable**: Multiple color schemes (cyberpunk, dark, light, hacker, neon)
- ⚛️ **React-based**: Component-driven architecture
- 📊 **Widgets**: Metrics, services, alerts, and custom widgets
- 🎯 **Type-safe**: Full TypeScript support
- 📦 **Publishable**: Ready for npm distribution
- ⚡ **Fast**: Bun runtime optimized

## Installation

```bash
# From workspace
npm install @grosh/tui

# Or with yarn/pnpm
yarn add @grosh/tui
pnpm add @grosh/tui
```

## Quick Start

```typescript
import { launchTUI } from '@grosh/tui';
import { createTheme } from '@grosh/tui/theme';

const dashboard = await launchTUI({
  data: {
    metrics: {
      cpu: 45.2,
      memory: 62.1,
      disk: 38.9,
      uptime: 86400,
      timestamp: Date.now(),
    },
    services: [
      { name: 'api-server', status: 'running' },
      { name: 'database', status: 'running' },
    ],
    alerts: [],
  },
  theme: createTheme('cyberpunk'),
  onRefresh: async () => {
    // Fetch fresh data
  },
});
```

## Components

### DashboardApp
Main dashboard container

```typescript
<DashboardApp
  data={dashboardData}
  theme={theme}
  layout={layout}
  onAlert={handleAlert}
  onRefresh={handleRefresh}
/>
```

### MetricsWidget
Display system metrics

```typescript
<MetricsWidget metrics={systemMetrics} theme={theme} />
```

### ServicesWidget
Display service status

```typescript
<ServicesWidget services={services} theme={theme} />
```

### AlertsWidget
Display system alerts

```typescript
<AlertsWidget alerts={alerts} theme={theme} />
```

## Themes

Available themes:
- `cyberpunk` - Default, bright green + cyan
- `dark` - Dark background with soft colors
- `light` - Light background with dark text
- `hacker` - Classic green-on-black
- `neon` - Vibrant neon colors

```typescript
import { createTheme, extendTheme, listThemes } from '@grosh/tui/theme';

// Use built-in theme
const theme = createTheme('dark');

// Extend a theme
const customTheme = extendTheme('cyberpunk', {
  colors: {
    primary: '#ffff00',
  },
});

// List available themes
console.log(listThemes());
```

## Development

```bash
# Install dependencies
bun install

# Dev mode with hot reload
bun run dev

# Build for production
bun run build

# Type checking
bun run typecheck

# Run tests
bun run test
```

## Architecture

```
src/
├── index.tsx              # Main entry point
├── components/
│   ├── DashboardApp.tsx   # Main dashboard
│   ├── widgets/           # Individual widgets
│   ├── ProgressBar.tsx    # Shared components
│   └── index.ts           # Exports
├── theme/
│   ├── createTheme.ts     # Theme system
│   └── index.ts           # Exports
└── renderer/
    └── index.ts           # Rendering logic
```

## Publishing

```bash
# Build
npm run build

# Publish to npm
npm publish

# Or use workspace command
npm publish -w @grosh/tui
```

## Type Safety

All types are exported from `@grosh/types`:

```typescript
import {
  DashboardData,
  SystemMetrics,
  ServiceStatus,
  Alert,
  ThemeConfig,
} from '@grosh/types';
```

## Integration with Mission Control

Mission Control uses grosh-tui for rendering:

```typescript
import { MissionControl } from '@grosh/mission-control';

const mc = new MissionControl(config);
await mc.start(); // Launches grosh-tui with config
```

## License

MIT
