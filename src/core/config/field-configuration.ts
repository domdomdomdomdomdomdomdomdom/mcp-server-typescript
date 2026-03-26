import * as fs from 'fs';
import { defaultFieldConfiguration } from './default-field-configuration.js';

interface FieldConfiguration {
  supported_fields: Record<string, string[]>;
}

export class FieldConfigurationManager {
  private static instance: FieldConfigurationManager;
  private config: FieldConfiguration | null = null;

  private constructor() {}

  static getInstance(): FieldConfigurationManager {
    if (!FieldConfigurationManager.instance) {
      FieldConfigurationManager.instance = new FieldConfigurationManager();
    }
    return FieldConfigurationManager.instance;
  }

  loadFromFile(configPath?: string): void {
    try {
      if (!configPath) {
        this.config = defaultFieldConfiguration;
        return;
      }
      if (!fs.existsSync(configPath)) {
        console.warn(`Configuration file not found: ${configPath}`);
        return;
      }
      console.error(`Loading field configuration from: ${configPath}`);
      const configContent = fs.readFileSync(configPath, 'utf8');
      const parsedConfig = JSON.parse(configContent);
      if (!parsedConfig.supported_fields || typeof parsedConfig.supported_fields !== 'object') {
        throw new Error('Invalid configuration format. Expected { "supported_fields": { "tool_name": ["field1", "field2"] } }');
      }
      this.config = parsedConfig;
      Object.entries(defaultFieldConfiguration.supported_fields).forEach(([tool, fields]) => {
        if (!this.config?.supported_fields[tool]) {
          this.config!.supported_fields[tool] = fields as string[];
        }
      });
    } catch (error) {
      console.error('Error loading field configuration:', error);
      throw error;
    }
  }

  getFieldsForTool(toolName: string): string[] | null {
    if (!this.config) {
      return null;
    }
    return this.config.supported_fields[toolName] || null;
  }

  hasConfiguration(): boolean {
    return this.config !== null;
  }

  isToolConfigured(toolName: string): boolean {
    return this.config !== null && toolName in this.config.supported_fields;
  }

  getConfiguration(): FieldConfiguration | null {
    return this.config;
  }

  clearConfiguration(): void {
    this.config = null;
  }
}
