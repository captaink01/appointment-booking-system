import type { ErrorRequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
export class Problem extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof Problem) return res.status(err.status).json({ error: err.message });
  if (err instanceof ZodError)
    return res
      .status(400)
      .json({ error: 'Check ' + (err.issues[0].path.join('.') || 'the submitted values') + '.' });
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large')
    return res.status(err.status).json({ error: 'Invalid request body' });
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Record not found' });
    if (['P2002', 'P2034', 'P2004'].includes(err.code))
      return res
        .status(409)
        .json({ error: 'That record conflicts with an existing one. Refresh and try again.' });
  }
  const requestId = res.getHeader('X-Request-Id');
  console.error({ requestId, code: err.code, name: err.name });
  res.status(500).json({ error: 'Unexpected server error. Please retry.', requestId });
};
