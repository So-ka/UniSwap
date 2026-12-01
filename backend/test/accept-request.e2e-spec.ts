import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

describe('accepting a listing request (e2e)', () => {
  let app: INestApplication;
  let owner: ReturnType<typeof request.agent>;
  let student: ReturnType<typeof request.agent>;
  let otherStudent: ReturnType<typeof request.agent>;
  let outsider: ReturnType<typeof request.agent>;
  let listingId: string;
  let studentRequestId: string;
  let otherRequestId: string;

  const register = async (
    agent: ReturnType<typeof request.agent>,
    name: string,
    email: string,
  ): Promise<void> => {
    await agent
      .post('/api/auth/register')
      .send({ name, email, password: 'correct-horse' })
      .expect(201);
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
    outsider = request.agent(app.getHttpServer());

    await register(owner, 'Owner Student', 'owner-accept@unibz.it');
    await register(student, 'Accepted Student', 'accepted@unibz.it');
    await register(otherStudent, 'Declined Student', 'declined@unibz.it');
    await register(outsider, 'Unrelated Student', 'outsider@unibz.it');

    const created = await owner
      .post('/api/listings')
      .field('title', 'Desk lamp')
      .field('description', 'Warm light for late study nights.')
      .field('category', 'furniture')
      .field('isFree', 'true')
      .expect(201);

    listingId = created.body.listing.id as string;

    const first = await student
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'I would love this lamp for my desk.' })
      .expect(201);
    studentRequestId = first.body.request.id as string;

    const second = await otherStudent
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'Is this still available?' })
      .expect(201);
    otherRequestId = second.body.request.id as string;
  });

  afterAll(async () => {
    await app.close();
  });

  it('hides contact details before a request is accepted', async () => {
    const response = await student
      .get(`/api/listings/${listingId}/contact`)
      .expect(403);

    expect(response.body.message).toBe(
      'Contact details are shared only after a request is accepted.',
    );
  });

  it('does not let a student accept a request', async () => {
    const response = await student
      .post(
        `/api/listings/${listingId}/requests/${studentRequestId}/accept`,
      )
      .expect(403);

    expect(response.body.message).toBe(
      'Only the owner can accept requests for this listing.',
    );
  });

  it('accepts one request and shares the accepted student contact', async () => {
    const response = await owner
      .post(
        `/api/listings/${listingId}/requests/${studentRequestId}/accept`,
      )
      .expect(200);

    expect(response.body.request).toMatchObject({
      id: studentRequestId,
      status: 'ACCEPTED',
      requesterName: 'Accepted Student',
      contactEmail: 'accepted@unibz.it',
    });
    expect(response.body.contact).toEqual({
      name: 'Accepted Student',
      email: 'accepted@unibz.it',
    });
  });

  it('reserves the listing for the accepted student', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/listings/${listingId}`)
      .expect(200);

    expect(response.body.listing.status).toBe('RESERVED');
  });

  it('declines every other request for the listing', async () => {
    const response = await owner
      .get(`/api/listings/${listingId}/requests`)
      .expect(200);

    const requests = response.body.items as Array<{
      id: string;
      status: string;
      contactEmail: string | null;
    }>;

    expect(
      requests.map((item) => ({
        id: item.id,
        status: item.status,
        contactEmail: item.contactEmail,
      })),
    ).toEqual(
      expect.arrayContaining([
        {
          id: studentRequestId,
          status: 'ACCEPTED',
          contactEmail: 'accepted@unibz.it',
        },
        {
          id: otherRequestId,
          status: 'DECLINED',
          contactEmail: null,
        },
      ]),
    );
  });

  it('lets the accepted student see the owner contact details', async () => {
    const response = await student
      .get(`/api/listings/${listingId}/contact`)
      .expect(200);

    expect(response.body.contact).toEqual({
      name: 'Owner Student',
      email: 'owner-accept@unibz.it',
    });
  });

  it('lets the owner see the accepted student contact details', async () => {
    const response = await owner
      .get(`/api/listings/${listingId}/contact`)
      .expect(200);

    expect(response.body.contact).toEqual({
      name: 'Accepted Student',
      email: 'accepted@unibz.it',
    });
  });

  it('does not share contact details with declined or unrelated students', async () => {
    for (const agent of [otherStudent, outsider]) {
      const response = await agent
        .get(`/api/listings/${listingId}/contact`)
        .expect(403);

      expect(response.body.message).toBe(
        'Contact details are shared only after a request is accepted.',
      );
    }
  });

  it('does not allow a new request while the listing is reserved', async () => {
    const response = await outsider
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'Can I still have it?' })
      .expect(409);

    expect(response.body.message).toBe('This item is already reserved.');
  });

  it('does not allow a second reservation', async () => {
    const response = await owner
      .post(
        `/api/listings/${listingId}/requests/${otherRequestId}/accept`,
      )
      .expect(409);

    expect(response.body.message).toBe('This item is already reserved.');
  });

  it('returns a clear 404 when the request does not exist', async () => {
    const response = await owner
      .post(`/api/listings/${listingId}/requests/${MISSING_ID}/accept`)
      .expect(404);

    expect(response.body.message).toBe('Request not found.');
  });

  it('requires a logged-in user to accept or view contact details', async () => {
    const anonymous = request(app.getHttpServer());

    await anonymous
      .post(
        `/api/listings/${listingId}/requests/${studentRequestId}/accept`,
      )
      .expect(401);

    await anonymous.get(`/api/listings/${listingId}/contact`).expect(401);
  });
});
