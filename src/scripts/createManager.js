const crypto = require('crypto');
const config = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const { ROLES } = require('../config/constants');

const [name, email] = process.argv.slice(2);

if (!name || !email) {
  console.error('Usage: npm run create-manager -- "Full Name" email@company.com');
  process.exit(1);
}

const run = async () => {
  await connectDB();

  // Generated, printed once, never stored in plaintext anywhere.
  const password = crypto.randomBytes(12).toString('base64url');

  const user = await User.create({ name, email, password, role: ROLES.MANAGER });

  console.log(`\nManager created: ${user.email}`);
  console.log(`Temporary password (shown once): ${password}\n`);

  await disconnectDB();
};

run().catch(async (err) => {
  console.error('Failed:', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});