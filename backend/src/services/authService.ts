import jwt from 'jsonwebtoken';
import { db } from '../config/database';

interface AuthInput {
  email: string;
  password: string;
  username?: string;
}

export class AuthService {
  private secret = process.env.JWT_SECRET!;

  async register({ email, password, username }: AuthInput) {
    const { data: existing } = await db
      .from('users')
      .select('id')
      .eq('email', email)
      .single();

    if (existing) throw Object.assign(new Error('Email already in use'), { status: 409 });

    const { data, error } = await db
      .from('users')
      .insert({ email, password, username: username ?? email.split('@')[0] })
      .select('id, email, username')
      .single();

    if (error) throw error;
    return { token: this.sign(data.id), user: data };
  }

  async login({ email, password }: AuthInput) {
    const { data, error } = await db
      .from('users')
      .select('*')
      .eq('email', email)
      .single();

    if (error || !data || data.password !== password)
      throw Object.assign(new Error('Invalid credentials'), { status: 401 });

    return {
      token: this.sign(data.id),
      user: { id: data.id, email: data.email, username: data.username },
    };
  }

  private sign(userId: string) {
    return jwt.sign({ sub: userId }, this.secret, {
      expiresIn: (process.env.JWT_EXPIRES_IN ?? '7d') as string,
    } as jwt.SignOptions);
  }
}
