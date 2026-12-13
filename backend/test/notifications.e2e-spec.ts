import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  listingId: string | null;
  requestId: string | null;
  readAt: string | null;
  createdAt: string;
}

describe('notifications (e2e)', () => {
  let app: INestApplication;
  let owner: ReturnType<typeof request.agent>;
  let requester: ReturnType<typeof request.agent>;
  let otherStudent: ReturnType<typeof request.agent>;
  let outsider: ReturnType<typeof request.agent>;
  let listingId: string;
  let requesterRequestId: string;
  let ownerNotificationId: string;
  let acceptedNotificationId: string;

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

  const listNotifications = async (
    agent: ReturnType<typeof request.agent>,
  ): Promise<{ items: NotificationItem[]; unreadCount: number }> => {
    const response = await agent.get('/api/notifications').expect(200);
    return response.body as {
      items: NotificationItem[];
      unreadCount: number;
    };
  };

  const createListing = async (title: string): Promise<string> => {
    const response = await owner
      .post('/api/listings')
      .field('title', title)
      .field('description', 'An item for another student.')
      .field('category', 'other')
      .field('isFree', 'true')
      .expect(201);

    return response.body.listing.id as string;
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

    owner = request.agent(app.getHttpServer());
    requester = request.agent(app.getHttpServer());
    otherStudent = request.agent(app.getHttpServer());
    outsider = request.agent(app.getHttpServer());

    await register(owner, 'Owner Student', 'owner-notifications@unibz.it');
    await register(requester, 'Requester Student', 'requester@unibz.it');
    await register(otherStudent, 'Other Student', 'other-notifications@unibz.it');
    await register(outsider, 'Outsider Student', 'outsider-notifications@unibz.it');

    listingId = await createListing('Notification lamp');
  });

  afterAll(async () => {
    await app.close();
  });

  it('starts with no unread notifications', async () => {
    const response = await listNotifications(owner);

    expect(response.unreadCount).toBe(0);
    expect(response.items).toEqual([]);
  });

  it('notifies the owner when a student sends a request', async () => {
    const created = await requester
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'Could I borrow this lamp?' })
      .expect(201);

    requesterRequestId = created.body.request.id as string;

    const response = await listNotifications(owner);

    expect(response.unreadCount).toBe(1);
    expect(response.items).toHaveLength(1);
    expect(response.items[0]).toMatchObject({
      type: 'NEW_REQUEST',
      title: 'New request',
      message: 'Requester Student asked about "Notification lamp".',
      listingId,
      requestId: requesterRequestId,
      readAt: null,
    });
    expect(response.items[0].createdAt).toBeTruthy();

    ownerNotificationId = response.items[0].id;

    const requesterResponse = await listNotifications(requester);
    expect(requesterResponse.items).toEqual([]);
  });

  it('lets a user mark one notification as read', async () => {
    const marked = await owner
      .post(`/api/notifications/${ownerNotificationId}/read`)
      .expect(200);

    expect(marked.body.unreadCount).toBe(0);
    expect(marked.body.notification).toMatchObject({
      id: ownerNotificationId,
      readAt: expect.any(String),
    });

    const response = await listNotifications(owner);
    expect(response.unreadCount).toBe(0);
    expect(response.items[0].readAt).toBeTruthy();
  });

  it('notifies accepted and declined students when the owner accepts', async () => {
    await otherStudent
      .post(`/api/listings/${listingId}/requests`)
      .send({ message: 'I am also interested.' })
      .expect(201);

    await owner
      .post(
        `/api/listings/${listingId}/requests/${requesterRequestId}/accept`,
      )
      .expect(200);

    const requesterResponse = await listNotifications(requester);
    expect(requesterResponse.unreadCount).toBe(1);
    expect(requesterResponse.items).toHaveLength(1);
    expect(requesterResponse.items[0]).toMatchObject({
      type: 'REQUEST_ACCEPTED',
      title: 'Request accepted',
      message:
        'Your request for "Notification lamp" was accepted. Contact the owner to arrange the exchange.',
      listingId,
      requestId: requesterRequestId,
      readAt: null,
    });

    acceptedNotificationId = requesterResponse.items[0].id;

    const otherResponse = await listNotifications(otherStudent);
    expect(otherResponse.unreadCount).toBe(1);
    expect(otherResponse.items).toHaveLength(1);
    expect(otherResponse.items[0]).toMatchObject({
      type: 'REQUEST_DECLINED',
      title: 'Request declined',
      message:
        'Your request for "Notification lamp" was declined because the item was reserved for another student.',
      listingId,
      readAt: null,
    });
  });

  it('marks every notification as read at once', async () => {
    const response = await owner
      .post('/api/notifications/read-all')
      .expect(200);

    expect(response.body).toEqual({
      markedCount: 1,
      unreadCount: 0,
    });

    const ownerResponse = await listNotifications(owner);
    expect(ownerResponse.unreadCount).toBe(0);
    expect(ownerResponse.items.every((item) => item.readAt)).toBe(true);

    await requester.post('/api/notifications/read-all').expect(200);
    await otherStudent.post('/api/notifications/read-all').expect(200);
  });

  it('notifies the owner when the accepted student cancels a reservation', async () => {
    await requester
      .post(`/api/listings/${listingId}/reservation/cancel`)
      .expect(200);

    const response = await listNotifications(owner);

    expect(response.unreadCount).toBe(1);
    expect(
      response.items.find(
        (item) => item.type === 'RESERVATION_CANCELLED',
      ),
    ).toMatchObject({
      type: 'RESERVATION_CANCELLED',
      title: 'Reservation cancelled',
      message:
        'Requester Student cancelled the reservation for "Notification lamp". The item is available again.',
      listingId,
      requestId: requesterRequestId,
      readAt: null,
    });
  });

  it('notifies the accepted student when the owner cancels a reservation', async () => {
    const secondListingId = await createListing('Owner cancellation lamp');
    const created = await requester
      .post(`/api/listings/${secondListingId}/requests`)
      .send({ message: 'Could I have this one instead?' })
      .expect(201);

    await owner
      .post(
        `/api/listings/${secondListingId}/requests/${created.body.request.id}/accept`,
      )
      .expect(200);

    await owner
      .post(`/api/listings/${secondListingId}/reservation/cancel`)
      .expect(200);

    const response = await listNotifications(requester);

    expect(
      response.items.some(
        (item) =>
          item.type === 'RESERVATION_CANCELLED' &&
          item.message ===
            'The owner cancelled the reservation for "Owner cancellation lamp". The item is available again.',
      ),
    ).toBe(true);
  });

  it('does not let a user read another student\'s notification', async () => {
    const response = await outsider
      .post(`/api/notifications/${acceptedNotificationId}/read`)
      .expect(404);

    expect(response.body.message).toBe('Notification not found.');

    const requesterResponse = await listNotifications(requester);
    const accepted = requesterResponse.items.find(
      (item) => item.id === acceptedNotificationId,
    );
    expect(accepted?.readAt).toBeTruthy();
  });

  it('requires a logged-in user for notification endpoints', async () => {
    const anonymous = request(app.getHttpServer());

    await anonymous.get('/api/notifications').expect(401);
    await anonymous.post('/api/notifications/read-all').expect(401);
    await anonymous
      .post(`/api/notifications/${ownerNotificationId}/read`)
      .expect(401);
  });
});
