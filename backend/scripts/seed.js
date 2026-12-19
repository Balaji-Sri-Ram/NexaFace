require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Employee = require('../models/Employee');
const AttendanceSettings = require('../models/AttendanceSettings');

async function seed() {
  await connectDB();
  await AttendanceSettings.getSettings();

  const users = [
    {
      employeeId: 'NF-ADMIN-001',
      name: 'Elena Vance',
      email: 'admin@nexaface.io',
      password: 'Admin@123',
      role: 'admin',
      department: 'People Operations',
      designation: 'HR & Security Director',
      biometricConsent: true,
      biometricConsentAt: new Date(),
      isActive: true,
    },
    {
      employeeId: 'NF-ENG-101',
      name: 'Arjun Mehta',
      email: 'arjun@nexaface.io',
      password: 'Employee@123',
      role: 'employee',
      department: 'Engineering',
      designation: 'Senior Systems Engineer',
      biometricConsent: true,
      biometricConsentAt: new Date(),
      isActive: true,
    },
    {
      employeeId: 'NF-DES-102',
      name: 'Clara Lin',
      email: 'clara@nexaface.io',
      password: 'Employee@123',
      role: 'employee',
      department: 'Product Design',
      designation: 'Lead Product Designer',
      biometricConsent: true,
      biometricConsentAt: new Date(),
      isActive: true,
    },
  ];

  for (const u of users) {
    const exists = await Employee.findOne({ email: u.email });
    if (!exists) {
      await Employee.create(u);
      console.log(`Seeded ${u.role}: ${u.email}`);
    } else {
      console.log(`Already exists: ${u.email}`);
    }
  }

  await mongoose.disconnect();
  console.log('Seed complete.');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
