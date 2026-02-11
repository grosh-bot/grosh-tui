/**
 * Grosh TUI Renderer
 * Handles rendering updates and refresh logic
 */

import { DashboardData, TUIOptions, DEFAULT_UPDATE_INTERVAL } from '@grosh/types';

export interface RendererOptions {
  updateInterval: number;
  onUpdate: (data: DashboardData) => void;
  onError: (error: Error) => void;
}

/**
 * Simple renderer instance manager
 */
export class Renderer {
  private updateInterval: number;
  private onUpdate: (data: DashboardData) => void;
  private onError: (error: Error) => void;
  private updateHandle?: NodeJS.Timeout;

  constructor(options: RendererOptions) {
    this.updateInterval = options.updateInterval;
    this.onUpdate = options.onUpdate;
    this.onError = options.onError;
  }

  /**
   * Start rendering/update loop
   */
  start() {
    if (this.updateHandle) return;
    this.updateHandle = setInterval(() => {
      // Update will be triggered by external data source
    }, this.updateInterval);
  }

  /**
   * Stop rendering loop
   */
  stop() {
    if (this.updateHandle) {
      clearInterval(this.updateHandle);
      this.updateHandle = undefined;
    }
  }

  /**
   * Manually trigger update
   */
  update(data: DashboardData) {
    try {
      this.onUpdate(data);
    } catch (error) {
      this.onError(error instanceof Error ? error : new Error(String(error)));
    }
  }

  /**
   * Check if renderer is running
   */
  isRunning(): boolean {
    return !!this.updateHandle;
  }
}

/**
 * Create a renderer instance
 */
export function createRenderer(options: RendererOptions): Renderer {
  return new Renderer(options);
}
