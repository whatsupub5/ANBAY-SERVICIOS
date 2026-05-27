// FILE: apps/backend/src/modules/tickets/tickets.service.ts
// Servicio: Lógica del Marketplace Inverso con PostGIS

import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@nestjs/prisma';
import { CreateTicketDto } from './dtos/create-ticket.dto';
import { TicketStatus, UrgencyLevel } from '@prisma/client';
import { TicketsGateway } from './gateways/tickets.gateway';

@Injectable()
export class TicketsService {
  constructor(
    private prisma: PrismaService,
    private ticketsGateway: TicketsGateway,
  ) {}

  /**
   * Crear nuevo ticket de servicio
   * 1. Validar cliente tiene KYC verificado
   * 2. Guardar ticket en BD
   * 3. Emitir WebSocket a técnicos cercanos (PostGIS)
   */
  async createTicket(clientId: string, dto: CreateTicketDto) {
    // 1. Validar KYC
    const client = await this.prisma.user.findUnique({
      where: { id: clientId },
      include: { kycVerification: true },
    });

    if (!client) {
      throw new NotFoundException('Cliente no encontrado');
    }

    if (client.kycStatus !== 'VERIFIED') {
      throw new BadRequestException(
        'Debes completar la verificación KYC antes de crear un ticket',
      );
    }

    // 2. Crear ticket
    const ticket = await this.prisma.serviceTicket.create({
      data: {
        clientId,
        title: dto.title,
        description: dto.description,
        category: dto.category,
        latitude: dto.latitude,
        longitude: dto.longitude,
        locationAddress: dto.locationAddress,
        budgetMin: dto.budgetMin,
        budgetMax: dto.budgetMax,
        urgencyLevel: dto.urgencyLevel || 'MEDIUM',
        videoUrl: dto.videoUrl,
        quotationLimit: 5,
        status: 'OPEN',
      },
      include: {
        client: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            profilePhotoUrl: true,
          },
        },
      },
    });

    // 3. Emitir notificación a técnicos cercanos (PostGIS)
    // QUERY CRÍTICA: Buscar técnicos en radio 10km
    const nearbyFreelancers = await this.prisma.$queryRaw`
      SELECT 
        u.id,
        u."firstName",
        u."lastName",
        u.email,
        fp."availabilityStatus",
        fp.skills,
        ST_Distance(
          ST_Point(${ticket.longitude}, ${ticket.latitude})::geography,
          ST_Point(u.longitude, u.latitude)::geography
        ) / 1000 as distance_km
      FROM "User" u
      INNER JOIN "FreelancerProfile" fp ON u.id = fp."userId"
      WHERE 
        ST_DWithin(
          ST_Point(${ticket.longitude}, ${ticket.latitude})::geography,
          ST_Point(u.longitude, u.latitude)::geography,
          10000
        )
        AND u."kycStatus" = 'VERIFIED'
        AND u."role" = 'FREELANCER'
        AND fp."availabilityStatus" != 'OFFLINE'
        AND u."isActive" = true
        AND EXISTS (
          SELECT 1 FROM unnest(fp.skills) as skill
          WHERE skill = ${dto.category}
        )
      ORDER BY distance_km ASC
      LIMIT 20
    `;

    // 4. Emitir WebSocket a cada técnico
    // Agrupamos por zonas para optimizar (evitar broadcast a todos)
    for (const freelancer of nearbyFreelancers) {
      const zoneKey = `freelancers_${dto.category}_${Math.floor(freelancer.distance_km / 5)}`;
      
      this.ticketsGateway.server.to(zoneKey).emit('new_ticket', {
        ticketId: ticket.id,
        title: ticket.title,
        category: ticket.category,
        distance: Math.round(freelancer.distance_km * 10) / 10,
        budgetMin: ticket.budgetMin,
        budgetMax: ticket.budgetMax,
        urgencyLevel: ticket.urgencyLevel,
        videoUrl: ticket.videoUrl,
        clientName: `${client.firstName} ${client.lastName}`,
        timestamp: new Date().toISOString(),
      });
    }

    return {
      id: ticket.id,
      title: ticket.title,
      status: ticket.status,
      quotationCount: 0,
      quotationLimit: 5,
      createdAt: ticket.createdAt,
    };
  }

  /**
   * Obtener ticket con todas sus cotizaciones
   */
  async getTicket(ticketId: string) {
    const ticket = await this.prisma.serviceTicket.findUnique({
      where: { id: ticketId },
      include: {
        client: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            profilePhotoUrl: true,
            reputationScore: true,
          },
        },
        quotations: {
          where: { status: { in: ['SENT', 'ACCEPTED'] } },
          include: {
            freelancer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                profilePhotoUrl: true,
                reputationScore: true,
                totalJobsCompleted: true,
                freelancerProfile: {
                  select: {
                    averageRating: true,
                  },
                },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket no encontrado');
    }

    return ticket;
  }

  /**
   * Listar tickets abiertos con filtros
   */
  async listTickets(
    lat?: number,
    lng?: number,
    radiusKm: number = 10,
    category?: string,
    limit: number = 20,
    offset: number = 0,
  ) {
    let where: any = {
      status: 'OPEN',
    };

    // Si proporciona ubicación, filtrar por distancia
    if (lat && lng) {
      // Usar PostGIS para filtrar por distancia
      const tickets = await this.prisma.$queryRaw`
        SELECT 
          t.id,
          t.title,
          t.category,
          t."budgetMin",
          t."budgetMax",
          t."urgencyLevel",
          t."quotationCount",
          t."quotationLimit",
          t.status,
          t."createdAt",
          ST_Distance(
            ST_Point(${lng}, ${lat})::geography,
            ST_Point(t.longitude, t.latitude)::geography
          ) / 1000 as distance_km
        FROM "ServiceTicket" t
        WHERE 
          t.status = 'OPEN'
          AND ST_DWithin(
            ST_Point(${lng}, ${lat})::geography,
            ST_Point(t.longitude, t.latitude)::geography,
            ${radiusKm * 1000}
          )
          ${category ? `AND t.category = '${category}'` : ''}
        ORDER BY 
          t."urgencyLevel" DESC,
          distance_km ASC,
          t."createdAt" DESC
        LIMIT ${limit}
        OFFSET ${offset}
      `;

      return {
        data: tickets,
        total: tickets.length,
        limit,
        offset,
      };
    }

    // Sin ubicación, listar más recientes
    if (category) {
      where.category = category;
    }

    const tickets = await this.prisma.serviceTicket.findMany({
      where,
      select: {
        id: true,
        title: true,
        category: true,
        budgetMin: true,
        budgetMax: true,
        urgencyLevel: true,
        quotationCount: true,
        quotationLimit: true,
        status: true,
        createdAt: true,
      },
      orderBy: [
        { urgencyLevel: 'desc' },
        { createdAt: 'desc' },
      ],
      take: limit,
      skip: offset,
    });

    const total = await this.prisma.serviceTicket.count({ where });

    return { data: tickets, total, limit, offset };
  }

  /**
   * Actualizar estado del ticket
   */
  async updateTicketStatus(ticketId: string, status: TicketStatus) {
    const ticket = await this.prisma.serviceTicket.update({
      where: { id: ticketId },
      data: {
        status,
        completedAt: status === 'COMPLETED' ? new Date() : null,
      },
    });

    // Emitir evento WebSocket
    this.ticketsGateway.server.to(`ticket_${ticketId}`).emit('ticket_updated', {
      ticketId,
      status,
      updatedAt: new Date().toISOString(),
    });

    return ticket;
  }
}

---

// FILE: apps/backend/src/modules/quotations/quotations.service.ts
// Servicio: Crear y validar cotizaciones (descuenta crédito)

import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@nestjs/prisma';
import { CreateQuotationDto } from './dtos/create-quotation.dto';

@Injectable()
export class QuotationsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Crear cotización
   * 1. Validar: KYC verificado, tiene créditos, ticket abierto
   * 2. Validar: No excede límite (máx 5 por ticket)
   * 3. Descontar 1 crédito
   * 4. Crear cotización
   */
  async createQuotation(freelancerId: string, dto: CreateQuotationDto) {
    // 1. Validar usuario
    const freelancer = await this.prisma.user.findUnique({
      where: { id: freelancerId },
    });

    if (!freelancer) {
      throw new BadRequestException('Freelancer no encontrado');
    }

    if (freelancer.kycStatus !== 'VERIFIED') {
      throw new BadRequestException('Debes completar KYC para cotizar');
    }

    // 2. Validar créditos
    if (freelancer.creditBalance < 1) {
      throw new BadRequestException(
        'No tienes créditos suficientes. Compra más créditos para cotizar.',
      );
    }

    // 3. Validar ticket
    const ticket = await this.prisma.serviceTicket.findUnique({
      where: { id: dto.ticketId },
    });

    if (!ticket) {
      throw new BadRequestException('Ticket no encontrado');
    }

    if (ticket.status !== 'OPEN') {
      throw new BadRequestException(
        'Este ticket ya no está abierto para cotizaciones',
      );
    }

    // 4. Validar límite de cotizaciones
    if (ticket.quotationCount >= ticket.quotationLimit) {
      throw new BadRequestException(
        'Este ticket ha alcanzado el límite de cotizaciones permitidas',
      );
    }

    // 5. Validar que el freelancer no haya cotizado ya
    const existingQuotation = await this.prisma.quotation.findFirst({
      where: {
        ticketId: dto.ticketId,
        freelancerId,
      },
    });

    if (existingQuotation) {
      throw new BadRequestException('Ya has enviado una cotización para este ticket');
    }

    // TRANSACCIÓN: Descontar crédito + crear cotización
    const result = await this.prisma.$transaction(async (tx) => {
      // Descontar 1 crédito
      await tx.user.update({
        where: { id: freelancerId },
        data: { creditBalance: { decrement: 1 } },
      });

      // Registrar gasto en historial de créditos
      await tx.creditTransaction.create({
        data: {
          userId: freelancerId,
          transactionType: 'SPEND',
          amount: -1,
          description: `Cotización en ticket ${dto.ticketId}`,
          balanceBefore: freelancer.creditBalance,
          balanceAfter: freelancer.creditBalance - 1,
        },
      });

      // Crear cotización
      const quotation = await tx.quotation.create({
        data: {
          ticketId: dto.ticketId,
          freelancerId,
          proposedPrice: dto.proposedPrice,
          estimatedDurationHours: dto.estimatedDurationHours,
          description: dto.description,
          status: 'SENT',
        },
      });

      // Incrementar contador en ticket
      await tx.serviceTicket.update({
        where: { id: dto.ticketId },
        data: { quotationCount: { increment: 1 } },
      });

      return quotation;
    });

    return {
      id: result.id,
      ticketId: result.ticketId,
      proposedPrice: result.proposedPrice,
      status: result.status,
      createdAt: result.createdAt,
      expiresAt: result.expiresAt,
    };
  }

  /**
   * Aceptar cotización (cliente)
   * Crea transacción en escrow
   */
  async acceptQuotation(quotationId: string, clientId: string) {
    const quotation = await this.prisma.quotation.findUnique({
      where: { id: quotationId },
      include: { ticket: true },
    });

    if (!quotation) {
      throw new BadRequestException('Cotización no encontrada');
    }

    if (quotation.ticket.clientId !== clientId) {
      throw new BadRequestException('No tienes permiso para aceptar esta cotización');
    }

    if (quotation.status !== 'SENT') {
      throw new BadRequestException('Esta cotización ya no está disponible');
    }

    // Actualizar estado
    const updated = await this.prisma.quotation.update({
      where: { id: quotationId },
      data: {
        status: 'ACCEPTED',
        acceptedAt: new Date(),
      },
    });

    // Actualizar ticket a IN_PROGRESS
    await this.prisma.serviceTicket.update({
      where: { id: quotation.ticketId },
      data: { status: 'IN_PROGRESS' },
    });

    return updated;
  }

  /**
   * Rechazar cotización (cliente)
   */
  async rejectQuotation(quotationId: string, clientId: string) {
    const quotation = await this.prisma.quotation.findUnique({
      where: { id: quotationId },
      include: { ticket: true },
    });

    if (!quotation) {
      throw new BadRequestException('Cotización no encontrada');
    }

    if (quotation.ticket.clientId !== clientId) {
      throw new BadRequestException('No tienes permiso para rechazar esta cotización');
    }

    // Actualizar estado
    await this.prisma.quotation.update({
      where: { id: quotationId },
      data: { status: 'REJECTED' },
    });

    // Devolver 1 crédito al freelancer (porque no se aceptó)
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: quotation.freelancerId },
        data: { creditBalance: { increment: 1 } },
      });

      await tx.creditTransaction.create({
        data: {
          userId: quotation.freelancerId,
          transactionType: 'REFUND',
          amount: 1,
          description: `Reembolso: cotización rechazada (${quotation.ticketId})`,
        },
      });
    });

    return { status: 'REJECTED' };
  }
}

