import { describe, it, expect, vi, beforeEach } from 'vitest';
import { z } from 'zod';

// Mock the global tool config to avoid env-dependent behavior
vi.mock('../../config/global.tool.js', () => ({
  defaultGlobalToolConfig: {
    fullResponse: false,
    debug: false,
    simpleFilter: false,
  },
}));

// Mock the field configuration manager so formatResponse doesn't filter
vi.mock('../../config/field-configuration.js', () => ({
  FieldConfigurationManager: {
    getInstance: () => ({
      hasConfiguration: () => false,
      isToolConfigured: () => false,
      getFieldsForTool: () => null,
    }),
  },
}));

import { BaseTool, DataForSEOResponse, DataForSEOFullResponse } from '../base.tool.js';

// Concrete subclass for testing the abstract BaseTool
class TestTool extends BaseTool {
  getName() {
    return 'test_tool';
  }
  getDescription() {
    return 'A test tool';
  }
  getParams(): z.ZodRawShape {
    return { keyword: z.string() };
  }
  async handle(params: any) {
    return {};
  }

  // Expose protected methods for testing
  public callValidateAndFormatResponse(response: any, fullData?: boolean) {
    return this.validateAndFormatResponse(response, fullData);
  }
  public callValidateResponse(response: DataForSEOResponse) {
    return this.validateResponse(response);
  }
  public callValidateResponseFull(response: DataForSEOFullResponse) {
    return this.validateResponseFull(response);
  }
  public callFormatFilters(filters: any[]) {
    return this.formatFilters(filters);
  }
  public callFormatError(error: unknown) {
    return this.formatError(error);
  }
  public callFormatErrorResponse(error: unknown) {
    return this.formatErrorResponse(error);
  }
}

