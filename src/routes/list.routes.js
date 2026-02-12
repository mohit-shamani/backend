const express = require('express');
const router = express.Router();
const { asyncHandler } = require('../utils');
const ApiResponse = require('../utils/ApiResponse');
const listService = require('../services/list.service');
const { requireTenant } = require('../middleware/tenantResolver');
const { memberOrAbove, adminOrAbove } = require('../middleware/role.middleware');

// All list routes require a valid tenant context
router.use(requireTenant);

// ──────────────────────────────────────────────────────────
//  POST /api/lists — Create a list in a board
//  Body: { boardId, name, color? }
// ──────────────────────────────────────────────────────────
router.post(
  '/',
  memberOrAbove,
  asyncHandler(async (req, res) => {
    const { boardId, ...data } = req.body;
    if (!boardId) return ApiResponse.ok(res, null, 'boardId is required');
    const list = await listService.createList(req.tenantId, boardId, req.user.id, data);
    ApiResponse.created(res, list, 'List created');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/lists/board/:boardId — Get all lists for a board
// ──────────────────────────────────────────────────────────
router.get(
  '/board/:boardId',
  memberOrAbove,
  asyncHandler(async (req, res) => {
    const lists = await listService.getListsByBoard(req.tenantId, req.params.boardId);
    ApiResponse.ok(res, lists, 'Lists retrieved');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/lists/:id — Get a single list
// ──────────────────────────────────────────────────────────
router.get(
  '/:id',
  memberOrAbove,
  asyncHandler(async (req, res) => {
    const list = await listService.getListById(req.tenantId, req.params.id);
    ApiResponse.ok(res, list);
  })
);

// ──────────────────────────────────────────────────────────
//  PATCH /api/lists/:id — Update a list
// ──────────────────────────────────────────────────────────
router.patch(
  '/:id',
  adminOrAbove,
  asyncHandler(async (req, res) => {
    const list = await listService.updateList(req.tenantId, req.params.id, req.body);
    ApiResponse.ok(res, list, 'List updated');
  })
);

// ──────────────────────────────────────────────────────────
//  PATCH /api/lists/board/:boardId/reorder — Reorder lists
//  Body: { orderedItems: [{ listId, order }] }
// ──────────────────────────────────────────────────────────
router.patch(
  '/board/:boardId/reorder',
  adminOrAbove,
  asyncHandler(async (req, res) => {
    const lists = await listService.reorderLists(
      req.tenantId,
      req.params.boardId,
      req.body.orderedItems
    );
    ApiResponse.ok(res, lists, 'Lists reordered');
  })
);

// ──────────────────────────────────────────────────────────
//  DELETE /api/lists/:id — Delete a list
// ──────────────────────────────────────────────────────────
router.delete(
  '/:id',
  adminOrAbove,
  asyncHandler(async (req, res) => {
    const list = await listService.deleteList(req.tenantId, req.params.id);
    ApiResponse.ok(res, list, 'List deleted');
  })
);

module.exports = router;
