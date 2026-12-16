const request = require('supertest');
const app = require('../../src/app');

describe('OpenAPI / Swagger documentation endpoints', () => {
  test('GET /api-docs.json returns 200 with OpenAPI 3.0.3 spec and key paths', async () => {
    const res = await request(app).get('/api-docs.json');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths).toHaveProperty('/api/v1/auth/login');
    expect(res.body.paths).toHaveProperty('/api/v1/expenses');
    expect(res.body.paths).toHaveProperty('/api/v1/audit-logs');
  });

  test('GET /api-docs/ returns 200 and serves Swagger UI HTML', async () => {
    const res = await request(app).get('/api-docs/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('swagger-ui');
  });
});
