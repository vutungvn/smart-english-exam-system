import { describe, expect, it } from 'vitest';
import { AiCallStatus } from '../../generated/prisma/enums.js';
import { countErrors, countModels, errorTypeOf, modelRoleOf } from './ai-usage-stats.js';

const { SUCCESS, FAILED, INVALID_OUTPUT } = AiCallStatus;

describe('errorTypeOf', () => {
  it.each([
    [FAILED, '429', 'RATE_LIMITED'],
    [FAILED, '503', 'SERVER_ERROR'],
    [FAILED, '500', 'SERVER_ERROR'],
    [FAILED, 'TIMEOUT', 'TIMEOUT'],
    [FAILED, 'NETWORK', 'NETWORK'],
    [INVALID_OUTPUT, null, 'INVALID_OUTPUT'],
    [FAILED, '400', 'OTHER'],
    [FAILED, null, 'OTHER'],
  ] as const)('%s / %s → %s', (status, code, expected) => {
    expect(errorTypeOf(status, code)).toBe(expected);
  });
});

describe('countErrors', () => {
  it('bỏ lượt thành công, gộp theo loại, đủ mọi loại theo thứ tự cố định', () => {
    expect(
      countErrors([
        { status: SUCCESS, errorCode: null, count: 50 },
        { status: FAILED, errorCode: '429', count: 3 },
        { status: FAILED, errorCode: '503', count: 2 },
        { status: FAILED, errorCode: '500', count: 1 },
        { status: INVALID_OUTPUT, errorCode: null, count: 4 },
      ]),
    ).toEqual([
      { type: 'RATE_LIMITED', count: 3 },
      { type: 'SERVER_ERROR', count: 3 },
      { type: 'TIMEOUT', count: 0 },
      { type: 'NETWORK', count: 0 },
      { type: 'INVALID_OUTPUT', count: 4 },
      { type: 'OTHER', count: 0 },
    ]);
  });
});

describe('model', () => {
  const models = ['main', 'backup'];

  it('vai trò theo thứ tự AiGateway gọi', () => {
    expect(modelRoleOf('main', models)).toBe('PRIMARY');
    expect(modelRoleOf('backup', models)).toBe('FALLBACK');
    expect(modelRoleOf('old-model', models)).toBe('OTHER');
  });

  it('gộp theo model, đếm lượt thành công, nhiều lượt nhất đứng trước', () => {
    expect(
      countModels(
        [
          { model: 'backup', status: SUCCESS, count: 2 },
          { model: 'main', status: SUCCESS, count: 8 },
          { model: 'main', status: FAILED, count: 3 },
        ],
        models,
      ),
    ).toEqual([
      { model: 'main', role: 'PRIMARY', calls: 11, success: 8 },
      { model: 'backup', role: 'FALLBACK', calls: 2, success: 2 },
    ]);
  });
});