describe('BaseTool', () => {
  let tool: TestTool;

  beforeEach(() => {
    // Suppress console.error from validateAndFormatResponse
    vi.spyOn(console, 'error').mockImplementation(() => {});
    tool = new TestTool(null as any);
  });

  describe('validateAndFormatResponse', () => {
    it('should return formatted content for a successful response (status_code 20000)', () => {
      const response: DataForSEOResponse = {
        id: '123',
        status_code: 20000,
        status_message: 'Ok.',
        items: [{ keyword: 'test', volume: 1000 }],
      };

      const result = tool.callValidateAndFormatResponse(response);

      expect(result.content).toHaveLength(1);
      expect(result.content[0].type).toBe('text');
      const parsed = JSON.parse(result.content[0].text);
      expect(parsed.status_code).toBe(20000);
      expect(parsed.items[0].keyword).toBe('test');
    });

    it('should throw for a 40000 (client error) status code', () => {
      const response: DataForSEOResponse = {
        id: '456',
        status_code: 40000,
        status_message: 'Bad Request.',
        items: [],
      };

      expect(() => tool.callValidateAndFormatResponse(response)).toThrow(
        'API Error: Bad Request. (Code: 40000)'
      );
    });

    it('should throw for a 50000 (server error) status code', () => {
      const response: DataForSEOResponse = {
        id: '789',
        status_code: 50000,
        status_message: 'Internal Error.',
        items: [],
      };

      expect(() => tool.callValidateAndFormatResponse(response)).toThrow(
        'API Error: Internal Error. (Code: 50000)'
      );
    });
  });

  describe('validateResponseFull', () => {
    it('should pass for a valid full response', () => {
      const response: DataForSEOFullResponse = {
        version: '0.1',
        status_code: 20000,
        status_message: 'Ok.',
        time: '0.1s',
        cost: 0.01,
        tasks_count: 1,
        tasks_error: 0,
        tasks: [
          {
            id: 't1',
            status_code: 20000,
            status_message: 'Ok.',
            time: '0.05s',
            cost: 0.01,
            result_count: 1,
            path: [],
            data: {},
            result: [{ keyword: 'seo' }],
          },
        ],
      };

      expect(() => tool.callValidateResponseFull(response)).not.toThrow();
    });

    it('should throw when the tasks array is empty', () => {
      const response: DataForSEOFullResponse = {
        version: '0.1',
        status_code: 20000,
        status_message: 'Ok.',
        time: '0.1s',
        cost: 0,
        tasks_count: 0,
        tasks_error: 0,
        tasks: [],
      };

      expect(() => tool.callValidateResponseFull(response)).toThrow('No tasks in response');
    });

    it('should throw when the top-level status_code indicates an error', () => {
      const response: DataForSEOFullResponse = {
        version: '0.1',
        status_code: 50000,
        status_message: 'Internal Server Error',
        time: '0.1s',
        cost: 0,
        tasks_count: 0,
        tasks_error: 0,
        tasks: [],
      };

      expect(() => tool.callValidateResponseFull(response)).toThrow(
        'API Error: Internal Server Error (Code: 50000)'
      );
    });

    it('should throw when the task status_code indicates an error', () => {
      const response: DataForSEOFullResponse = {
        version: '0.1',
        status_code: 20000,
        status_message: 'Ok.',
        time: '0.1s',
        cost: 0,
        tasks_count: 1,
        tasks_error: 0,
        tasks: [
          {
            id: 't1',
            status_code: 40501,
            status_message: 'Invalid Field.',
            time: '0.05s',
            cost: 0,
            result_count: 0,
            path: [],
            data: {},
            result: [],
          },
        ],
      };

      expect(() => tool.callValidateResponseFull(response)).toThrow(
        'Task Error: Invalid Field. (Code: 40501)'
      );
    });

    it('should throw when tasks_error > 0', () => {
      const response: DataForSEOFullResponse = {
        version: '0.1',
        status_code: 20000,
        status_message: 'Ok.',
        time: '0.1s',
        cost: 0,
        tasks_count: 2,
        tasks_error: 1,
        tasks: [
          {
            id: 't1',
            status_code: 20000,
            status_message: 'Ok.',
            time: '0.05s',
            cost: 0,
            result_count: 1,
            path: [],
            data: {},
            result: [],
          },
        ],
      };

      expect(() => tool.callValidateResponseFull(response)).toThrow(
        'Tasks Error: 1 tasks failed'
      );
    });
  });

  describe('formatFilters', () => {
    it('should return null for undefined input', () => {
      expect(tool.callFormatFilters(undefined as any)).toBeNull();
    });

    it('should return null for an empty array', () => {
      expect(tool.callFormatFilters([])).toBeNull();
    });

    it('should pass through a simple filter array', () => {
      const filters = ['keyword', '=', 'seo'];
      expect(tool.callFormatFilters(filters)).toEqual(['keyword', '=', 'seo']);
    });

    it('should unwrap singly-nested arrays (removeNested)', () => {
      // A filter like [[["keyword", "=", "seo"]]] should unwrap the single-element nesting
      const filters = [[['keyword', '=', 'seo']]];
      const result = tool.callFormatFilters(filters);
      expect(result).toEqual([['keyword', '=', 'seo']]);
    });

    it('should not unwrap arrays with more than one element', () => {
      const filters = [['keyword', '=', 'seo']];
      // This array has 3 elements, so it won't be unwrapped
      const result = tool.callFormatFilters(filters);
      expect(result).toEqual([['keyword', '=', 'seo']]);
    });
  });

  describe('formatError', () => {
    it('should extract message from Error instances', () => {
      expect(tool.callFormatError(new Error('something broke'))).toBe('something broke');
    });

    it('should return "Unknown error" for non-Error values', () => {
      expect(tool.callFormatError('string error')).toBe('Unknown error');
      expect(tool.callFormatError(42)).toBe('Unknown error');
      expect(tool.callFormatError(null)).toBe('Unknown error');
    });
  });

  describe('formatErrorResponse', () => {
    it('should wrap the error message in the standard content structure', () => {
      const result = tool.callFormatErrorResponse(new Error('test failure'));
      expect(result.content).toHaveLength(1);
      expect(result.content[0].type).toBe('text');
      expect(result.content[0].text).toBe('Error: test failure');
    });
  });
});
