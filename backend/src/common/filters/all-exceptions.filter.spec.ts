import type { ArgumentsHost } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import type { HttpAdapterHost } from '@nestjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../errors/app.exception.js';
import { ErrorCode } from '../errors/error-codes.js';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

const known = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('lỗi', { code, clientVersion: '7', meta });

const rawFailure = (originalCode: string) =>
  known('P2010', { driverAdapterError: { cause: { originalCode, kind: 'postgres' } } });

describe('AllExceptionsFilter', () => {
  const reply = vi.fn();
  const filter = new AllExceptionsFilter({
    httpAdapter: { reply },
  } as unknown as HttpAdapterHost);
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', path: '/x' }),
      getResponse: () => ({}),
    }),
  } as unknown as ArgumentsHost;

  const codeOf = (exception: unknown) => {
    filter.catch(exception, host);
    const [, body, status] = reply.mock.lastCall as [
      unknown,
      { status: number; error: { code: string } },
      number,
    ];
    expect(body.status).toBe(status);
    return [status, body.error.code];
  };

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  it.each([
    ['không nối được CSDL', known('ECONNREFUSED')],
    [
      'không nối được lúc mở transaction',
      Object.assign(new AggregateError([]), { code: 'ECONNREFUSED' }),
    ],
    ['chờ kết nối trong pool quá lâu', new Error('timeout exceeded when trying to connect')],
    ['mất kết nối giữa chừng', new Error('Connection terminated unexpectedly')],
    ['không mở được transaction', known('P2028')],
    ['PostgreSQL khởi động lại lúc chạy SQL viết tay', rawFailure('57P01')],
  ])('%s: 503 để client gửi lại sau', (_name, exception) => {
    expect(codeOf(exception)).toEqual([503, ErrorCode.SERVICE_UNAVAILABLE]);
  });

  it('SQL viết tay sai hoặc lỗi lạ vẫn là 500', () => {
    expect(codeOf(rawFailure('42601'))).toEqual([500, ErrorCode.INTERNAL_SERVER_ERROR]);
    expect(codeOf(new Error('boom'))).toEqual([500, ErrorCode.INTERNAL_SERVER_ERROR]);
  });

  it('lỗi nghiệp vụ và lỗi dữ liệu của Prisma giữ nguyên mã', () => {
    expect(codeOf(new AppException(ErrorCode.NOT_FOUND))).toEqual([404, ErrorCode.NOT_FOUND]);
    expect(codeOf(known('P2002'))).toEqual([409, ErrorCode.CONFLICT]);
    expect(codeOf(known('P2025'))).toEqual([404, ErrorCode.NOT_FOUND]);
  });
});
