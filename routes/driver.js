import express from 'express';
import { prisma } from '../index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Apply authentication and driver role requirement to all routes
router.use(authenticateToken);
router.use(requireRole(['DRIVER', 'ADMIN']));

// === ROUTES VIEW ===

// Get all available routes
router.get('/routes', async (req, res) => {
  try {
    const routes = await prisma.route.findMany({
      where: { active: true },
      include: {
        startStop: true,
        endStop: true
      },
      orderBy: { name: 'asc' }
    });
    res.json(routes);
  } catch (error) {
    console.error('Error fetching routes:', error);
    res.status(500).json({ error: 'Failed to fetch routes' });
  }
});

// === TRIP MANAGEMENT ===

// Get driver's trips
router.get('/trips', async (req, res) => {
  try {
    const { status } = req.query;
    const driverId = req.user.id;

    const whereClause = { driverId };
    if (status) {
      whereClause.status = status;
    }

    const trips = await prisma.trip.findMany({
      where: whereClause,
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        }
      },
      orderBy: { departureTime: 'desc' }
    });

    res.json(trips);
  } catch (error) {
    console.error('Error fetching trips:', error);
    res.status(500).json({ error: 'Failed to fetch trips' });
  }
});

// Create new trip (immediate or scheduled)
router.post('/trips', async (req, res) => {
  try {
    const { routeId, departureTime, isScheduled } = req.body;
    const driverId = req.user.id;

    if (!routeId) {
      return res.status(400).json({ error: 'Route ID is required' });
    }

    // Validate route exists and is active
    const route = await prisma.route.findFirst({
      where: { id: routeId, active: true },
      include: {
        startStop: true,
        endStop: true
      }
    });

    if (!route) {
      return res.status(400).json({ error: 'Invalid or inactive route' });
    }

    // Determine departure time
    let tripDepartureTime;
    let tripIsScheduled = false;

    if (isScheduled && departureTime) {
      // Scheduled trip
      tripDepartureTime = new Date(departureTime);
      tripIsScheduled = true;

      // Validate departure time is in the future
      if (tripDepartureTime <= new Date()) {
        return res.status(400).json({ error: 'Departure time must be in the future' });
      }
    } else {
      // Immediate trip (now)
      tripDepartureTime = new Date();
      tripIsScheduled = false;
    }

    const trip = await prisma.trip.create({
      data: {
        routeId,
        driverId,
        departureTime: tripDepartureTime,
        isScheduled: tripIsScheduled,
        status: tripIsScheduled ? 'SCHEDULED' : 'IN_PROGRESS'
      },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        }
      }
    });

    res.status(201).json({
      message: 'Trip created successfully',
      trip
    });
  } catch (error) {
    console.error('Error creating trip:', error);
    res.status(500).json({ error: 'Failed to create trip' });
  }
});

// Start a scheduled trip
router.patch('/trips/:id/start', async (req, res) => {
  try {
    const { id } = req.params;
    const driverId = req.user.id;

    const trip = await prisma.trip.findFirst({
      where: { 
        id, 
        driverId,
        status: 'SCHEDULED'
      },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        }
      }
    });

    if (!trip) {
      return res.status(404).json({ error: 'Scheduled trip not found' });
    }

    const updatedTrip = await prisma.trip.update({
      where: { id },
      data: {
        status: 'IN_PROGRESS',
        departureTime: new Date() // Update to actual start time
      },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        }
      }
    });

    res.json({
      message: 'Trip started successfully',
      trip: updatedTrip
    });
  } catch (error) {
    console.error('Error starting trip:', error);
    res.status(500).json({ error: 'Failed to start trip' });
  }
});

// Update trip status (5 standard updates)
router.patch('/trips/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const driverId = req.user.id;

    // Define allowed status updates
    const allowedStatuses = [
      'DELAYED',
      'AT_START_STOP', 
      'EN_ROUTE',
      'AT_END_STOP',
      'RETURNING'
    ];

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({ 
        error: 'Invalid status. Allowed statuses are: ' + allowedStatuses.join(', ')
      });
    }

    const trip = await prisma.trip.findFirst({
      where: { 
        id, 
        driverId,
        status: { in: ['SCHEDULED', 'IN_PROGRESS', 'DELAYED', 'AT_START_STOP', 'EN_ROUTE', 'AT_END_STOP', 'RETURNING'] }
      },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        }
      }
    });

    if (!trip) {
      return res.status(404).json({ error: 'Active trip not found or cannot be updated' });
    }

    const updatedTrip = await prisma.trip.update({
      where: { id },
      data: {
        status: status
      },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        }
      }
    });

    // Get status message for response
    const statusMessages = {
      'DELAYED': 'Trip marked as delayed',
      'AT_START_STOP': 'Trip status updated - waiting at start stop',
      'EN_ROUTE': 'Trip status updated - en route to destination',
      'AT_END_STOP': 'Trip status updated - reached destination',
      'RETURNING': 'Trip status updated - returning from destination'
    };

    res.json({
      message: statusMessages[status],
      trip: updatedTrip
    });
  } catch (error) {
    console.error('Error updating trip status:', error);
    res.status(500).json({ error: 'Failed to update trip status' });
  }
});

// Complete a trip
router.patch('/trips/:id/complete', async (req, res) => {
  try {
    const { id } = req.params;
    const driverId = req.user.id;

    const trip = await prisma.trip.findFirst({
      where: { 
        id, 
        driverId,
        status: 'IN_PROGRESS'
      },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        }
      }
    });

    if (!trip) {
      return res.status(404).json({ error: 'Active trip not found' });
    }

    const updatedTrip = await prisma.trip.update({
      where: { id },
      data: {
        status: 'COMPLETED'
      },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        }
      }
    });

    res.json({
      message: 'Trip completed successfully',
      trip: updatedTrip
    });
  } catch (error) {
    console.error('Error completing trip:', error);
    res.status(500).json({ error: 'Failed to complete trip' });
  }
});

// Cancel a trip
router.patch('/trips/:id/cancel', async (req, res) => {
  try {
    const { id } = req.params;
    const driverId = req.user.id;

    const trip = await prisma.trip.findFirst({
      where: { 
        id, 
        driverId,
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] }
      },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        }
      }
    });

    if (!trip) {
      return res.status(404).json({ error: 'Trip not found or cannot be cancelled' });
    }

    const updatedTrip = await prisma.trip.update({
      where: { id },
      data: {
        status: 'CANCELLED'
      },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
          }
        }
      }
    });

    res.json({
      message: 'Trip cancelled successfully',
      trip: updatedTrip
    });
  } catch (error) {
    console.error('Error cancelling trip:', error);
    res.status(500).json({ error: 'Failed to cancel trip' });
  }
});

// Get trip details
router.get('/trips/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const driverId = req.user.id;

    const trip = await prisma.trip.findFirst({
      where: { id, driverId },
      include: {
        route: {
          include: {
            startStop: true,
            endStop: true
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
    res.status(500).json({ error: 'Failed to fetch trip' });
  }
});

export default router; 