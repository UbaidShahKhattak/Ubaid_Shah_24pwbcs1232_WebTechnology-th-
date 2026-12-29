'use strict';
const { InputError, parseList, parseId, parseBook, adminAuthorized } = require('./validation');

function createBookRouter({ express, Book, connect = async () => {}, getAdminToken = () => process.env.BOOKSTORE_ADMIN_TOKEN }) {
  const router = express.Router();
  const fail = (res, status, message) => res.status(status).json({ success: false, message });
  const requireAdmin = (req, res, next) => {
    if (!adminAuthorized(req.get('authorization'), getAdminToken())) return fail(res, 403, 'Book modifications are disabled or not authorized');
    next();
  };
  const run = handler => async (req, res) => {
    try { await handler(req, res); }
    catch (error) {
      if (error instanceof InputError) return fail(res, 400, error.message);
      if (error.name === 'ValidationError' || error.name === 'CastError') return fail(res, 400, 'Invalid book data');
      if (error.code === 'DB_UNAVAILABLE') return fail(res, 503, 'Database unavailable');
      return fail(res, 500, 'Server error');
    }
  };
  router.get('/', run(async (req, res) => {
    const { filter, page, limit, skip } = parseList(req.query);
    await connect();
    const total = await Book.countDocuments(filter);
    const data = await Book.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit);
    res.json({ success: true, total, page, totalPages: Math.ceil(total / limit), count: data.length, data });
  }));
  router.get('/:id', run(async (req, res) => {
    const id = parseId(req.params.id);
    await connect();
    const data = await Book.findById(id);
    if (!data) return fail(res, 404, 'Book not found');
    res.json({ success: true, data });
  }));
  router.post('/', requireAdmin, run(async (req, res) => {
    const data = parseBook(req.body);
    await connect();
    const saved = await new Book(data).save();
    res.status(201).json({ success: true, message: 'Book added successfully', data: saved });
  }));
  router.put('/:id', requireAdmin, run(async (req, res) => {
    const id = parseId(req.params.id);
    const data = parseBook(req.body, { partial: true });
    await connect();
    const updated = await Book.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true });
    if (!updated) return fail(res, 404, 'Book not found');
    res.json({ success: true, message: 'Book updated successfully', data: updated });
  }));
  router.delete('/:id', requireAdmin, run(async (req, res) => {
    const id = parseId(req.params.id);
    await connect();
    const deleted = await Book.findByIdAndDelete(id);
    if (!deleted) return fail(res, 404, 'Book not found');
    res.json({ success: true, message: 'Book deleted successfully', data: deleted });
  }));
  return router;
}
module.exports = createBookRouter;
