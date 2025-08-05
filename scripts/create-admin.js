import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const prisma = new PrismaClient();

async function createAdmin() {
  try {
    const adminData = {
      email: 'admin@busapp.com',
      firstName: 'Admin',
      lastName: 'User',
      password: 'admin123', // Change this!
      role: 'ADMIN'
    };

    // Check if admin already exists
    const existingAdmin = await prisma.user.findUnique({
      where: { email: adminData.email }
    });

    if (existingAdmin) {
      console.log('Admin user already exists with email:', adminData.email);
      return;
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(adminData.password, 10);

    // Create admin user
    const admin = await prisma.user.create({
      data: {
        email: adminData.email,
        firstName: adminData.firstName,
        lastName: adminData.lastName,
        password: hashedPassword,
        role: adminData.role
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true
      }
    });

    console.log('Admin user created successfully:');
    console.log(admin);
    console.log('\nLogin credentials:');
    console.log('Email:', adminData.email);
    console.log('Password:', adminData.password);
    console.log('\n⚠️  IMPORTANT: Change the admin password immediately after first login!');

  } catch (error) {
    console.error('Error creating admin user:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Add a driver user as well
async function createDriver() {
  try {
    const driverData = {
      email: 'driver@busapp.com',
      firstName: 'Driver',
      lastName: 'User',
      password: 'driver123', // Change this!
      role: 'DRIVER'
    };

    // Check if driver already exists
    const existingDriver = await prisma.user.findUnique({
      where: { email: driverData.email }
    });

    if (existingDriver) {
      console.log('Driver user already exists with email:', driverData.email);
      return;
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(driverData.password, 10);

    // Create driver user
    const driver = await prisma.user.create({
      data: {
        email: driverData.email,
        firstName: driverData.firstName,
        lastName: driverData.lastName,
        password: hashedPassword,
        role: driverData.role
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true
      }
    });

    console.log('\nDriver user created successfully:');
    console.log(driver);
    console.log('\nLogin credentials:');
    console.log('Email:', driverData.email);
    console.log('Password:', driverData.password);

  } catch (error) {
    console.error('Error creating driver user:', error);
  }
}

async function main() {
  console.log('Creating initial users...\n');
  await createAdmin();
  await createDriver();
  console.log('\n✅ Setup complete!');
}

main()
  .catch(console.error)
  .finally(() => process.exit(0)); 