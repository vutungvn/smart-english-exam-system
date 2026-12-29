import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API_THROTTLE } from '../src/common/constants/throttle.js';
import { RoleCode } from '../src/common/constants/roles.js';
import type { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { AUTH_THROTTLE } from '../src/modules/auth/auth.constants.js';
import { api, createTestApp, createUser, errorOf, login } from './e2e/helpers.js';

/** Thư viện chỉ gắn header này khi route có giới hạn */
const LIMIT_HEADER = 'x-ratelimit-limit';

describe('Giới hạn tần suất (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let first: ReturnType<typeof api>;
  let second: ReturnType<typeof api>;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    const teachers = [
      await createUser(prisma, RoleCode.TEACHER),
      await createUser(prisma, RoleCode.TEACHER),
    ];
    first = api(app, await login(app, teachers[0].email));
    second = api(app, await login(app, teachers[1].email));
  });

  afterAll(async () => {
    await app.close();
  });

  it('route nặng: quá mức thì 429 kèm Retry-After, người khác cùng IP và route khác không ảnh hưởng', async () => {
    const url = '/teacher/questions/import/template';
    for (let i = 0; i < API_THROTTLE.heavy.limit; i++) {
      expect((await first.get(url)).status).toBe(200);
    }
    const blocked = await first.get(url);
    expect(blocked.status).toBe(429);
    expect(errorOf(blocked).code).toBe('TOO_MANY_REQUESTS');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);

    expect((await second.get(url)).status).toBe(200);
    expect((await first.get('/teacher/questions')).status).toBe(200);
  });

  it('mức chung áp cho mọi route sau đăng nhập; route công khai rộng hơn; media không giới hạn', async () => {
    const limitOf = async (client: ReturnType<typeof api>, url: string) =>
      (await client.get(url)).headers[LIMIT_HEADER] as string | undefined;
    const guest = api(app);
    expect(await limitOf(first, '/me')).toBe(String(API_THROTTLE.default.limit));
    expect(await limitOf(guest, '/subjects')).toBe(String(API_THROTTLE.public.limit));
    expect(await limitOf(guest, '/settings/public')).toBe(String(API_THROTTLE.public.limit));
    expect(await limitOf(guest, '/media/questions/khong-co')).toBeUndefined();
  });

  it('đăng nhập vẫn giữ mức chặt theo IP, đếm một lần mỗi request', async () => {
    const guest = api(app);
    const attempt = () =>
      guest.post('/auth/login', { email: 'khong-co@example.com', password: 'Sai@12345' });
    // beforeAll đã đăng nhập 2 lần
    const res = await attempt();
    expect(res.headers[LIMIT_HEADER]).toBe(String(AUTH_THROTTLE.login.limit));
    expect(res.headers['x-ratelimit-remaining']).toBe(String(AUTH_THROTTLE.login.limit - 3));
    let last = res;
    for (let i = 3; i <= AUTH_THROTTLE.login.limit; i++) last = await attempt();
    expect(last.status).toBe(429);
  });
});
