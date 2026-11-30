const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

function signToken(userId) {
  const secret = process.env.JWT_SECRET || 'dev_fallback_secret_change_in_prod';
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign({ id: userId }, secret, { expiresIn });
}

function serializeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    studentId: user.studentId,
    department: user.department,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt,
  };
}

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, studentId, department, phone } = req.body;

    if (!name || !email || !password) {
      return next(new AppError('Name, email, and password are required.', 400));
    }

    if (String(password).length < 6) {
      return next(new AppError('Password must be at least 6 characters long.', 400));
    }

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    // Always force role to 'user' on public registration to prevent privilege escalation
    const user = await User.create({
      name,
      email,
      password,
      studentId: studentId || '',
      department: department || '',
      phone: phone || '',
      role: 'user',
    });

    const token = signToken(user._id);
    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return next(new AppError('Email and password are required.', 400));
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const isMatch = await user.comparePassword(String(password));
    if (!isMatch) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const token = signToken(user._id);
    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({
    success: true,
    user: serializeUser(req.user),
  });
});

// PATCH /api/auth/me
router.patch('/me', protect, async (req, res, next) => {
  try {
    const { name, studentId, department, phone } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = String(name).trim();
    if (studentId !== undefined) updates.studentId = String(studentId).trim();
    if (department !== undefined) updates.department = String(department).trim();
    if (phone !== undefined) updates.phone = String(phone).trim();

    const updated = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    res.json({
      success: true,
      message: 'Profile updated.',
      user: serializeUser(updated),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
