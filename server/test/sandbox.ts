import { database } from './database';
async function sandbox() {
  const { app, close } = await database(55437);
  const server = app.listen(Number(process.env.SANDBOX_PORT || 4000), '127.0.0.1', () =>
    console.log('Temporary Bookly database ready'),
  );
  const stop = () => server.close(() => void close());
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}
sandbox();
