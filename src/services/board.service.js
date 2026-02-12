const { Board } = require('../models');
const ApiError = require('../utils/ApiError');

/**
 * Create a board — always scoped to a tenant
 */
exports.createBoard = async (tenantId, createdBy, data) => {
  const { name, description } = typeof data === 'string' ? { name: data } : data;

  if (!name) throw ApiError.badRequest('Board name is required');

  // Check for duplicate board name within the same tenant
  const existing = await Board.findOne({ tenant: tenantId, name });
  if (existing) throw ApiError.conflict('A board with this name already exists in this tenant');

  const board = await Board.create({
    tenant: tenantId,
    createdBy,
    name,
    description,
  });

  return board;
};

/**
 * Get all boards for a tenant (tenant-isolated query)
 */
exports.getBoards = async (tenantId) => {
  return Board.find({ tenant: tenantId, status: 'active' })
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 });
};

/**
 * Get a single board by ID — enforces tenant isolation
 */
exports.getBoardById = async (tenantId, boardId) => {
  const board = await Board.findOne({ _id: boardId, tenant: tenantId })
    .populate('createdBy', 'name email');

  if (!board) throw ApiError.notFound('Board not found in this tenant');
  return board;
};

/**
 * Update a board — enforces tenant isolation
 */
exports.updateBoard = async (tenantId, boardId, updates) => {
  const board = await Board.findOne({ _id: boardId, tenant: tenantId });
  if (!board) throw ApiError.notFound('Board not found in this tenant');

  const allowed = ['name', 'description', 'status'];
  allowed.forEach((field) => {
    if (updates[field] !== undefined) {
      board[field] = updates[field];
    }
  });

  await board.save();
  return board;
};

/**
 * Delete a board — enforces tenant isolation
 */
exports.deleteBoard = async (tenantId, boardId) => {
  const board = await Board.findOneAndDelete({ _id: boardId, tenant: tenantId });
  if (!board) throw ApiError.notFound('Board not found in this tenant');
  return board;
};
