'use strict';
// CS224 Web Technologies: Online Bookstore Management API.
const express = require('express');
const mongoose = require('mongoose');
const logger = require('./logger');
const Book = require('./Book');
const createBookRouter = require('./books');

mongoose.set('bufferCommands', false);
let pendingConnection;
function databaseUnavailable() {
  const error = new Error('Database unavailable');
  error.code = 'DB_UNAVAILABLE';
  return error;
}
async function connect() {
  if (mongoose.connection.readyState === 1) return;
  if (!process.env.MONGO_URI) throw databaseUnavailable();
  if (!pendingConnection) {
    pendingConnection = mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000, maxPoolSize: 5 })
      .catch(() => { throw databaseUnavailable(); })
      .finally(() => { pendingConnection = undefined; });
  }
  await pendingConnection;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use(logger);
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to Online Bookstore Management API',
    version: '1.0.0',
    endpoints: { list: 'GET /api/books', detail: 'GET /api/books/:id', search: 'GET /api/books?author=xyz&genre=abc' },
    mutations: 'Disabled unless an authorized server-side administrator token is configured.'
  });
});
app.use('/api/books', createBookRouter({ express, Book, connect }));
app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found' }));
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ success: false, message: 'Request body too large' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ success: false, message: 'Invalid JSON body' });
  res.status(500).json({ success: false, message: 'Server error' });
});

// Importing this module does not read the local environment file, connect, or listen.
// Vercel or another host supplies its environment variables and invokes the exported app.
if (require.main === module) {
  require('dotenv').config();
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log('Bookstore API listening on port ' + port));
}
module.exports = app;
