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
    const existing = await db.query(`SELECT id FROM users WHERE email = $1`, [email]);
    if (existing.rows[0]) throw Object.assign(new Error('Email already in use'), { status: 409 });

    // NOTE: hash password with bcrypt in production
    const { rows } = await db.query(
      `INSERT INTO users (email, password, username) VALUES ($1, $2, $3) RETURNING id, email, username`,
      [email, password, username ?? email.split('@')[0]]
    );
    return { token: this.sign(rows[0].id), user: rows[0] };
  }

  async login({ email, password }: AuthInput) {
    const { rows } = await db.query(`SELECT * FROM users WHERE email = $1`, [email]);
    if (!rows[0] || rows[0].password !== password)
      throw Object.assign(new Error('Invalid credentials'), { status: 401 });

    const { id, username } = rows[0];
    return { token: this.sign(id), user: { id, email, username } };
  }

  private sign(userId: string) {
    return jwt.sign({ sub: userId }, this.secret, { expiresIn: process.env.JWT_EXPIRES_IN ?? '7d' });
  }
}
