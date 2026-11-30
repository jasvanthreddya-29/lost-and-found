require('dotenv').config();
const { connectDB } = require('../config/db');
const User = require('../models/User');
const { Item } = require('../models/Item');
const Claim = require('../models/Claim');
const Notification = require('../models/Notification');

/**
 * Insert the initial demo users, 12 campus items, sample claims, and notifications.
 */
async function insertSampleData() {
  const users = await User.create([
    {
      name: 'Campus Admin',
      email: 'admin@saiuniversity.edu.in',
      password: 'AdminPassword@123',
      studentId: 'STAFF-001',
      department: 'Student Affairs & Security',
      phone: '+91 98400 00001',
      role: 'admin',
    },
    {
      name: 'Aarav Sharma',
      email: 'aarav.sharma@saiuniversity.edu.in',
      password: 'StudentPassword@123',
      studentId: 'SU2024CS014',
      department: 'Computer Science',
      phone: '+91 98400 11223',
      role: 'user',
    },
    {
      name: 'Diya Nair',
      email: 'diya.nair@saiuniversity.edu.in',
      password: 'StudentPassword@123',
      studentId: 'SU2024DS029',
      department: 'Data Science',
      phone: '+91 98400 44556',
      role: 'user',
    },
  ]);

  const [adminUser, aarav, diya] = users;

  const sampleItems = [
    {
      title: 'MacBook Air M2 Silver Charger & USB-C Cable',
      type: 'found',
      category: 'Electronics',
      description:
        'Found a 35W dual USB-C Apple power adapter with braided white cable left plugged into the wall socket near row 3.',
      building: 'Central Library',
      location: '2nd Floor Quiet Study Zone, Table 14',
      incidentDate: new Date('2026-11-26T15:30:00Z'),
      status: 'open',
      contactNote: 'Handed over to Library Front Desk.',
      reportedBy: diya._id,
    },
    {
      title: 'Sai University Student ID Card - B.Tech CSE',
      type: 'found',
      category: 'ID & Cards',
      description:
        'Blue lanyard with Sai University student ID card inside a transparent sleeve. Slightly scratched corner.',
      building: 'Cafeteria',
      location: 'Outdoor seating area near juice counter',
      incidentDate: new Date('2026-11-25T13:15:00Z'),
      status: 'claimed',
      contactNote: 'Available at Campus Security Gate.',
      reportedBy: aarav._id,
    },
    {
      title: 'Black Sony WH-1000XM5 Wireless Headphones',
      type: 'lost',
      category: 'Electronics',
      description:
        'Left inside a matte grey hard carrying case after the Web Technology lecture. Has a small circular sticker inside the lid.',
      building: 'Academic Block A',
      location: 'Room A-302, back row',
      incidentDate: new Date('2026-11-27T11:00:00Z'),
      status: 'open',
      contactNote: 'Please contact via campus email or drop at Block A reception.',
      reportedBy: aarav._id,
    },
    {
      title: 'Operating System Concepts Textbook (Silberschatz)',
      type: 'lost',
      category: 'Books & Notes',
      description:
        '10th Edition paperback with yellow sticky notes in Chapter 5 and handwritten margin notes in blue ink.',
      building: 'Academic Block B',
      location: 'Seminar Hall B-101',
      incidentDate: new Date('2026-11-24T16:45:00Z'),
      status: 'open',
      contactNote: 'Name written lightly on page 3.',
      reportedBy: diya._id,
    },
    {
      title: 'Honda Activa Keychain with Brass Owl Tag',
      type: 'found',
      category: 'Keys',
      description:
        'Single two-wheeler key attached to a dark brown leather strap and a small brass owl charm.',
      building: 'Parking Lot',
      location: 'Two-wheeler bay near Gate 2',
      incidentDate: new Date('2026-11-26T09:20:00Z'),
      status: 'open',
      contactNote: 'Deposited with Main Gate Security Office.',
      reportedBy: adminUser._id,
    },
    {
      title: 'Navy Blue Wildcraft Backpack with Lab Notebook',
      type: 'lost',
      category: 'Bags & Wallets',
      description:
        'Medium-sized navy backpack containing a spiral-bound DBMS lab notebook, steel water bottle, and scientific calculator.',
      building: 'Student Center',
      location: 'Indoor Lounge near Table Tennis area',
      incidentDate: new Date('2026-11-23T18:10:00Z'),
      status: 'open',
      contactNote: 'Urgently needed for upcoming lab assessment.',
      reportedBy: aarav._id,
    },
    {
      title: 'Casio FX-991EX ClassWiz Scientific Calculator',
      type: 'found',
      category: 'Electronics',
      description:
        'Black Casio scientific calculator found under the front podium desk after evening quiz.',
      building: 'Academic Block A',
      location: 'Lecture Hall A-105',
      incidentDate: new Date('2026-11-22T17:30:00Z'),
      status: 'resolved',
      contactNote: 'Returned after owner verified initials on back cover.',
      reportedBy: diya._id,
    },
    {
      title: 'Silver Analog Wristwatch with Brown Leather Strap',
      type: 'lost',
      category: 'Clothing & Accessories',
      description:
        'Minimalist silver dial watch removed before basketball practice and forgotten on the bench.',
      building: 'Sports Complex',
      location: 'Outdoor Basketball Court bleachers',
      incidentDate: new Date('2026-11-25T17:50:00Z'),
      status: 'open',
      contactNote: 'Reward of gratitude if found!',
      reportedBy: diya._id,
    },
    {
      title: 'Tan Faux-Leather Cardholder Wallet',
      type: 'found',
      category: 'Bags & Wallets',
      description:
        'Slim tan cardholder containing a metro smart card and two debit cards (no cash).',
      building: 'Main Gate',
      location: 'Shuttle bus boarding queue',
      incidentDate: new Date('2026-11-27T08:40:00Z'),
      status: 'open',
      contactNote: 'Kept safely at Main Gate security desk; ID check required.',
      reportedBy: adminUser._id,
    },
    {
      title: 'Dark Grey Hoodie (Size M) with Campus Fest Logo',
      type: 'found',
      category: 'Clothing & Accessories',
      description:
        'Left draped over seat C-18 after the Tech Symposium keynote session.',
      building: 'Auditorium',
      location: 'Main Auditorium, Row C',
      incidentDate: new Date('2026-11-21T19:00:00Z'),
      status: 'open',
      contactNote: 'Collected by Student Affairs office.',
      reportedBy: adminUser._id,
    },
    {
      title: 'SanDisk 64GB Metal USB Flash Drive',
      type: 'lost',
      category: 'Electronics',
      description:
        'Silver SanDisk Ultra Flair USB drive on a small black string loop. Contains project presentation slides.',
      building: 'Central Library',
      location: 'Computer Lab Workstation #12',
      incidentDate: new Date('2026-11-28T10:15:00Z'),
      status: 'open',
      contactNote: 'Root folder contains CS304 assignment files.',
      reportedBy: aarav._id,
    },
    {
      title: 'Hostel Room Key Bunch (3 Keys + Blue Tag)',
      type: 'lost',
      category: 'Keys',
      description:
        'Keyring with 3 silver keys and a translucent blue plastic tag labeled "B-4".',
      building: 'Hostel Block',
      location: 'Pathway between Hostel Block B and Dining Hall',
      incidentDate: new Date('2026-11-27T20:05:00Z'),
      status: 'open',
      contactNote: 'Please hand over to Hostel Warden desk.',
      reportedBy: diya._id,
    },
  ];

  const createdItems = await Item.insertMany(sampleItems);

  const idCardItem = createdItems[1];
  const calculatorItem = createdItems[6];
  const macbookCharger = createdItems[0];

  await Claim.create([
    {
      item: idCardItem._id,
      claimant: diya._id,
      message: 'This is my friend’s CSE ID card; the photo shows glasses and batch 2024.',
      proofDetails: 'Student ID starts with SU2024CS088.',
      contactInfo: 'diya.nair@saiuniversity.edu.in',
      status: 'approved',
      reviewedBy: aarav._id,
      reviewNote: 'Verified ID number with student.',
      reviewedAt: new Date('2026-11-26T10:00:00Z'),
    },
    {
      item: calculatorItem._id,
      claimant: aarav._id,
      message: 'I left my Casio FX-991EX in A-105 after the Systems quiz.',
      proofDetails: 'Initials "A.S." etched inside battery cover.',
      contactInfo: '+91 98400 11223',
      status: 'approved',
      reviewedBy: diya._id,
      reviewNote: 'Confirmed initials on back.',
      reviewedAt: new Date('2026-11-23T11:30:00Z'),
    },
    {
      item: macbookCharger._id,
      claimant: aarav._id,
      message: 'I forgot my 35W Apple dual USB-C adapter on the 2nd floor library desk.',
      proofDetails: 'Has tiny green tape mark near the USB-C plug.',
      contactInfo: 'aarav.sharma@saiuniversity.edu.in',
      status: 'pending',
    },
  ]);

  await Notification.create([
    {
      user: diya._id,
      title: 'New claim on "MacBook Air M2 Silver Charger & USB-C Cable"',
      message: 'Aarav Sharma submitted a claim for your found item.',
      type: 'claim_submitted',
      relatedItem: macbookCharger._id,
      isRead: false,
    },
    {
      user: aarav._id,
      title: 'Claim approved: "Casio FX-991EX ClassWiz Scientific Calculator"',
      message: 'Your claim was approved. Check item details for pickup notes.',
      type: 'claim_approved',
      relatedItem: calculatorItem._id,
      isRead: true,
    },
  ]);

  return { usersCount: users.length, itemsCount: createdItems.length };
}

