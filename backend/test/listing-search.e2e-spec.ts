import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

interface SearchResult {
  items: Array<{
    title: string;
    category: string;
    condition: string;
    isFree: boolean;
  }>;
  total: number;
  totalPages: number;
}

describe('listing search and filters (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.UNIVERSITY_EMAIL_DOMAIN = 'unibz.it';
    process.env.SESSION_SECRET = 'test-secret-that-is-not-used-in-production';
    process.env.BCRYPT_ROUNDS = '10';

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    const authenticated = request.agent(app.getHttpServer());

    await authenticated
      .post('/api/auth/register')
      .send({
        name: 'Search Tester',
        email: 'search@unibz.it',
        password: 'correct-horse',
      })
      .expect(201);

    const listings = [
      {
        title: 'Calculus Textbook',
        description: 'Covers limits and derivatives.',
        category: 'textbooks',
        condition: 'good',
      },
      {
        title: 'Graphing Calculator',
        description: 'Used for calculus exams.',
        category: 'calculators',
        condition: 'good',
      },
      {
        title: 'Desk Lamp',
        description: 'Warm light for late study nights.',
        category: 'furniture',
        condition: 'like_new',
      },
    ];

    for (const listing of listings) {
      await authenticated
        .post('/api/listings')
        .field('title', listing.title)
        .field('description', listing.description)
        .field('category', listing.category)
        .field('condition', listing.condition)
        .field('isFree', 'true')
        .expect(201);
    }

    await authenticated
      .post('/api/listings')
      .field('title', 'Ergonomic Chair')
      .field('description', 'Swivel chair with adjustable height.')
      .field('category', 'furniture')
      .field('condition', 'fair')
      .field('isFree', 'false')
      .field('exchangeFor', 'A desk lamp')
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  it('searches both the title and the description', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/listings')
      .query({ q: 'CALCULUS', pageSize: 50 })
      .expect(200);

    const body = response.body as SearchResult;

    expect(body.items.map((item) => item.title).sort()).toEqual([
      'Calculus Textbook',
      'Graphing Calculator',
    ]);
    expect(body.total).toBe(2);
  });

  it('accepts search as an alias for the q parameter', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/listings')
      .query({ search: 'calculus', pageSize: 50 })
      .expect(200);

    const body = response.body as SearchResult;

    expect(body.items).toHaveLength(2);
    expect(body.total).toBe(2);
  });

  it('applies category and condition filters together', async () => {
    const matching = await request(app.getHttpServer())
      .get('/api/listings')
      .query({ category: 'calculators', condition: 'good', pageSize: 50 })
      .expect(200);

    expect(
      (matching.body as SearchResult).items.map((item) => item.title),
    ).toEqual(['Graphing Calculator']);

    const excluded = await request(app.getHttpServer())
      .get('/api/listings')
      .query({ category: 'textbooks', condition: 'like_new', pageSize: 50 })
      .expect(200);

    const excludedBody = excluded.body as SearchResult;
    expect(excludedBody.items).toEqual([]);
    expect(excludedBody.total).toBe(0);
  });

  it('combines the search term with both filters', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/listings')
      .query({
        q: 'calculus',
        category: 'calculators',
        condition: 'good',
        pageSize: 50,
      })
      .expect(200);

    const body = response.body as SearchResult;

    expect(body.items.map((item) => item.title)).toEqual([
      'Graphing Calculator',
    ]);
    expect(body.total).toBe(1);
  });

  it('returns an empty page when nothing matches the search', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/listings')
      .query({ q: 'quantum physics' })
      .expect(200);

    const body = response.body as SearchResult;

    expect(body.items).toEqual([]);
    expect(body.total).toBe(0);
    expect(body.totalPages).toBe(1);
  });

  it('shows only free listings when the free filter is set', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/listings')
      .query({ free: 'true', pageSize: 50 })
      .expect(200);

    const body = response.body as SearchResult;

    expect(body.items.every((item) => item.isFree)).toBe(true);
    expect(body.items.map((item) => item.title).sort()).toEqual(
      ['Calculus Textbook', 'Desk Lamp', 'Graphing Calculator'].sort(),
    );
    expect(body.total).toBe(3);
  });

  it('accepts isFree as an alias for the free filter', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/listings')
      .query({ isFree: 'true', q: 'calculus', pageSize: 50 })
      .expect(200);

    const body = response.body as SearchResult;

    expect(body.items.every((item) => item.isFree)).toBe(true);
    expect(body.items.map((item) => item.title).sort()).toEqual([
      'Calculus Textbook',
      'Graphing Calculator',
    ]);
  });

  it('shows only non-free listings when free is false', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/listings')
      .query({ free: 'false', pageSize: 50 })
      .expect(200);

    const body = response.body as SearchResult;

    expect(body.items.map((item) => item.title)).toEqual(['Ergonomic Chair']);
    expect(body.total).toBe(1);
  });

  it('rejects a free filter that is not a boolean', async () => {
    await request(app.getHttpServer())
      .get('/api/listings')
      .query({ free: 'sometimes' })
      .expect(400);
  });
});
