import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { QueryFailedError, Repository } from 'typeorm';
import { User, UserRole } from '../database/entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import {
  AuthenticatedUser,
  toAuthenticatedUser,
} from './auth.types';
import { UniversityEmailService } from './university-email.service';

const SUSPENDED_MESSAGE = 'This account has been suspended.';

@Injectable()
export class AuthService {
  private readonly hashRounds: number;
  private readonly adminEmails: Set<string>;

  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly universityEmails: UniversityEmailService,
    config: ConfigService,
  ) {
    const configuredRounds = Number(config.get<string>('BCRYPT_ROUNDS') ?? 12);
    this.hashRounds = Number.isInteger(configuredRounds)
      ? Math.min(Math.max(configuredRounds, 10), 14)
      : 12;
    this.adminEmails = new Set(
      (config.get<string>('ADMIN_EMAILS') ?? '')
        .split(',')
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    );
  }

  async register(input: RegisterDto): Promise<AuthenticatedUser> {
    const email = this.universityEmails.normalizeAndValidate(input.email);
    const existingUser = await this.users.findOne({ where: { email } });

    if (existingUser) {
      throw new ConflictException(
        'An account with this university email already exists.',
      );
    }

    const user = this.users.create({
      name: input.name.trim(),
      email,
      passwordHash: await hash(input.password, this.hashRounds),
      role: this.adminEmails.has(email) ? UserRole.ADMIN : UserRole.STUDENT,
    });

    try {
      const savedUser = await this.users.save(user);
      return toAuthenticatedUser(savedUser);
    } catch (error: unknown) {
      // The database constraint is the final protection against two
      // simultaneous registrations that pass the lookup above.
      if (error instanceof QueryFailedError) {
        throw new ConflictException(
          'An account with this university email already exists.',
        );
      }
      throw error;
    }
  }

  async login(input: LoginDto): Promise<AuthenticatedUser> {
    const email = this.universityEmails.normalize(input.email);

    if (!this.universityEmails.isAllowed(email)) {
      throw new UnauthorizedException('Incorrect email or password.');
    }

    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();

    const passwordMatches = user
      ? await compare(input.password, user.passwordHash)
      : false;

    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Incorrect email or password.');
    }

    if (user.suspendedAt) {
      throw new ForbiddenException(SUSPENDED_MESSAGE);
    }

    // Listing an email in ADMIN_EMAILS promotes that account at its next login.
    if (this.adminEmails.has(email) && user.role !== UserRole.ADMIN) {
      user.role = UserRole.ADMIN;
      await this.users.update({ id: user.id }, { role: UserRole.ADMIN });
    }

    return toAuthenticatedUser(user);
  }

  async getById(id: string): Promise<AuthenticatedUser> {
    const user = await this.users.findOne({ where: { id } });

    if (!user) {
      throw new UnauthorizedException('Your session is no longer valid.');
    }
    if (user.suspendedAt) {
      throw new ForbiddenException(SUSPENDED_MESSAGE);
    }

    return toAuthenticatedUser(user);
  }
}
