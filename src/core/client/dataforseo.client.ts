import { defaultGlobalToolConfig } from '../config/global.tool.js';

export interface DataForSEOClientConfig {
  username: string;
  password: string;
  baseUrl?: string;
}

export class DataForSEOClient {
  private config: DataForSEOClientConfig;
  private authHeader: string;

  constructor(config: DataForSEOClientConfig) {
    this.config = config;
    if (defaultGlobalToolConfig.debug) {
      console.error('DataForSEOClient initialized with config:', config);
    }
    const token = btoa(`${config.username}:${config.password}`);
    this.authHeader = `Basic ${token}`;
  }

  async makeRequest(endpoint: string, method: string = 'POST', body?: any, forceFull: boolean = false): Promise<any> {
    let url = `${this.config.baseUrl || "https://api.dataforseo.com"}${endpoint}`;
    if (!defaultGlobalToolConfig.fullResponse && !forceFull) {
      url += '.ai';
    }

    const { version } = await import('../utils/version.js');
    const headers: Record<string, string> = {
      'Authorization': this.authHeader,
      'Content-Type': 'application/json',
      'User-Agent': `DataForSEO-MCP-TypeScript-SDK/${version}`
    };

    console.error(`Making request to ${url} with method ${method} and body`, body);
    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return response.json();
  }
}
