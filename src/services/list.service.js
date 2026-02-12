const { List, Board } = require('../models');
const ApiError = require('../utils/ApiError');

/**
 * Create a list inside a board — tenant-isolated
 */
exports.createList = async (tenantId, boardId, createdBy, data) => {
  const { name, color } = typeof data === 'string' ? { name: data } : data;

  if (!name) throw ApiError.badRequest('List name is required');

  // Verify the board belongs to this tenant
  const board = await Board.findOne({ _id: boardId, tenant: tenantId });
  if (!board) throw ApiError.notFound('Board not found in this tenant');

  // Check for duplicate list name within the same board
  const existing = await List.findOne({ tenant: tenantId, board: boardId, name });
  if (existing) throw ApiError.conflict('A list with this name already exists in this board');

  // Auto-calculate order (append to end)
  const lastList = await List.findOne({ tenant: tenantId, board: boardId })
    .sort({ order: -1 })
    .select('order');
  const order = lastList ? lastList.order + 1 : 0;

  const list = await List.create({
    name,
    color,
    board: boardId,
    tenant: tenantId,
    createdBy,
    order,
  });

  return list;
};

/**
 * Get all lists for a board — tenant-isolated, sorted by order
 */
exports.getListsByBoard = async (tenantId, boardId) => {
  return List.find({ tenant: tenantId, board: boardId, status: 'active' })
    .sort({ order: 1 });
};

/**
 * Get a single list by ID — tenant-isolated
 */
exports.getListById = async (tenantId, listId) => {
  const list = await List.findOne({ _id: listId, tenant: tenantId });
  if (!list) throw ApiError.notFound('List not found in this tenant');
  return list;
};

/**
 * Update a list — tenant-isolated
 */
exports.updateList = async (tenantId, listId, updates) => {
  const list = await List.findOne({ _id: listId, tenant: tenantId });
  if (!list) throw ApiError.notFound('List not found in this tenant');

  const allowed = ['name', 'color', 'order', 'status'];
  allowed.forEach((field) => {
    if (updates[field] !== undefined) {
      list[field] = updates[field];
    }
  });

  await list.save();
  return list;
};

/**
 * Reorder lists within a board — accepts an array of { listId, order }
 */
exports.reorderLists = async (tenantId, boardId, orderedItems) => {
  if (!Array.isArray(orderedItems) || orderedItems.length === 0) {
    throw ApiError.badRequest('orderedItems array is required');
  }

  const bulkOps = orderedItems.map(({ listId, order }) => ({
    updateOne: {
      filter: { _id: listId, tenant: tenantId, board: boardId },
      update: { $set: { order } },
    },
  }));

  await List.bulkWrite(bulkOps);

  return List.find({ tenant: tenantId, board: boardId, status: 'active' })
    .sort({ order: 1 });
};

/**
 * Delete a list — tenant-isolated
 */
exports.deleteList = async (tenantId, listId) => {
  const list = await List.findOneAndDelete({ _id: listId, tenant: tenantId });
  if (!list) throw ApiError.notFound('List not found in this tenant');
  return list;
};
