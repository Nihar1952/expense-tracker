const config = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const { ROLES } = require('../config/constants');

if (config.isProduction) {
  console.error('Refusing to seed in production.');
  process.exit(1);
}

const DEV_PASSWORD = 'Sup3rSecret!'; // development only

const USERS = [
  { name: 'Alice Employee', email: 'alice@example.com', role: ROLES.EMPLOYEE },
  { name: 'Bob Employee', email: 'bob@example.com', role: ROLES.EMPLOYEE },
  { name: 'Maria Manager', email: 'maria@example.com', role: ROLES.MANAGER },
];

const run = async () => {
  await connectDB();

  for (const data of USERS) {
    let user = await User.findOne({ email: data.email });
    if (!user) {
      user = await User.create({ ...data, password: DEV_PASSWORD });
    }
    console.log(`${user.role.padEnd(8)} ${user.email.padEnd(20)} id: ${user._id}`);
  }

  await disconnectDB();
};

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});