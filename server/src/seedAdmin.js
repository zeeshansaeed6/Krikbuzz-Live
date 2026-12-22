import bcrypt from 'bcryptjs';
import { User } from './models/User.js';

export async function seedAdmin({ adminEmail, adminPassword }) {
  if (!adminEmail || !adminPassword) return console.log('ADMIN_EMAIL/ADMIN_PASSWORD not set: no admin seeded');
  const email = adminEmail.toLowerCase();
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  await User.updateOne({ email }, { $set: { role: 'admin', passwordHash }, $setOnInsert: { name: 'Admin' } }, { upsert: true });
}
