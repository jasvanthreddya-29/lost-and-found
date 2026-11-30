const express = require('express');
const { Item, CATEGORIES, BUILDINGS } = require('../models/Item');
const Claim = require('../models/Claim');
const Notification = require('../models/Notification');
const { protect, optionalAuth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractKeywords(text) {
  const stopWords = new Set([
    'lost', 'found', 'near', 'with', 'from', 'that', 'this', 'have', 'black',
    'white', 'blue', 'small', 'large', 'item', 'campus', 'university',
  ]);
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3 && !stopWords.has(word))
    .slice(0, 6);
}

// GET /api/items/meta - public metadata for dropdown filters
router.get('/meta', (req, res) => {
  res.json({
    success: true,
    categories: CATEGORIES,
    buildings: BUILDINGS,
  });
});

// GET /api/items/check-duplicates - duplicate & potential match alerts
router.get('/check-duplicates', async (req, res, next) => {
  try {
    const { title = '', category = '', type = '', building = '' } = req.query;
    const keywords = extractKeywords(title);

    if (!keywords.length && !category) {
      return res.json({ success: true, matches: [] });
    }

    const query = { status: { $ne: 'resolved' } };
    if (category && CATEGORIES.includes(category)) {
      query.category = category;
    }

    const orClauses = [];
    if (keywords.length) {
      const pattern = keywords.map(escapeRegex).join('|');
      orClauses.push({ title: { $regex: pattern, $options: 'i' } });
      orClauses.push({ description: { $regex: pattern, $options: 'i' } });
    }
    if (building && BUILDINGS.includes(building)) {
      orClauses.push({ building });
    }
    if (orClauses.length) {
      query.$or = orClauses;
    }

    const candidates = await Item.find(query)
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('reportedBy', 'name studentId');

    // Prioritize opposite listing type (possible match) or same type (possible duplicate)
    const annotated = candidates.map((item) => ({
      ...item.toObject(),
      matchKind: type && item.type !== type ? 'potential_match' : 'similar_listing',
    }));

    res.json({
      success: true,
      matches: annotated,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/mine - items reported by logged-in user
router.get('/mine', protect, async (req, res, next) => {
  try {
    const items = await Item.find({ reportedBy: req.user._id }).sort({ createdAt: -1 });
    const itemIds = items.map((i) => i._id);
    const claimCounts = await Claim.aggregate([
      { $match: { item: { $in: itemIds } } },
      {
        $group: {
          _id: '$item',
          total: { $sum: 1 },
          pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
        },
      },
    ]);

    const countMap = new Map(claimCounts.map((c) => [String(c._id), c]));
    const enriched = items.map((item) => {
      const counts = countMap.get(String(item._id)) || { total: 0, pending: 0 };
      return {
        ...item.toObject(),
        claimCount: counts.total,
        pendingClaimCount: counts.pending,
      };
    });

    res.json({
      success: true,
      data: enriched,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/items - search, filter, sort, paginate
router.get('/', async (req, res, next) => {
  try {
    const {
      q = '',
      type = '',
      category = '',
      building = '',
      location = '',
      status = '',
      sort = 'newest',
      page = 1,
      limit = 12,
    } = req.query;

    const filter = {};
    if (type && ['lost', 'found'].includes(type)) filter.type = type;
    if (category && CATEGORIES.includes(category)) filter.category = category;
    if (building && BUILDINGS.includes(building)) filter.building = building;
    if (status && ['open', 'claimed', 'resolved'].includes(status)) filter.status = status;

    if (location.trim()) {
      const locRegex = new RegExp(escapeRegex(location.trim()), 'i');
      filter.$and = filter.$and || [];
      filter.$and.push({ $or: [{ location: locRegex }, { building: locRegex }] });
    }

    if (q.trim()) {
      const kwRegex = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { title: kwRegex },
          { description: kwRegex },
          { location: kwRegex },
          { building: kwRegex },
          { category: kwRegex },
        ],
      });
    }

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      incident_newest: { incidentDate: -1, createdAt: -1 },
      incident_oldest: { incidentDate: 1, createdAt: 1 },
    };
    const sortOrder = sortMap[sort] || sortMap.newest;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [items, total] = await Promise.all([
      Item.find(filter)
        .sort(sortOrder)
        .skip(skip)
        .limit(limitNum)
        .populate('reportedBy', 'name studentId department'),
      Item.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: items,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/:id - single item details
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).populate(
      'reportedBy',
      'name email studentId department phone'
    );
    if (!item) {
      return next(new AppError('Item listing not found.', 404));
    }

    const isOwner = req.user && item.reportedBy && String(item.reportedBy._id) === String(req.user._id);
    const isAdmin = req.user && req.user.role === 'admin';

    const claimCount = await Claim.countDocuments({ item: item._id, status: { $ne: 'withdrawn' } });
    let claims = [];
    let myClaim = null;

    if (isOwner || isAdmin) {
      claims = await Claim.find({ item: item._id })
        .sort({ createdAt: -1 })
        .populate('claimant', 'name email studentId department phone');
    } else if (req.user) {
      myClaim = await Claim.findOne({
        item: item._id,
        claimant: req.user._id,
        status: { $ne: 'withdrawn' },
      }).sort({ createdAt: -1 });
    }

    // Hide reporter email/phone from unauthenticated visitors for privacy
    const itemObj = item.toObject();
    if (!req.user && itemObj.reportedBy) {
      delete itemObj.reportedBy.email;
      delete itemObj.reportedBy.phone;
    }

    res.json({
      success: true,
      data: {
        ...itemObj,
        claimCount,
        ...(isOwner || isAdmin ? { claims } : {}),
        ...(myClaim ? { myClaim } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/items - create a lost or found report
router.post('/', protect, upload.single('image'), async (req, res, next) => {
  try {
    const {
      title,
      type,
      category,
      description,
      building,
      location,
      incidentDate,
      contactNote,
      imageUrl,
    } = req.body;

    if (!title || !type || !category || !description || !building || !location || !incidentDate) {
      return next(
        new AppError(
          'Title, type, category, description, campus building, location, and date are required.',
          400
        )
      );
    }

    const parsedDate = new Date(incidentDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return next(new AppError('Please provide a valid date.', 400));
    }

    let finalImageUrl = '';
    if (req.file) {
      finalImageUrl = `/uploads/${req.file.filename}`;
    } else if (imageUrl && /^https?:\/\/.+|^\/uploads\/.+/i.test(String(imageUrl).trim())) {
      finalImageUrl = String(imageUrl).trim();
    }

    const item = await Item.create({
      title,
      type,
      category,
      description,
      building,
      location,
      incidentDate: parsedDate,
      imageUrl: finalImageUrl,
      contactNote: contactNote || '',
      reportedBy: req.user._id,
    });

    // Notify opposite-type reporters in the same category about a potential match
    const oppositeType = type === 'lost' ? 'found' : 'lost';
    const keywords = extractKeywords(title);
    if (keywords.length) {
      const pattern = keywords.map(escapeRegex).join('|');
      const potentialMatches = await Item.find({
        _id: { $ne: item._id },
        type: oppositeType,
        category,
        status: 'open',
        reportedBy: { $ne: req.user._id },
        $or: [
          { title: { $regex: pattern, $options: 'i' } },
          { description: { $regex: pattern, $options: 'i' } },
        ],
      }).limit(3);

      if (potentialMatches.length) {
        const notifications = potentialMatches.map((match) => ({
          user: match.reportedBy,
          title: `Potential ${type} match: ${item.title}`,
          message: `A new ${type} report "${item.title}" in ${item.building} may match your ${match.type} listing "${match.title}".`,
          type: 'potential_match',
          relatedItem: item._id,
        }));
        await Notification.insertMany(notifications);
      }
    }

    const populated = await item.populate('reportedBy', 'name studentId department');
    res.status(201).json({
      success: true,
      message: 'Item reported successfully.',
      data: populated,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/items/:id - update item listing (owner or admin only)
router.put('/:id', protect, upload.single('image'), async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      return next(new AppError('Item listing not found.', 404));
    }

    const isOwner = String(item.reportedBy) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return next(new AppError('You are not authorized to update this listing.', 403));
    }

    const allowedFields = [
      'title',
      'type',
      'category',
      'description',
      'building',
      'location',
      'incidentDate',
      'status',
      'contactNote',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        item[field] = req.body[field];
      }
    }

    if (req.file) {
      item.imageUrl = `/uploads/${req.file.filename}`;
    } else if (req.body.imageUrl !== undefined) {
      item.imageUrl = String(req.body.imageUrl).trim();
    }

    await item.save();
    const populated = await item.populate('reportedBy', 'name studentId department');

    res.json({
      success: true,
      message: 'Item updated successfully.',
      data: populated,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/items/:id - delete item listing (owner or admin only)
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      return next(new AppError('Item listing not found.', 404));
    }

    const isOwner = String(item.reportedBy) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return next(new AppError('You are not authorized to delete this listing.', 403));
    }

    await Promise.all([
      Claim.deleteMany({ item: item._id }),
      Notification.deleteMany({ relatedItem: item._id }),
      item.deleteOne(),
    ]);

    res.json({
      success: true,
      message: 'Item listing and related claims deleted.',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
