import mongoose from 'mongoose';

// No URI = throwaway in-memory database, handy for local dev. Never used in production.
export async function connectDb(uri) {
  if (uri) {
    await mongoose.connect(uri);
    return;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('MONGODB_URI is required in production');
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  console.log('Using in-memory MongoDB (data is lost on restart)');
}
