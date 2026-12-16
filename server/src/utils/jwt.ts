import jwt, { type SignOptions } from 'jsonwebtoken';

type Payload = { id: number; email: string; role: 'CLIENT' | 'OWNER' };

const SECRET = process.env.JWT_SECRET;
const EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '7d';

if (!SECRET) {
  throw new Error('JWT_SECRET is not set in .env');
}

export const signToken = (payload: Payload): string => {
  const options: SignOptions = {
    expiresIn: EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, SECRET, options);
};

export const verifyToken = (token: string): Payload => {
  return jwt.verify(token, SECRET) as Payload;
};