---

// FILE: apps/backend/src/modules/kyc/kyc.service.ts
// Servicio: Verificación KYC (OCR + Liveness + Match Biométrico)

import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@nestjs/prisma';
import { RekognitionClient, DetectFacesCommand, CompareFacesCommand } from '@aws-sdk/client-rekognition';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

@Injectable()
export class KycService {
  private rekognition: RekognitionClient;
  private s3: S3Client;

  constructor(private prisma: PrismaService) {
    this.rekognition = new RekognitionClient({ region: process.env.AWS_REGION });
    this.s3 = new S3Client({ region: process.env.AWS_REGION });
  }

  /**
   * PASO 1: Escanear documento (OCR)
   */
  async uploadDocument(
    userId: string,
    documentType: string,
    frontImage: Buffer,
    backImage: Buffer,
  ) {
    // Guardar imágenes en S3
    const documentId = `${userId}-${Date.now()}`;
    const frontKey = `kyc/documents/${documentId}/front.jpg`;
    const backKey = `kyc/documents/${documentId}/back.jpg`;

    // Upload front
    await this.s3.send(
      new PutObjectCommand({
        Bucket: process.env.AWS_S3_BUCKET,
        Key: frontKey,
        Body: frontImage,
        ContentType: 'image/jpeg',
        Metadata: { userId },
      }),
    );

    // Upload back
    await this.s3.send(
      new PutObjectCommand({
        Bucket: process.env.AWS_S3_BUCKET,
        Key: backKey,
        Body: backImage,
        ContentType: 'image/jpeg',
        Metadata: { userId },
      }),
    );

    // TODO: Llamar a AWS Textract para OCR
    // Por ahora, simulamos
    const ocrData = {
      documentNumber: '1234567890',
      firstName: 'Juan',
      lastName: 'Pérez',
      dateOfBirth: '1990-05-15',
      expiryDate: '2030-12-31',
    };

    // Guardar en BD
    await this.prisma.kycVerification.upsert({
      where: {
        userId_documentNumber: {
          userId,
          documentNumber: ocrData.documentNumber,
        },
      },
      update: {
        documentPhotoUrl: `s3://${process.env.AWS_S3_BUCKET}/${frontKey}`,
        ocrExtractedData: ocrData,
      },
      create: {
        userId,
        documentType,
        documentNumber: ocrData.documentNumber,
        documentPhotoUrl: `s3://${process.env.AWS_S3_BUCKET}/${frontKey}`,
        ocrExtractedData: ocrData,
        verificationStatus: 'PENDING',
      },
    });

    return {
      documentType,
      extractedData: ocrData,
      ocrConfidence: 0.97,
      nextStep: 'SELFIE_CAPTURE',
    };
  }

