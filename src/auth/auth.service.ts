import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service.js';



interface OAuthProfile {
  provider: string;
  providerId: string;
  email?: string;
  name: string;
}

export interface UserRow {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'customer';
}

@Injectable()
export class AuthService {
  private adminEmails: string[];

  constructor(
    private jwtService: JwtService,
    private db: DatabaseService,
    config: ConfigService,
  ) {
    this.adminEmails = (config.get<string>('ADMIN_EMAILS') ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
  }

  async oauthLogin(profile: OAuthProfile) {
    const email = profile.email?.toLowerCase();
    if (!email) throw new UnauthorizedException('Google account has no email');

    const role = this.adminEmails.includes(email) ? 'admin' : 'customer';

    
    const rows = await this.db.query<UserRow>(
      `INSERT INTO users (email, name, provider, provider_id, role)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (provider, provider_id)
       DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role
       RETURNING id, email, name, role`,
      [email, profile.name, profile.provider, profile.providerId, role],
    );
    const user = rows[0];

    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      access_token: await this.jwtService.signAsync(payload),
      user,
    };
  }
}