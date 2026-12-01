import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

describe('listing requests (e2e)', () => {
  let app: INestApplication;
  let owner: ReturnType<typeof request.agent>;
  let student: ReturnType<typeof request.agent>;
  let otherStudent: ReturnType<typeof request.agent>;
  let listingId: string;
  let studentId: string;

  const register = async (
    agent: ReturnType<typeof request.agent>,
    name: string,
    email: string,
  ): Promise<string> => {
    const response = await agent
      .post('/api/auth/register')
      .send({ name, email, password: 'correct-horse' })
      .expect(201);

    return response.body.user.id as string;
  };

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

    owner = request.agent(app.getHttpServer());
    student = request.agent(app.getHttpServer());
    otherStudent = request.agent(app.getHttpServer());

    await register(owner, 'Owner Student', 'owner@unibz.it');
    studentId = await register(student, 'Request Student', 'request@unibz.it');
    await register(otherStudent, 'Other Student', 'other@unibz.it');

    const created = await owner
      .post('/api/listings')
      .field('title', 'Desk lamp')
      .field('description', 'Warm light for late study nights.')
      .field('category', 'furniture')
      .field('isFree', 'true')
      .expect(201);

    listingId = created.body.listing.id as string;
  });

  afterAll(async () => {
    await app.close();
  });

  it('lets a logged-in student request a listing with a message', async () => {
    const response = await student
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'I would love this lamp for my desk.' })
      .expect(201);

    expect(response.body.request).toMatchObject({
      listingId,
      requesterId: studentId,
      requesterName: 'Request Student',
      message: 'I would love this lamp for my desk.',
      status: 'PENDING',
    });
    expect(response.body.request.createdAt).toBeTruthy();
  });

  it('allows a different student to request the same listing', async () => {
    const response = await otherStudent
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'Is this still available?' })
      .expect(201);

    expect(response.body.request.requesterName).toBe('Other Student');
  });

  it('rejects a second active request from the same student', async () => {
    const response = await student
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'Following up on my request.' })
      .expect(409);

    expect(response.body.message).toBe(
      'You already have an active request for this listing.',
    );
  });

  it('prevents the owner from requesting their own listing', async () => {
    const response = await owner
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'I would like my own lamp.' })
      .expect(403);

    expect(response.body.message).toBe('You cannot request your own listing.');
  });

  it('shows the owner every request received for their listing', async () => {
    const response = await owner
      .get(`/api/listings/${listingId}/requests`)
      .expect(200);

    expect(response.body.items).toHaveLength(2);
    expect(
      response.body.items.map(
        (item: { requesterName: string; message: string; status: string }) => ({
          requesterName: item.requesterName,
          message: item.message,
          status: item.status,
        }),
      ),
    ).toEqual(
      expect.arrayContaining([
        {
          requesterName: 'Request Student',
          message: 'I would love this lamp for my desk.',
          status: 'PENDING',
        },
        {
          requesterName: 'Other Student',
          message: 'Is this still available?',
          status: 'PENDING',
        },
      ]),
    );
  });

  it('does not show requests to someone other than the owner', async () => {
    const response = await student
      .get(`/api/listings/${listingId}/requests`)
      .expect(403);

    expect(response.body.message).toBe(
      'Only the owner can view requests for this listing.',
    );
  });

  it('requires a logged-in student to request a listing', async () => {
    await request(app.getHttpServer())
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'Anonymous request.' })
      .expect(401);

    await request(app.getHttpServer())
      .get(`/api/listings/${listingId}/requests`)
      .expect(401);
  });

  it('requires a non-empty message', async () => {
    const response = await student
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: '   ' })
      .expect(400);

    expect(response.body.message).toContain('Message is required.');
  });

  it('returns a clear 404 when the listing does not exist', async () => {
    const createResponse = await student
      .post(`/api/listings/${MISSING_ID}/requests`)
      .send({ message: 'Is this still available?' })
      .expect(404);

    expect(createResponse.body.message).toBe('Listing not found.');

    const listResponse = await owner
      .get(`/api/listings/${MISSING_ID}/requests`)
      .expect(404);

    expect(listResponse.body.message).toBe('Listing not found.');
  });
});