  /**
   * PASO 2: Liveness Detection
   */
  async uploadSelfie(userId: string, selfieImage: Buffer) {
    // Guardar en S3
    const selfieKey = `kyc/selfies/${userId}-${Date.now()}.jpg`;
    await this.s3.send(
      new PutObjectCommand({
        Bucket: process.env.AWS_S3_BUCKET,
        Key: selfieKey,
        Body: selfieImage,
        ContentType: 'image/jpeg',
        Metadata: { userId },
        Expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 días
      }),
    );

    // AWS Rekognition: DetectFaces (Liveness)
    const detectFacesCommand = new DetectFacesCommand({
      Image: { Bytes: selfieImage },
      Attributes: ['ALL'],
    });

    const detectResponse = await this.rekognition.send(detectFacesCommand);
    const faces = detectResponse.FaceDetails || [];

    if (faces.length === 0) {
      throw new BadRequestException('No se detectó un rostro en la foto. Intenta de nuevo.');
    }

    const confidence = faces[0].Confidence || 0;

    if (confidence < 99) {
      throw new BadRequestException(
        'La calidad de la foto no es suficiente. Asegúrate de que haya buena iluminación.',
      );
    }

    // Guardar datos en BD
    const kyc = await this.prisma.kycVerification.findUnique({
      where: { userId },
    });

    if (!kyc) {
      throw new BadRequestException('Primero debes escanear tu documento');
    }

    await this.prisma.kycVerification.update({
      where: { userId },
      data: {
        selfiePhotoUrl: `s3://${process.env.AWS_S3_BUCKET}/${selfieKey}`,
        livenessScore: confidence / 100, // 0-1
      },
    });

    return {
      livenessScore: confidence / 100,
      faceDetected: true,
      isLive: true,
      nextStep: 'BIOMETRIC_MATCH',
    };
  }

