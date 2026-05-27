/**
 * ServiConnect — Real-Time Notification Service
 * 
 * WebSocket server for geospatial ticket alerts, bid notifications,
 * chat messages, and KYC status updates.
 * 
 * Events:
 * - freelancers:register     → Freelancer joins with location
 * - freelancers:unregister   → Freelancer leaves
 * - ticket:created           → New service ticket (broadcast to nearby freelancers)
 * - ticket:bidding_closed    → Ticket reached max bids
 * - bid:submitted            → New bid on a ticket (notify client)
 * - bid:accepted             → Client accepted a bid (notify freelancer)
 * - chat:message             → New chat message
 * - kyc:status_changed       → KYC verification result
 */

import { createServer } from 'http'
import { Server } from 'socket.io'

const httpServer = createServer()
const io = new Server(httpServer, {
  path: '/',
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  },
  pingTimeout: 60000,
  pingInterval: 25000,
})

// ============================================================================
// Types
// ============================================================================

interface FreelancerLocation {
  socketId: string
  userId: string
  latitude: number
  longitude: number
  skills: string[]
  isVerified: boolean
}

interface ClientConnection {
  socketId: string
  userId: string
  role: string
}

// ============================================================================
// In-Memory State
// ============================================================================

const onlineFreelancers = new Map<string, FreelancerLocation>()
const onlineClients = new Map<string, ClientConnection>()

// ============================================================================
// Geospatial Utility — Haversine Formula (km)
// ============================================================================

