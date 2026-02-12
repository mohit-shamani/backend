const { Task, List } = require('../models');
const ApiError = require('../utils/ApiError');
const { logActivity } = require('./activity.service');

/**
 * Create a task inside a list — tenant-isolated
 */
exports.createTask = async (tenantId, boardId, listId, createdBy, data) => {
  const { title, description, priority, assignedTo, labels, dueDate } = data;

  if (!title) throw ApiError.badRequest('Task title is required');

  // Verify the list belongs to this tenant + board
  const list = await List.findOne({ _id: listId, tenant: tenantId, board: boardId });
  if (!list) throw ApiError.notFound('List not found in this board/tenant');

  // Auto-calculate order (append to end of list)
  const lastTask = await Task.findOne({ tenant: tenantId, list: listId })
    .sort({ order: -1 })
    .select('order');
  const order = lastTask ? lastTask.order + 1 : 0;

  const task = await Task.create({
    title,
    description,
    priority,
    assignedTo,
    labels,
    dueDate,
    tenant: tenantId,
    board: boardId,
    list: listId,
    createdBy,
    order,
  });

  // Log activity
  await logActivity({
    tenantId,
    userId: createdBy,
    action: 'task.created',
    entityType: 'Task',
    entityId: task._id,
    meta: { title, listName: list.name },
  });

  return task;
};

/**
 * Get tasks with pagination, search, and filtering — tenant-isolated
 */
exports.getTasksByList = async (tenantId, listId, query = {}) => {
  const {
    page = 1,
    limit = 20,
    search,
    priority,
    status,
    assignedTo,
    sortBy = 'order',
    sortOrder = 'asc',
  } = query;

  const filter = { tenant: tenantId, list: listId };

  // Exclude archived unless explicitly requested
  if (status) {
    filter.status = status;
  } else {
    filter.status = { $ne: 'archived' };
  }

  if (priority) filter.priority = priority;
  if (assignedTo) filter.assignedTo = assignedTo;

  // Text search on title and description
  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;
  const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  return {
    tasks,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
};

/**
 * Get all tasks for a board with pagination — tenant-isolated
 */
exports.getTasksByBoard = async (tenantId, boardId, query = {}) => {
  const {
    page = 1,
    limit = 50,
    search,
    priority,
    status,
    assignedTo,
    sortBy = 'order',
    sortOrder = 'asc',
  } = query;

  const filter = { tenant: tenantId, board: boardId };

  if (status) {
    filter.status = status;
  } else {
    filter.status = { $ne: 'archived' };
  }

  if (priority) filter.priority = priority;
  if (assignedTo) filter.assignedTo = assignedTo;

  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;
  const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate('assignedTo', 'name email')
      .populate('list', 'name color')
      .populate('createdBy', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  return {
    tasks,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
};

/**
 * Get a single task by ID — tenant-isolated
 */
exports.getTaskById = async (tenantId, taskId) => {
  const task = await Task.findOne({ _id: taskId, tenant: tenantId })
    .populate('assignedTo', 'name email')
    .populate('createdBy', 'name email')
    .populate('list', 'name color');

  if (!task) throw ApiError.notFound('Task not found in this tenant');
  return task;
};

/**
 * Update a task — tenant-isolated, with activity logging
 */
exports.updateTask = async (tenantId, taskId, updates, userId) => {
  const task = await Task.findOne({ _id: taskId, tenant: tenantId });
  if (!task) throw ApiError.notFound('Task not found in this tenant');

  const changedFields = [];
  const allowed = ['title', 'description', 'priority', 'assignedTo', 'labels', 'dueDate', 'status', 'order'];
  allowed.forEach((field) => {
    if (updates[field] !== undefined) {
      changedFields.push(field);
      task[field] = updates[field];
    }
  });

  await task.save();

  // Log update activity
  if (userId) {
    const action = updates.status === 'completed' ? 'task.completed' : 'task.updated';
    await logActivity({
      tenantId,
      userId,
      action,
      entityType: 'Task',
      entityId: task._id,
      meta: { changedFields, title: task.title },
    });
  }

  return task;
};

/**
 * Assign a task to a user — tenant-isolated
 */
exports.assignTask = async (tenantId, taskId, assignedTo, requesterId) => {
  const task = await Task.findOne({ _id: taskId, tenant: tenantId });
  if (!task) throw ApiError.notFound('Task not found in this tenant');

  const previousAssignee = task.assignedTo;
  task.assignedTo = assignedTo;
  await task.save();

  // Log assignment activity
  await logActivity({
    tenantId,
    userId: requesterId,
    action: 'task.assigned',
    entityType: 'Task',
    entityId: task._id,
    meta: {
      title: task.title,
      assignedTo,
      previousAssignee,
    },
  });

  return task.populate('assignedTo', 'name email');
};

/**
 * Move a task to a different list (and optionally reorder).
 * Validates that BOTH the source task and the target list belong to this tenant.
 */
exports.moveTask = async (tenantId, taskId, targetListId, newOrder, userId) => {
  const task = await Task.findOne({ _id: taskId, tenant: tenantId });
  if (!task) throw ApiError.notFound('Task not found in this tenant');

  // Validate target list belongs to same tenant
  const targetList = await List.findOne({ _id: targetListId, tenant: tenantId });
  if (!targetList) throw ApiError.notFound('Target list not found in this tenant');

  const oldListId = task.list;

  // Update task's list reference and board (list may be in a different board)
  task.list = targetListId;
  task.board = targetList.board;

  if (newOrder !== undefined && newOrder !== null) {
    task.order = newOrder;
  } else {
    // Append to end of new list
    const lastTask = await Task.findOne({ tenant: tenantId, list: targetListId })
      .sort({ order: -1 })
      .select('order');
    task.order = lastTask ? lastTask.order + 1 : 0;
  }

  await task.save();

  // Log move activity
  if (userId) {
    await logActivity({
      tenantId,
      userId,
      action: 'task.moved',
      entityType: 'Task',
      entityId: task._id,
      meta: {
        title: task.title,
        fromList: oldListId,
        toList: targetListId,
        toListName: targetList.name,
      },
    });
  }

  return {
    task,
    movedFrom: oldListId,
    movedTo: targetListId,
  };
};

/**
 * Delete a task — tenant-isolated
 */
exports.deleteTask = async (tenantId, taskId, userId) => {
  const task = await Task.findOneAndDelete({ _id: taskId, tenant: tenantId });
  if (!task) throw ApiError.notFound('Task not found in this tenant');

  // Log delete activity
  if (userId) {
    await logActivity({
      tenantId,
      userId,
      action: 'task.deleted',
      entityType: 'Task',
      entityId: task._id,
      meta: { title: task.title },
    });
  }

  return task;
};