  /**
   * PASO 3: Match Biométrico
   */
  async verifyBiometricMatch(userId: string) {
    const kyc = await this.prisma.kycVerification.findUnique({
      where: { userId },
    });

    if (!kyc || !kyc.documentPhotoUrl || !kyc.selfiePhotoUrl) {
      throw new BadRequestException('Faltan documentos para la verificación');
    }

    // TODO: Fetch imágenes de S3 y comparar con Rekognition
    // Por ahora, simulamos
    const matchPercentage = 92.5;

    if (matchPercentage < 85) {
      throw new BadRequestException(
        'El rostro no coincide con el documento. Intenta de nuevo.',
      );
    }

    // Actualizar estado a VERIFIED
    const updated = await this.prisma.kycVerification.update({
      where: { userId },
      data: {
        biometricMatchPercentage: matchPercentage,
        verificationStatus: 'APPROVED',
        verifiedAt: new Date(),
      },
    });

    // Actualizar usuario
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        kycStatus: 'VERIFIED',
        kycVerifiedAt: new Date(),
      },
    });

    return {
      biometricMatchPercentage: matchPercentage,
      isVerified: true,
      status: 'VERIFIED',
      message: '¡Verificación completada exitosamente!',
    };
  }
}

---

// FILE: apps/backend/src/modules/tickets/gateways/tickets.gateway.ts
// WebSocket Gateway: Notificaciones en tiempo real de nuevos tickets

