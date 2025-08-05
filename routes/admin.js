import express from 'express';
import { prisma } from '../index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Apply authentication and admin role requirement to all routes
router.use(authenticateToken);
router.use(requireRole(['ADMIN']));

// === BUS STOPS MANAGEMENT ===

// Get all bus stops
router.get('/bus-stops', async (req, res) => {
  try {
    const busStops = await prisma.busStop.findMany({
      orderBy: { name: 'asc' }
    });
    res.json(busStops);
  } catch (error) {
    console.error('Error fetching bus stops:', error);
    res.status(500).json({ error: 'Failed to fetch bus stops' });
  }
});

// Create new bus stop
router.post('/bus-stops', async (req, res) => {
  try {
    const { name, location } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Bus stop name is required' });
    }

    const busStop = await prisma.busStop.create({
      data: {
        name,
        location
      }
    });

    res.status(201).json({
      message: 'Bus stop created successfully',
      busStop
    });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Bus stop with this name already exists' });
    }
    console.error('Error creating bus stop:', error);
    res.status(500).json({ error: 'Failed to create bus stop' });
  }
});

// Update bus stop
router.put('/bus-stops/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, location } = req.body;

    const busStop = await prisma.busStop.update({
      where: { id },
      data: {
        name,
        location
      }
    });

    res.json({
      message: 'Bus stop updated successfully',
      busStop
    });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Bus stop not found' });
    }
    console.error('Error updating bus stop:', error);
    res.status(500).json({ error: 'Failed to update bus stop' });
  }
});

// Delete bus stop
router.delete('/bus-stops/:id', async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.busStop.delete({
      where: { id }
    });

    res.json({ message: 'Bus stop deleted successfully' });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Bus stop not found' });
    }
    console.error('Error deleting bus stop:', error);
    res.status(500).json({ error: 'Failed to delete bus stop' });
  }
});

// === ROUTES MANAGEMENT ===

// Get all routes
router.get('/routes', async (req, res) => {
  try {
    const routes = await prisma.route.findMany({
      include: {
        startStop: true,
        endStop: true,
        _count: {
          select: { trips: true }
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

// Create new route
router.post('/routes', async (req, res) => {
  try {
    const { startStopId, endStopId, isRoundTrip = false } = req.body;

    if (!startStopId || !endStopId) {
      return res.status(400).json({ error: 'Start stop and end stop are required' });
    }

    if (startStopId === endStopId) {
      return res.status(400).json({ error: 'Start stop and end stop cannot be the same' });
    }

    // Get bus stop names for route name generation
    const [startStop, endStop] = await Promise.all([
      prisma.busStop.findUnique({ where: { id: startStopId } }),
      prisma.busStop.findUnique({ where: { id: endStopId } })
    ]);

    if (!startStop || !endStop) {
      return res.status(400).json({ error: 'Invalid start or end stop' });
    }

    const routeName = `${startStop.name} - ${endStop.name}${isRoundTrip ? ' (Round Trip)' : ''}`;

    const route = await prisma.route.create({
      data: {
        name: routeName,
        startStopId,
        endStopId,
        isRoundTrip
      },
      include: {
        startStop: true,
        endStop: true
      }
    });

    res.status(201).json({
      message: 'Route created successfully',
      route
    });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Route with this name already exists' });
    }
    console.error('Error creating route:', error);
    res.status(500).json({ error: 'Failed to create route' });
  }
});

// Update route
router.put('/routes/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { startStopId, endStopId, isRoundTrip, active } = req.body;

    // If changing stops, validate and update name
    let updateData = { isRoundTrip, active };

    if (startStopId && endStopId) {
      if (startStopId === endStopId) {
        return res.status(400).json({ error: 'Start stop and end stop cannot be the same' });
      }

      const [startStop, endStop] = await Promise.all([
        prisma.busStop.findUnique({ where: { id: startStopId } }),
        prisma.busStop.findUnique({ where: { id: endStopId } })
      ]);

      if (!startStop || !endStop) {
        return res.status(400).json({ error: 'Invalid start or end stop' });
      }

      const routeName = `${startStop.name} - ${endStop.name}${isRoundTrip ? ' (Round Trip)' : ''}`;
      updateData = {
        ...updateData,
        startStopId,
        endStopId,
        name: routeName
      };
    }

    const route = await prisma.route.update({
      where: { id },
      data: updateData,
      include: {
        startStop: true,
        endStop: true
      }
    });

    res.json({
      message: 'Route updated successfully',
      route
    });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Route not found' });
    }
    console.error('Error updating route:', error);
    res.status(500).json({ error: 'Failed to update route' });
  }
});

// Delete route
router.delete('/routes/:id', async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.route.delete({
      where: { id }
    });

    res.json({ message: 'Route deleted successfully' });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Route not found' });
    }
    console.error('Error deleting route:', error);
    res.status(500).json({ error: 'Failed to delete route' });
  }
});

export default router; 