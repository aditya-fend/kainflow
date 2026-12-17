import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('CatalogController (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/catalog/fabrics returns seeded fabrics with categories', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/catalog/fabrics')
      .expect(200);

    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items.length).toBeGreaterThanOrEqual(8);
    expect(res.body.meta.total).toBe(res.body.items.length);
    expect(res.body.meta.categories).toContain('Katun');

    const item = res.body.items[0];
    expect(item).toMatchObject({
      slug: expect.any(String),
      name: expect.any(String),
      category: expect.any(String),
      priceFrom: expect.any(Number),
    });
    expect(Array.isArray(item.variants)).toBe(true);
  });

  it('filters by search and category', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/catalog/fabrics')
      .query({ search: 'rayon', category: 'Rayon' })
      .expect(200);

    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].slug).toBe('rayon-viscose');

    const empty = await request(app.getHttpServer())
      .get('/api/catalog/fabrics')
      .query({ category: 'Tidak Ada' })
      .expect(200);
    expect(empty.body.items).toEqual([]);
  });

  it('GET /api/catalog/fabrics/:slug returns variant pricing and availability', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/catalog/fabrics/cotton-combed-30s')
      .expect(200);

    expect(res.body.slug).toBe('cotton-combed-30s');
    expect(res.body.variants.length).toBeGreaterThan(0);
    expect(res.body.variants[0]).toEqual(
      expect.objectContaining({
        sku: expect.any(String),
        pricePerMeterEcer: expect.any(Number),
        pricePerRoll: expect.any(Number),
        metersPerRoll: expect.any(Number),
        stockMeters: expect.any(Number),
        stockStatus: expect.stringMatching(/^(AVAILABLE|LOW|OUT)$/),
      }),
    );
  });

  it('returns 404 for an unknown slug', async () => {
    await request(app.getHttpServer())
      .get('/api/catalog/fabrics/tidak-ada')
      .expect(404);
  });
});
