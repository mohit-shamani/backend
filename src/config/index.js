const env = require('./env');
const { connectDB, closeDB } = require('./db');

module.exports = {
  env,
  connectDB,
  closeDB,
};
