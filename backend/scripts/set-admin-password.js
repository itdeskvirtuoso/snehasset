/**
 * Set a new password for a login directly in the database (use when you can't sign in).
 *
 *   node scripts/set-admin-password.js <newPassword>               -> changes user "admin"
 *   node scripts/set-admin-password.js <newPassword> <username>    -> changes that user
 *
 * Run from the backend folder. Uses MONGODB_URI from backend/.env.
 * The password is stored hashed (bcrypt), same as the app does. Old sessions of that user stop working.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { passwordProblem } = require('../utils/security');

(async () => {
  const newPassword = process.argv[2] || '';
  const username = (process.argv[3] || 'admin').trim().toLowerCase();

  const problem = passwordProblem(newPassword, username);
  if (problem) { console.error('Not changed:', problem); process.exit(1); }

  const uri = process.env.MONGODB_URI;
  if (!uri) { console.error('MONGODB_URI missing in backend/.env'); process.exit(1); }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });

  const user = await User.findOne({ username });
  if (!user) {
    const all = await User.find({}, { username: 1, role: 1 }).lean();
    console.error(`No login named "${username}". Logins in the database:`);
    all.forEach((u) => console.error(`  - ${u.username} (${u.role})`));
    await mongoose.disconnect();
    process.exit(1);
  }

  user.password = await bcrypt.hash(newPassword, await bcrypt.genSalt(10));
  user.mustChangePassword = false;
  user.tempPasswordExpiresAt = null;
  user.isBlocked = false;
  user.passwordChangedAt = new Date(); // signs out old sessions of this user
  await user.save();

  const ok = await bcrypt.compare(newPassword, (await User.findById(user._id)).password);
  console.log(ok
    ? `DONE - password for "${user.username}" (${user.role}) changed. Sign in with the new password.`
    : 'Something went wrong - password check failed after saving.');
  await mongoose.disconnect();
  process.exit(ok ? 0 : 1);
})().catch(async (err) => {
  console.error('Error:', err.message);
  try { await mongoose.disconnect(); } catch (e) { /* ignore */ }
  process.exit(1);
});