/**
 * Automatically seed an empty database on first cloud/Render startup without overwriting existing records.
 */
async function seedIfEmpty() {
  const [userCount, itemCount] = await Promise.all([
    User.countDocuments(),
    Item.countDocuments(),
  ]);

  if (userCount === 0 && itemCount === 0) {
    const result = await insertSampleData();
    console.log(
      `Auto-seeded empty database with ${result.usersCount} users and ${result.itemsCount} items.`
    );
  }
}

async function runCliSeed() {
  try {
    await connectDB();
    console.log('Connected to MongoDB. Clearing existing data...');

    await Promise.all([
      Notification.deleteMany({}),
      Claim.deleteMany({}),
      Item.deleteMany({}),
      User.deleteMany({}),
    ]);

    const result = await insertSampleData();
    console.log(`Seeded ${result.usersCount} users, ${result.itemsCount} items, 3 claims, and 2 notifications.`);
    console.log('Demo Accounts:');
    console.log('  Admin: admin@saiuniversity.edu.in / AdminPassword@123');
    console.log('  Student 1: aarav.sharma@saiuniversity.edu.in / StudentPassword@123');
    console.log('  Student 2: diya.nair@saiuniversity.edu.in / StudentPassword@123');
    process.exit(0);
  } catch (err) {
    console.error('Seeding error:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  runCliSeed();
}

module.exports = { insertSampleData, seedIfEmpty };
