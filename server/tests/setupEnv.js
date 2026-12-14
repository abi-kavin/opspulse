require('dotenv').config({ quiet: true });

// Tests ALWAYS use their own database, never the real one
const url = new URL(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/opspulse');
url.pathname = '/opspulse_test';

process.env.MONGO_URI = url.toString();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret';
process.env.NODE_ENV = 'test';