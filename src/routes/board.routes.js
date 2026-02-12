const express = require('express');
const router = express.Router();
const { asyncHandler } = require('../utils');
const ApiResponse = require('../utils/ApiResponse');
const boardService = require('../services/board.service');
const { requireTenant } = require('../middleware/tenantResolver');
const { memberOrAbove, adminOrAbove } = require('../middleware/role.middleware');

// All board routes require a valid tenant context + active membership
router.use(requireTenant);

// ──────────────────────────────────────────────────────────
//  POST /api/boards — Create a board (any member)
// ──────────────────────────────────────────────────────────
router.post(
  '/',
  memberOrAbove,
  asyncHandler(async (req, res) => {
    const board = await boardService.createBoard(
      req.tenantId,
      req.user.id,
      req.body
    );
    ApiResponse.created(res, board, 'Board created');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/boards — List all boards for the tenant (any member)
// ──────────────────────────────────────────────────────────
router.get(
  '/',
  memberOrAbove,
  asyncHandler(async (req, res) => {
    const boards = await boardService.getBoards(req.tenantId);
    ApiResponse.ok(res, boards, 'Boards retrieved');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/boards/:id — Get a single board (any member)
// ──────────────────────────────────────────────────────────
router.get(
  '/:id',
  memberOrAbove,
  asyncHandler(async (req, res) => {
    const board = await boardService.getBoardById(req.tenantId, req.params.id);
    ApiResponse.ok(res, board);
  })
);

// ──────────────────────────────────────────────────────────
//  PATCH /api/boards/:id — Update a board (admin or above)
// ──────────────────────────────────────────────────────────
router.patch(
  '/:id',
  adminOrAbove,
  asyncHandler(async (req, res) => {
    const board = await boardService.updateBoard(
      req.tenantId,
      req.params.id,
      req.body
    );
    ApiResponse.ok(res, board, 'Board updated');
  })
);

// ──────────────────────────────────────────────────────────
//  DELETE /api/boards/:id — Delete a board (admin or above)
// ──────────────────────────────────────────────────────────
router.delete(
  '/:id',
  adminOrAbove,
  asyncHandler(async (req, res) => {
    const board = await boardService.deleteBoard(req.tenantId, req.params.id);
    ApiResponse.ok(res, board, 'Board deleted');
  })
);

module.exports = router;
