const mongoose = require('mongoose');

const CATEGORIES = [
  'Electronics',
  'ID & Cards',
  'Books & Notes',
  'Keys',
  'Clothing & Accessories',
  'Bags & Wallets',
  'Other',
];

const BUILDINGS = [
  'Academic Block A',
  'Academic Block B',
  'Central Library',
  'Student Center',
  'Cafeteria',
  'Hostel Block',
  'Sports Complex',
  'Main Gate',
  'Auditorium',
  'Parking Lot',
  'Other',
];

const itemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Item name/title is required'],
      trim: true,
      minlength: [3, 'Item title must be at least 3 characters'],
      maxlength: [120, 'Item title cannot exceed 120 characters'],
    },
    type: {
      type: String,
      enum: {
        values: ['lost', 'found'],
        message: 'Listing type must be either lost or found',
      },
      required: [true, 'Listing type is required'],
    },
    category: {
      type: String,
      enum: {
        values: CATEGORIES,
        message: 'Please select a valid category',
      },
      required: [true, 'Category is required'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [1500, 'Description cannot exceed 1500 characters'],
    },
    building: {
      type: String,
      enum: {
        values: BUILDINGS,
        message: 'Please select a valid campus building',
      },
      required: [true, 'Campus building is required'],
    },
    location: {
      type: String,
      required: [true, 'Specific location is required'],
      trim: true,
      maxlength: [200, 'Location cannot exceed 200 characters'],
    },
    incidentDate: {
      type: Date,
      required: [true, 'Date lost or found is required'],
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['open', 'claimed', 'resolved'],
      default: 'open',
    },
    contactNote: {
      type: String,
      trim: true,
      maxlength: [250, 'Contact note cannot exceed 250 characters'],
      default: '',
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

itemSchema.index({ type: 1, category: 1, building: 1, status: 1 });
itemSchema.index({ createdAt: -1 });
itemSchema.index({ incidentDate: -1 });

const Item = mongoose.model('Item', itemSchema);

module.exports = { Item, CATEGORIES, BUILDINGS };
