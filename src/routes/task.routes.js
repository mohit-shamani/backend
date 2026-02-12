const express = require('express');
const router = express.Router();
const { asyncHandler } = require('../utils');
const ApiResponse = require('../utils/ApiResponse');
const taskService = require('../services/task.service');
const activityService = require('../services/activity.service');
const { requireTenant } = require('../middleware/tenantResolver');
const { memberOrAbove, adminOrAbove } = require('../middleware/role.middleware');
const {
  validate,
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
  assignTaskSchema,
  paginationSchema,
} = require('../utils/validator');

// All task routes require a valid tenant context
router.use(requireTenant);

// ──────────────────────────────────────────────────────────
//  POST /api/tasks — Create a task in a list
//  Body: { boardId, listId, title, description?, priority?, ... }
// ──────────────────────────────────────────────────────────
router.post(
  '/',
  memberOrAbove,
  validate(createTaskSchema),
  asyncHandler(async (req, res) => {
    const { boardId, listId, ...data } = req.body;
    const task = await taskService.createTask(req.tenantId, boardId, listId, req.user.id, data);
    ApiResponse.created(res, task, 'Task created');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/tasks/list/:listId — Get tasks for a list
//  Query: ?page=1&limit=20&search=keyword&priority=high&status=open&sortBy=order&sortOrder=asc
// ──────────────────────────────────────────────────────────
router.get(
  '/list/:listId',
  memberOrAbove,
  validate(paginationSchema, 'query'),
  asyncHandler(async (req, res) => {
    const result = await taskService.getTasksByList(req.tenantId, req.params.listId, req.query);
    ApiResponse.ok(res, result, 'Tasks retrieved');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/tasks/board/:boardId — Get all tasks for a board
//  Query: same pagination/filter params as above
// ──────────────────────────────────────────────────────────
router.get(
  '/board/:boardId',
  memberOrAbove,
  validate(paginationSchema, 'query'),
  asyncHandler(async (req, res) => {
    const result = await taskService.getTasksByBoard(req.tenantId, req.params.boardId, req.query);
    ApiResponse.ok(res, result, 'Tasks retrieved');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/tasks/:id — Get a single task
// ──────────────────────────────────────────────────────────
router.get(
  '/:id',
  memberOrAbove,
  asyncHandler(async (req, res) => {
    const task = await taskService.getTaskById(req.tenantId, req.params.id);
    ApiResponse.ok(res, task);
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/tasks/:id/activity — Get activity log for a task
// ──────────────────────────────────────────────────────────
router.get(
  '/:id/activity',
  memberOrAbove,
  asyncHandler(async (req, res) => {
    const { page = 1, limit = 10 } = req.query;
    const result = await activityService.getEntityActivity(
      req.tenantId,
      'Task',
      req.params.id,
      { page: Number(page), limit: Number(limit) }
    );
    ApiResponse.ok(res, result, 'Task activity retrieved');
  })
);

// ──────────────────────────────────────────────────────────
//  PATCH /api/tasks/:id — Update a task
// ──────────────────────────────────────────────────────────
router.patch(
  '/:id',
  memberOrAbove,
  validate(updateTaskSchema),
  asyncHandler(async (req, res) => {
    const task = await taskService.updateTask(req.tenantId, req.params.id, req.body, req.user.id);
    ApiResponse.ok(res, task, 'Task updated');
  })
);

// ──────────────────────────────────────────────────────────
//  PATCH /api/tasks/:id/assign — Assign a task to a user
//  Body: { assignedTo: "<userId>" }
// ──────────────────────────────────────────────────────────
router.patch(
  '/:id/assign',
  memberOrAbove,
  validate(assignTaskSchema),
  asyncHandler(async (req, res) => {
    const task = await taskService.assignTask(
      req.tenantId,
      req.params.id,
      req.body.assignedTo,
      req.user.id
    );
    ApiResponse.ok(res, task, 'Task assigned');
  })
);

// ──────────────────────────────────────────────────────────
//  PATCH /api/tasks/:id/move — Move a task to another list
//  Body: { targetListId, order? }
// ──────────────────────────────────────────────────────────
router.patch(
  '/:id/move',
  memberOrAbove,
  validate(moveTaskSchema),
  asyncHandler(async (req, res) => {
    const { targetListId, order } = req.body;
    const result = await taskService.moveTask(req.tenantId, req.params.id, targetListId, order, req.user.id);
    ApiResponse.ok(res, result, 'Task moved');
  })
);

// ──────────────────────────────────────────────────────────
//  DELETE /api/tasks/:id — Delete a task
// ──────────────────────────────────────────────────────────
router.delete(
  '/:id',
  adminOrAbove,
  asyncHandler(async (req, res) => {
    const task = await taskService.deleteTask(req.tenantId, req.params.id, req.user.id);
    ApiResponse.ok(res, task, 'Task deleted');
  })
);

module.exports = router;
