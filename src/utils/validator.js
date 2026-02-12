const Joi = require('joi');
const ApiError = require('./ApiError');

/**
 * Joi validation middleware factory.
 * Validates req.body, req.query, or req.params against a schema.
 *
 * Usage:
 *   router.post('/', validate(createTaskSchema), handler);
 *   router.get('/', validate(querySchema, 'query'), handler);
 */
const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
      errors: { wrap: { label: '' } },
    });

    if (error) {
      const message = error.details.map((d) => d.message).join('; ');
      throw ApiError.badRequest(message);
    }

    // Replace with validated + sanitized values
    req[source] = value;
    next();
  };
};

// ──────────────────────────────────────────────────────────
//  TASK SCHEMAS
// ──────────────────────────────────────────────────────────

const objectId = Joi.string().regex(/^[0-9a-fA-F]{24}$/).message('must be a valid ObjectId');

const createTaskSchema = Joi.object({
  boardId: objectId.required().messages({ 'any.required': 'boardId is required' }),
  listId: objectId.required().messages({ 'any.required': 'listId is required' }),
  title: Joi.string().trim().min(1).max(200).required()
    .messages({ 'any.required': 'Task title is required' }),
  description: Joi.string().trim().max(2000).allow('').default(''),
  priority: Joi.string().valid('low', 'medium', 'high', 'urgent').default('medium'),
  assignedTo: objectId.allow(null, ''),
  labels: Joi.array().items(Joi.string().trim().max(50)).max(10).default([]),
  dueDate: Joi.date().iso().allow(null),
});

const updateTaskSchema = Joi.object({
  title: Joi.string().trim().min(1).max(200),
  description: Joi.string().trim().max(2000).allow(''),
  priority: Joi.string().valid('low', 'medium', 'high', 'urgent'),
  assignedTo: objectId.allow(null, ''),
  labels: Joi.array().items(Joi.string().trim().max(50)).max(10),
  dueDate: Joi.date().iso().allow(null),
  status: Joi.string().valid('open', 'completed', 'archived'),
  order: Joi.number().integer().min(0),
}).min(1).messages({ 'object.min': 'At least one field must be provided' });

const moveTaskSchema = Joi.object({
  targetListId: objectId.required().messages({ 'any.required': 'targetListId is required' }),
  order: Joi.number().integer().min(0),
});

const assignTaskSchema = Joi.object({
  assignedTo: objectId.required().messages({ 'any.required': 'assignedTo (userId) is required' }),
});

// ──────────────────────────────────────────────────────────
//  LIST SCHEMAS
// ──────────────────────────────────────────────────────────

const createListSchema = Joi.object({
  boardId: objectId.required().messages({ 'any.required': 'boardId is required' }),
  name: Joi.string().trim().min(1).max(100).required()
    .messages({ 'any.required': 'List name is required' }),
  color: Joi.string().trim().max(20).default('#6B7280'),
});

const updateListSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100),
  color: Joi.string().trim().max(20),
  order: Joi.number().integer().min(0),
  status: Joi.string().valid('active', 'archived'),
}).min(1);

// ──────────────────────────────────────────────────────────
//  BOARD SCHEMAS
// ──────────────────────────────────────────────────────────

const createBoardSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).required()
    .messages({ 'any.required': 'Board name is required' }),
  description: Joi.string().trim().max(500).allow('').default(''),
});

// ──────────────────────────────────────────────────────────
//  QUERY / PAGINATION SCHEMA
// ──────────────────────────────────────────────────────────

const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().max(200).allow(''),
  priority: Joi.string().valid('low', 'medium', 'high', 'urgent'),
  status: Joi.string().valid('open', 'completed', 'archived'),
  assignedTo: objectId,
  sortBy: Joi.string().valid('createdAt', 'updatedAt', 'dueDate', 'priority', 'order', 'title').default('order'),
  sortOrder: Joi.string().valid('asc', 'desc').default('asc'),
});

const activityQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  action: Joi.string(),
  entityType: Joi.string().valid('Task', 'List', 'Board', 'Membership'),
  userId: objectId,
});

module.exports = {
  validate,
  // Task
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
  assignTaskSchema,
  // List
  createListSchema,
  updateListSchema,
  // Board
  createBoardSchema,
  // Query
  paginationSchema,
  activityQuerySchema,
};