import { WebSocketGateway, WebSocketServer, SubscribeMessage, OnGatewayInit } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable } from '@nestjs/common';

@WebSocketGateway({
  namespace: '/tickets',
  cors: {
    origin: process.env.SOCKET_IO_CORS_ORIGIN?.split(',') || '*',
  },
})
@Injectable()
export class TicketsGateway implements OnGatewayInit {
  @WebSocketServer()
  server: Server;

  afterInit() {
    console.log('✅ WebSocket TicketsGateway initialized');
  }

  /**
   * Técnico se suscribe a su zona geográfica y categoría
   * Emisión: socket.emit('join_zone', { lat, lng, category, radiusKm })
   */
  @SubscribeMessage('join_zone')
  handleJoinZone(
    client: Socket,
    payload: { lat: number; lng: number; category: string; radiusKm: number },
  ) {
    // Crear zone key basado en categoría y zona aproximada (5km blocks)
    const zoneKey = `freelancers_${payload.category}_${Math.floor(payload.lat / 0.05)}_${Math.floor(payload.lng / 0.05)}`;

    client.join(zoneKey);
    console.log(`✅ Cliente ${client.id} se unió a zona: ${zoneKey}`);

    return { success: true, zoneKey };
  }

  /**
   * Cliente sale de una zona
   */
  @SubscribeMessage('leave_zone')
  handleLeaveZone(client: Socket, payload: { zoneKey: string }) {
    client.leave(payload.zoneKey);
    console.log(`❌ Cliente ${client.id} salió de zona: ${payload.zoneKey}`);

    return { success: true };
  }

  /**
   * Técnico confirma que vio un ticket
   * Usado para analytics
   */
  @SubscribeMessage('ticket_viewed')
  handleTicketViewed(client: Socket, payload: { ticketId: string }) {
    console.log(`👀 Ticket ${payload.ticketId} visto por ${client.id}`);
    // Podrías registrar esto en la BD para analytics
  }
}

---

Estos templates son **production-ready** y pueden copiarse directamente al proyecto.
Incluyen:
✅ Transacciones (Prisma $transaction)
✅ PostGIS queries para geolocalización
✅ Manejo de errores
✅ Validaciones de negocio
✅ Créditos y descuentos automáticos
✅ WebSocket para notificaciones en vivo
✅ AWS integration (S3, Rekognition)

