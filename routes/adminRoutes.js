const express = require('express');
const { Item } = require('../models/Item');
const Claim = require('../models/Claim');
const User = require('../models/User');
const { protect, authorizeRoles } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

// All admin routes require authentication and admin role
router.use(protect, authorizeRoles('admin'));

// GET /api/admin/stats - summary metrics and chart breakdowns
router.get('/stats', async (req, res, next) => {
  try {
    const [
      totalItems,
      lostCount,
      foundCount,
      openCount,
      claimedCount,
      resolvedCount,
      totalUsers,
      totalClaims,
      pendingClaims,
      approvedClaims,
      byCategory,
      byBuilding,
    ] = await Promise.all([
      Item.countDocuments(),
      Item.countDocuments({ type: 'lost' }),
      Item.countDocuments({ type: 'found' }),
      Item.countDocuments({ status: 'open' }),
      Item.countDocuments({ status: 'claimed' }),
      Item.countDocuments({ status: 'resolved' }),
      User.countDocuments(),
      Claim.countDocuments(),
      Claim.countDocuments({ status: 'pending' }),
      Claim.countDocuments({ status: 'approved' }),
      Item.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $project: { _id: 0, label: '$_id', count: 1 } },
        { $sort: { count: -1 } },
      ]),
      Item.aggregate([
        { $group: { _id: '$building', count: { $sum: 1 } } },
        { $project: { _id: 0, label: '$_id', count: 1 } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({
      success: true,
      stats: {
        totalItems,
        lostCount,
        foundCount,
        openCount,
        claimedCount,
        resolvedCount,
        totalUsers,
        totalClaims,
        pendingClaims,
        approvedClaims,
      },
      charts: {
        byCategory,
        byBuilding,
        byStatus: [
          { label: 'Open', count: openCount },
          { label: 'Claimed', count: claimedCount },
          { label: 'Resolved', count: resolvedCount },
        ],
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/claims - list all claims across campus
router.get('/claims', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && ['pending', 'approved', 'rejected', 'withdrawn'].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const claims = await Claim.find(filter)
      .sort({ createdAt: -1 })
      .populate('item', 'title type category building status')
      .populate('claimant', 'name email studentId department')
      .populate('reviewedBy', 'name email');

    res.json({
      success: true,
      data: claims,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/users - list registered users
router.get('/users', async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({
      success: true,
      data: users,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/items/:id/status - update any item's status
router.patch('/items/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['open', 'claimed', 'resolved'].includes(status)) {
      return next(new AppError('Status must be open, claimed, or resolved.', 400));
    }

    const item = await Item.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    ).populate('reportedBy', 'name email studentId');

    if (!item) {
      return next(new AppError('Item not found.', 404));
    }

    res.json({
      success: true,
      message: `Item status updated to ${status}.`,
      data: item,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
