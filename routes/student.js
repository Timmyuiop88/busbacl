import express from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Apply authentication and student role requirement to all routes
router.use(authenticateToken);
router.use(requireRole(['STUDENT', 'ADMIN'])); // Allow admin for testing

// === TRIP VIEWING ===

// Get all active trips (for students to see available trips)
router.get('/trips', async (req, res) => {
  try {
    const { status, routeId } = req.query;

    // Build where clause
    const whereClause = {
      status: { in: ['SCHEDULED', 'IN_PROGRESS', 'DELAYED', 'AT_START_STOP', 'EN_ROUTE', 'AT_END_STOP', 'RETURNING'] }
    };

    if (status && status !== 'all') {
      whereClause.status = status;
    }

    if (routeId) {
      whereClause.routeId = routeId;
    }

    const trips = await prisma.trip.findMany({
      where: whereClause,
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        },
        driver: {
          select: {
            id: true,
            firstName: true,
            lastName: true
          }
        }
      },
      orderBy: { departureTime: 'asc' }
    });

    res.json(trips);
  } catch (error) {
    console.error('Error fetching trips:', error);
    res.status(500).json({ error: 'Failed to fetch trips' });
  }
});

// Get specific trip details
router.get('/trips/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const trip = await prisma.trip.findUnique({
      where: { id },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        },
        driver: {
          select: {
            id: true,
            firstName: true,
            lastName: true
          }
        }
      }
    });

    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    res.json(trip);
  } catch (error) {
    console.error('Error fetching trip:', error);
    res.status(500).json({ error: 'Failed to fetch trip details' });
  }
});

// Get all routes (for students to see available routes)
router.get('/routes', async (req, res) => {
  try {
    const routes = await prisma.route.findMany({
      where: { active: true },
      include: {
        startStop: true,
        endStop: true,
        _count: {
          select: { 
            trips: {
              where: {
                status: { in: ['SCHEDULED', 'IN_PROGRESS', 'DELAYED', 'AT_START_STOP', 'EN_ROUTE', 'AT_END_STOP', 'RETURNING'] }
              }
            }
          }
        }
      },
      orderBy: { name: 'asc' }
    });
    res.json(routes);
  } catch (error) {
    console.error('Error fetching routes:', error);
    res.status(500).json({ error: 'Failed to fetch routes' });
  }
});

// === PROFILE MANAGEMENT ===

// Get current user profile
router.get('/profile', async (req, res) => {
  try {
    const userId = req.user.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Update user profile
router.put('/profile', async (req, res) => {
  try {
    const userId = req.user.id;
    const { firstName, lastName, email } = req.body;

    // Validate input
    if (!firstName || !lastName || !email) {
      return res.status(400).json({ error: 'First name, last name, and email are required' });
    }

    // Check if email is already taken by another user
    const existingUser = await prisma.user.findFirst({
      where: {
        email,
        id: { not: userId }
      }
    });

    if (existingUser) {
      return res.status(400).json({ error: 'Email is already taken by another user' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        firstName,
        lastName,
        email
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        updatedAt: true
      }
    });

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Change password
router.patch('/profile/password', async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    // Validate input
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long' });
    }

    // Get current user
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify current password
    const isValidPassword = await bcrypt.compare(currentPassword, user.password);
    if (!isValidPassword) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedNewPassword
      }
    });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// === TRIP HISTORY ===

// Get trip history (completed trips - could be useful for students to see past trips)
router.get('/trips/history', async (req, res) => {
  try {
    const trips = await prisma.trip.findMany({
      where: {
        status: 'COMPLETED'
      },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        },
        driver: {
          select: {
            id: true,
            firstName: true,
            lastName: true
          }
        }
      },
      orderBy: { departureTime: 'desc' },
      take: 50 // Limit to last 50 completed trips
    });

    res.json(trips);
  } catch (error) {
    console.error('Error fetching trip history:', error);
    res.status(500).json({ error: 'Failed to fetch trip history' });
  }
});

export default router; 