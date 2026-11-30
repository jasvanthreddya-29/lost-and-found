const express = require('express');
const Claim = require('../models/Claim');
const { Item } = require('../models/Item');
const Notification = require('../models/Notification');
const { protect } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

// POST /api/claims - submit a claim on a lost or found item
router.post('/', protect, async (req, res, next) => {
  try {
    const { itemId, message, proofDetails = '', contactInfo } = req.body;

    if (!itemId || !message || !contactInfo) {
      return next(new AppError('Item ID, claim message, and contact information are required.', 400));
    }

    const item = await Item.findById(itemId);
    if (!item) {
      return next(new AppError('Item listing not found.', 404));
    }

    if (item.status === 'resolved') {
      return next(new AppError('This item has already been resolved and cannot receive new claims.', 400));
    }

    if (String(item.reportedBy) === String(req.user._id)) {
      return next(new AppError('You cannot submit a claim on your own listing.', 400));
    }

    const existingClaim = await Claim.findOne({
      item: item._id,
      claimant: req.user._id,
      status: { $in: ['pending', 'approved'] },
    });

    if (existingClaim) {
      return next(new AppError('You already have an active claim on this item.', 409));
    }

    const claim = await Claim.create({
      item: item._id,
      claimant: req.user._id,
      message,
      proofDetails,
      contactInfo,
    });

    await Notification.create({
      user: item.reportedBy,
      title: `New claim on "${item.title}"`,
      message: `${req.user.name} submitted a claim for your ${item.type} item "${item.title}".`,
      type: 'claim_submitted',
      relatedItem: item._id,
    });

    const populated = await claim.populate([
      { path: 'item', select: 'title type category building status' },
      { path: 'claimant', select: 'name email studentId department' },
    ]);

    res.status(201).json({
      success: true,
      message: 'Claim submitted successfully.',
      data: populated,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/claims/mine - claims submitted by the logged-in user
router.get('/mine', protect, async (req, res, next) => {
  try {
    const claims = await Claim.find({ claimant: req.user._id })
      .sort({ createdAt: -1 })
      .populate({
        path: 'item',
        select: 'title type category building location status incidentDate imageUrl reportedBy',
        populate: { path: 'reportedBy', select: 'name studentId' },
      });

    res.json({
      success: true,
      data: claims,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/claims/received - claims received on items reported by the logged-in user
router.get('/received', protect, async (req, res, next) => {
  try {
    const myItems = await Item.find({ reportedBy: req.user._id }).select('_id');
    const itemIds = myItems.map((i) => i._id);

    const claims = await Claim.find({ item: { $in: itemIds } })
      .sort({ createdAt: -1 })
      .populate('item', 'title type category building status')
      .populate('claimant', 'name email studentId department phone');

    res.json({
      success: true,
      data: claims,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/claims/:id/status - approve, reject, or withdraw a claim
router.patch('/:id/status', protect, async (req, res, next) => {
  try {
    const { status, reviewNote = '' } = req.body;
    if (!['approved', 'rejected', 'withdrawn'].includes(status)) {
      return next(new AppError('Status must be approved, rejected, or withdrawn.', 400));
    }

    const claim = await Claim.findById(req.params.id).populate('item');
    if (!claim || !claim.item) {
      return next(new AppError('Claim or associated item not found.', 404));
    }

    const isClaimant = String(claim.claimant) === String(req.user._id);
    const isItemOwner = String(claim.item.reportedBy) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (status === 'withdrawn') {
      if (!isClaimant && !isAdmin) {
        return next(new AppError('Only the claimant can withdraw this claim.', 403));
      }
      if (claim.status !== 'pending') {
        return next(new AppError('Only pending claims can be withdrawn.', 400));
      }
      claim.status = 'withdrawn';
      await claim.save();
      return res.json({
        success: true,
        message: 'Claim withdrawn.',
        data: claim,
      });
    }

    // Approve / Reject requires item owner or admin
    if (!isItemOwner && !isAdmin) {
      return next(new AppError('Only the item reporter or an admin can review claims.', 403));
    }

    if (claim.status !== 'pending') {
      return next(new AppError(`This claim has already been ${claim.status} and cannot be modified.`, 400));
    }

    claim.status = status;
    claim.reviewNote = String(reviewNote).trim();
    claim.reviewedBy = req.user._id;
    claim.reviewedAt = new Date();
    await claim.save();

    if (status === 'approved') {
      await Item.findByIdAndUpdate(claim.item._id, { status: 'claimed' });

      // Automatically reject other pending claims on the same item
      const otherPending = await Claim.find({
        item: claim.item._id,
        _id: { $ne: claim._id },
        status: 'pending',
      });

      if (otherPending.length) {
        await Claim.updateMany(
          { _id: { $in: otherPending.map((c) => c._id) } },
          {
            status: 'rejected',
            reviewNote: 'Another claim was approved for this item.',
            reviewedBy: req.user._id,
            reviewedAt: new Date(),
          }
        );

        await Notification.insertMany(
          otherPending.map((other) => ({
            user: other.claimant,
            title: `Claim update for "${claim.item.title}"`,
            message: `Your claim on "${claim.item.title}" was closed because another claim was approved.`,
            type: 'claim_rejected',
            relatedItem: claim.item._id,
          }))
        );
      }
    }

    await Notification.create({
      user: claim.claimant,
      title: `Claim ${status}: "${claim.item.title}"`,
      message:
        status === 'approved'
          ? `Your claim on "${claim.item.title}" was approved! Check your dashboard for next steps.`
          : `Your claim on "${claim.item.title}" was rejected.${claim.reviewNote ? ` Note: ${claim.reviewNote}` : ''}`,
      type: status === 'approved' ? 'claim_approved' : 'claim_rejected',
      relatedItem: claim.item._id,
    });

    const populated = await Claim.findById(claim._id)
      .populate('item', 'title type category building status')
      .populate('claimant', 'name email studentId department');

    res.json({
      success: true,
      message: `Claim ${status} successfully.`,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
