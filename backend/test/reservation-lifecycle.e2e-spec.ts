import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { Repository } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { ListingRequest } from '../src/database/entities/listing-request.entity';

const DAY_MS = 86_400_000;

describe('reservation lifecycle (e2e)', () => {
  let app: INestApplication;
  let owner: ReturnType<typeof request.agent>;
  let requester: ReturnType<typeof request.agent>;
  let otherStudent: ReturnType<typeof request.agent>;
  let outsider: ReturnType<typeof request.agent>;
  let requests: Repository<ListingRequest>;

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

  const createListing = async (title: string): Promise<string> => {
    const response = await owner
      .post('/api/listings')
      .field('title', title)
      .field('description', 'An item for a student to use.')
      .field('category', 'other')
      .field('isFree', 'true')
      .expect(201);

    return response.body.listing.id as string;
  };

  const requestListing = async (
    agent: ReturnType<typeof request.agent>,
    listingId: string,
    message = 'I would like this item.',
  ): Promise<string> => {
    const response = await agent
      .post(`/api/listings/${listingId}/requests`)
      .send({ message })
      .expect(201);

    return response.body.request.id as string;
  };

  const acceptRequest = async (
    listingId: string,
    requestId: string,
  ): Promise<string> => {
    const response = await owner
      .post(`/api/listings/${listingId}/requests/${requestId}/accept`)
      .expect(200);

    return response.body.request.expiresAt as string;
  };

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.UNIVERSITY_EMAIL_DOMAIN = 'unibz.it';
    process.env.SESSION_SECRET = 'test-secret-that-is-not-used-in-production';
    process.env.BCRYPT_ROUNDS = '10';
    delete process.env.RESERVATION_PERIOD_DAYS;

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    requests = app.get<Repository<ListingRequest>>(
      getRepositoryToken(ListingRequest),
    );

    owner = request.agent(app.getHttpServer());
    requester = request.agent(app.getHttpServer());
    otherStudent = request.agent(app.getHttpServer());
    outsider = request.agent(app.getHttpServer());

    await register(owner, 'Owner Student', 'owner-lifecycle@unibz.it');
    await register(requester, 'Reserved Student', 'reserved@unibz.it');
    await register(otherStudent, 'Other Student', 'other-lifecycle@unibz.it');
    await register(outsider, 'Outsider Student', 'outsider-lifecycle@unibz.it');
  });

  afterAll(async () => {
    await app.close();
  });

  it('sets a seven-day expiry when accepting a request', async () => {
    const listingId = await createListing('Seven day lamp');
    const requestId = await requestListing(requester, listingId);
    const before = Date.now();

    const expiresAt = await acceptRequest(listingId, requestId);
    const expiry = new Date(expiresAt).getTime();

    expect(expiry).toBeGreaterThanOrEqual(before + 7 * DAY_MS);
    expect(expiry).toBeLessThanOrEqual(Date.now() + 7 * DAY_MS + 5_000);

    const detail = await request(app.getHttpServer())
      .get(`/api/listings/${listingId}`)
      .expect(200);

    expect(detail.body.listing).toMatchObject({
      status: 'RESERVED',
      reservationExpiresAt: expiresAt,
    });
  });

  it('lets the owner cancel a reservation and makes the item available again', async () => {
    const listingId = await createListing('Owner cancellation lamp');
    const requestId = await requestListing(requester, listingId);
    await acceptRequest(listingId, requestId);

    const response = await owner
      .post(`/api/listings/${listingId}/reservation/cancel`)
      .expect(200);

    expect(response.body.listing.status).toBe('AVAILABLE');
    expect(response.body.request).toMatchObject({
      id: requestId,
      status: 'CANCELLED',
      expiresAt: null,
      contactEmail: null,
    });

    const detail = await request(app.getHttpServer())
      .get(`/api/listings/${listingId}`)
      .expect(200);

    expect(detail.body.listing).toMatchObject({
      status: 'AVAILABLE',
      reservationExpiresAt: null,
    });

    await requester.get(`/api/listings/${listingId}/contact`).expect(403);

    await otherStudent
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'Can I request it now?' })
      .expect(201);
  });

  it('lets the accepted student cancel a reservation', async () => {
    const listingId = await createListing('Requester cancellation lamp');
    const requestId = await requestListing(requester, listingId);
    await acceptRequest(listingId, requestId);

    const response = await requester
      .post(`/api/listings/${listingId}/reservation/cancel`)
      .expect(200);

    expect(response.body.listing.status).toBe('AVAILABLE');
    expect(response.body.request).toMatchObject({
      id: requestId,
      status: 'CANCELLED',
    });

    await requester
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'I would like to request it again.' })
      .expect(201);
  });

  it('does not let an uninvolved student cancel a reservation', async () => {
    const listingId = await createListing('Private cancellation lamp');
    const requestId = await requestListing(requester, listingId);
    await acceptRequest(listingId, requestId);

    const response = await outsider
      .post(`/api/listings/${listingId}/reservation/cancel`)
      .expect(403);

    expect(response.body.message).toBe(
      'Only the owner or the accepted student can cancel this reservation.',
    );
  });

  it('requires a logged-in user to cancel a reservation', async () => {
    const listingId = await createListing('Login required lamp');
    const requestId = await requestListing(requester, listingId);
    await acceptRequest(listingId, requestId);

    await request(app.getHttpServer())
      .post(`/api/listings/${listingId}/reservation/cancel`)
      .expect(401);
  });

  it('returns a clear conflict when there is no active reservation', async () => {
    const listingId = await createListing('Unreserved lamp');

    const response = await owner
      .post(`/api/listings/${listingId}/reservation/cancel`)
      .expect(409);

    expect(response.body.message).toBe(
      'This listing has no active reservation.',
    );
  });

  it('expires an overdue reservation and frees the listing', async () => {
    const listingId = await createListing('Expiring lamp');
    const requestId = await requestListing(requester, listingId);
    await acceptRequest(listingId, requestId);

    await requests.update(
      { id: requestId },
      { expiresAt: new Date(Date.now() - 1_000) },
    );

    const detail = await request(app.getHttpServer())
      .get(`/api/listings/${listingId}`)
      .expect(200);

    expect(detail.body.listing).toMatchObject({
      status: 'AVAILABLE',
      reservationExpiresAt: null,
    });

    const ownerView = await owner
      .get(`/api/listings/${listingId}/requests`)
      .expect(200);

    expect(
      ownerView.body.items.find(
        (item: { id: string }) => item.id === requestId,
      ),
    ).toMatchObject({
      status: 'EXPIRED',
      expiresAt: null,
      contactEmail: null,
    });

    await requester.get(`/api/listings/${listingId}/contact`).expect(403);

    const newRequest = await outsider
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'Is it available again?' })
      .expect(201);

    await owner
      .post(
        `/api/listings/${listingId}/requests/${newRequest.body.request.id}/accept`,
      )
      .expect(200);

    const reservedAgain = await request(app.getHttpServer())
      .get(`/api/listings/${listingId}`)
      .expect(200);

    expect(reservedAgain.body.listing.status).toBe('RESERVED');
  });
});