function haversineDistance(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371 // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

// ============================================================================
// Find Nearby Freelancers
// ============================================================================

function findNearbyFreelancers(
  latitude: number,
  longitude: number,
  radiusKm: number = 10,
  category?: string
): FreelancerLocation[] {
  const results: FreelancerLocation[] = []

  for (const freelancer of onlineFreelancers.values()) {
    if (!freelancer.isVerified) continue

    const distance = haversineDistance(
      latitude, longitude,
      freelancer.latitude, freelancer.longitude
    )

    if (distance <= radiusKm) {
      // If category filter, check skills match
      if (category && !freelancer.skills.includes(category)) continue
      results.push({ ...freelancer, skills: freelancer.skills })
    }
  }

  return results.sort((a, b) => {
    const distA = haversineDistance(latitude, longitude, a.latitude, a.longitude)
    const distB = haversineDistance(latitude, longitude, b.latitude, b.longitude)
    return distA - distB
  })
}

// ============================================================================
// Event Handlers
// ============================================================================

io.on('connection', (socket) => {
  console.log(`[ServiConnect] Client connected: ${socket.id}`)

  // ----- Freelancer Registration -----
  socket.on('freelancers:register', (data: {
    userId: string
    latitude: number
    longitude: number
    skills: string[]
    isVerified: boolean
  }) => {
    const { userId, latitude, longitude, skills, isVerified } = data
    onlineFreelancers.set(socket.id, {
      socketId: socket.id,
      userId,
      latitude,
      longitude,
      skills,
      isVerified
    })
    console.log(`[ServiConnect] Freelancer ${userId} registered at (${latitude}, ${longitude}) — ${skills.length} skills, verified: ${isVerified}`)
    console.log(`[ServiConnect] Total online freelancers: ${onlineFreelancers.size}`)
  })

  // ----- Client Registration -----
  socket.on('clients:register', (data: {
    userId: string
    role: string
  }) => {
    onlineClients.set(socket.id, { socketId: socket.id, userId: data.userId, role: data.role })
    console.log(`[ServiConnect] Client ${data.userId} registered (role: ${data.role})`)
  })

  // ----- New Service Ticket Created (Core: Marketplace Inverso) -----
  socket.on('ticket:created', (data: {
    ticketId: string
    clientId: string
    title: string
    category: string
    latitude: number
    longitude: number
    locationName?: string
    budgetMin?: number
    budgetMax?: number
    urgency?: string
    maxBids?: number
    description?: string
  }) => {
    const { ticketId, title, category, latitude, longitude, locationName, budgetMin, budgetMax, urgency, maxBids, description } = data

    // Find verified freelancers within 10km radius
    const nearbyFreelancers = findNearbyFreelancers(latitude, longitude, 10, category)

    console.log(`[ServiConnect] Ticket "${title}" created — found ${nearbyFreelancers.length} nearby freelancers`)

    // Push notification to each nearby freelancer
    const notifiedFreelancerIds: string[] = []
    for (const freelancer of nearbyFreelancers) {
      io.to(freelancer.socketId).emit('ticket:nearby', {
        ticketId,
        title,
        category,
        description,
        latitude,
        longitude,
        locationName,
        budgetMin,
        budgetMax,
        urgency,
        maxBids,
        distance: Math.round(haversineDistance(latitude, longitude, freelancer.latitude, freelancer.longitude) * 10) / 10,
        timestamp: new Date().toISOString()
      })
      notifiedFreelancerIds.push(freelancer.userId)
    }

    // Confirm to the client that the ticket was broadcast
    socket.emit('ticket:broadcast_complete', {
      ticketId,
      notifiedCount: nearbyFreelancers.length,
      notifiedFreelancerIds,
      timestamp: new Date().toISOString()
    })
  })

  // ----- Bidding Closed (max bids reached) -----
  socket.on('ticket:bidding_closed', (data: {
    ticketId: string
    category: string
  }) => {
    // Notify all freelancers who might be tracking this ticket
    for (const freelancer of onlineFreelancers.values()) {
      if (data.category && freelancer.skills.includes(data.category)) {
        io.to(freelancer.socketId).emit('ticket:closed', {
          ticketId: data.ticketId,
          message: 'Este ticket ha alcanzado el máximo de cotizaciones permitidas.',
          timestamp: new Date().toISOString()
        })
      }
    }
  })

  // ----- Bid Submitted (notify client) -----
  socket.on('bid:submitted', (data: {
    ticketId: string
    clientId: string
    freelancerId: string
    freelancerName: string
    amount: number
    description: string
  }) => {
    // Find the client socket
    for (const client of onlineClients.values()) {
      if (client.userId === data.clientId) {
        io.to(client.socketId).emit('bid:new', {
          ticketId: data.ticketId,
          freelancerId: data.freelancerId,
          freelancerName: data.freelancerName,
          amount: data.amount,
          description: data.description,
          timestamp: new Date().toISOString()
        })
        break
      }
    }
  })

  // ----- Bid Accepted (notify freelancer) -----
  socket.on('bid:accepted', (data: {
    ticketId: string
    freelancerId: string
    amount: number
  }) => {
    for (const freelancer of onlineFreelancers.values()) {
      if (freelancer.userId === data.freelancerId) {
        io.to(freelancer.socketId).emit('bid:accepted', {
          ticketId: data.ticketId,
          amount: data.amount,
          message: '¡Felicidades! Tu cotización ha sido aceptada.',
          timestamp: new Date().toISOString()
        })
        break
      }
    }
  })

  // ----- Chat Message -----
  socket.on('chat:message', (data: {
    roomId: string
    senderId: string
    content: string
    messageType?: string
  }) => {
    // Broadcast to all sockets in the room (via Socket.io rooms)
    io.to(`chat:${data.roomId}`).emit('chat:message', {
      roomId: data.roomId,
      senderId: data.senderId,
      content: data.content,
      messageType: data.messageType || 'TEXT',
      timestamp: new Date().toISOString()
    })
  })

  // ----- Join Chat Room -----
  socket.on('chat:join', (data: { roomId: string }) => {
    socket.join(`chat:${data.roomId}`)
    console.log(`[ServiConnect] Socket ${socket.id} joined chat room ${data.roomId}`)
  })

  // ----- Leave Chat Room -----
  socket.on('chat:leave', (data: { roomId: string }) => {
    socket.leave(`chat:${data.roomId}`)
  })

  // ----- KYC Status Change -----
  socket.on('kyc:status_changed', (data: {
    userId: string
    status: string
    message: string
  }) => {
    for (const client of [...onlineClients.values(), ...onlineFreelancers.values()]) {
      if (client.userId === data.userId) {
        io.to(client.socketId).emit('kyc:updated', {
          status: data.status,
          message: data.message,
          timestamp: new Date().toISOString()
        })
        break
      }
    }
  })

  // ----- Disconnect -----
  socket.on('disconnect', () => {
    const freelancer = onlineFreelancers.get(socket.id)
    if (freelancer) {
      onlineFreelancers.delete(socket.id)
      console.log(`[ServiConnect] Freelancer ${freelancer.userId} disconnected — remaining: ${onlineFreelancers.size}`)
    }
    const client = onlineClients.get(socket.id)
    if (client) {
      onlineClients.delete(socket.id)
      console.log(`[ServiConnect] Client ${client.userId} disconnected`)
    }
  })

  socket.on('error', (error) => {
    console.error(`[ServiConnect] Socket error (${socket.id}):`, error)
  })
})

// ============================================================================
// Start Server
// ============================================================================

const PORT = 3004
httpServer.listen(PORT, () => {
  console.log(`[ServiConnect] Notification service running on port ${PORT}`)
})

process.on('SIGTERM', () => {
  console.log('[ServiConnect] Shutting down...')
  httpServer.close(() => process.exit(0))
})

process.on('SIGINT', () => {
  console.log('[ServiConnect] Shutting down...')
  httpServer.close(() => process.exit(0))
})
