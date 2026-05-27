import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";

/**
 * POST /api/seed
 * Populate database with demo data.
 * PROTECTED: Only works in development or with ADMIN_SECRET header.
 */
export async function POST(request: NextRequest) {
  try {
    // Security: Only allow in development or with admin secret
    if (process.env.NODE_ENV === "production") {
      const adminSecret = request.headers.get("x-admin-secret");
      if (adminSecret !== process.env.ADMIN_SECRET) {
        return NextResponse.json(
          { success: false, error: "Endpoint deshabilitado en producción." },
          { status: 403 }
        );
      }
    }

    // Clean existing data (in order of dependencies)
    await db.chatMessage.deleteMany();
    await db.chatRoomMember.deleteMany();
    await db.chatRoom.deleteMany();
    await db.escrowTransaction.deleteMany();
    await db.creditTransaction.deleteMany();
    await db.bid.deleteMany();
    await db.serviceTicket.deleteMany();
    await db.wallet.deleteMany();
    await db.kYCVerification.deleteMany();
    await db.freelancerProfile.deleteMany();
    await db.corporateProfile.deleteMany();
    await db.user.deleteMany();

    // ============================================================================
    // Create Users (bcrypt hashed passwords)
    // ============================================================================

    const password = await hashPassword("demo1234");

    const clients = await Promise.all([
      db.user.create({
        data: {
          email: "maria@ejemplo.com",
          password,
          name: "María García",
          phone: "+57 300 123 4567",
          role: "CLIENT",
          latitude: 7.8939,
          longitude: -72.5076,
          locationName: "Cúcuta, Colombia",
          avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=maria",
          isVerified: true,
        },
      }),
      db.user.create({
        data: {
          email: "jose@ejemplo.com",
          password,
          name: "José Rodríguez",
          phone: "+58 412 987 6543",
          role: "CLIENT",
          latitude: 7.898,
          longitude: -72.502,
          locationName: "San Antonio del Táchira, Venezuela",
          avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=jose",
          isVerified: true,
        },
      }),
    ]);

    const freelancers = await Promise.all([
      db.user.create({
        data: {
          email: "carlos@ejemplo.com",
          password,
          name: "Carlos Mendoza",
          phone: "+57 310 555 1234",
          role: "FREELANCE",
          latitude: 7.896,
          longitude: -72.504,
          locationName: "Cúcuta, Colombia",
          avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=carlos",
          isVerified: true,
        },
      }),
      db.user.create({
        data: {
          email: "ana@ejemplo.com",
          password,
          name: "Ana Lucía Pérez",
          phone: "+57 315 666 7890",
          role: "FREELANCE",
          latitude: 7.901,
          longitude: -72.498,
          locationName: "Los Patios, Colombia",
          avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=ana",
          isVerified: true,
        },
      }),
      db.user.create({
        data: {
          email: "pedro@ejemplo.com",
          password,
          name: "Pedro Jiménez",
          phone: "+58 414 333 4567",
          role: "FREELANCE",
          latitude: 7.885,
          longitude: -72.512,
          locationName: "Cúcuta, Colombia",
          avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=pedro",
          isVerified: true,
        },
      }),
      db.user.create({
        data: {
          email: "luisa@ejemplo.com",
          password,
          name: "Luisa Hernández",
          phone: "+57 320 111 2345",
          role: "FREELANCE",
          latitude: 7.892,
          longitude: -72.515,
          locationName: "Villa del Rosario, Colombia",
          avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=luisa",
          isVerified: false,
        },
      }),
    ]);

    const corporates = await Promise.all([
      db.user.create({
        data: {
          email: "techcorp@ejemplo.com",
          password,
          name: "TechCorp Solutions",
          role: "CORPORATE",
          latitude: 7.895,
          longitude: -72.506,
          locationName: "Cúcuta, Colombia",
          avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=techcorp",
          isVerified: true,
        },
      }),
    ]);

    // ============================================================================
    // Create Freelancer Profiles (Digital Cards)
    // ============================================================================

    const freelancerProfiles = await Promise.all([
      db.freelancerProfile.create({
        data: {
          userId: freelancers[0].id,
          headline: "Electricista certificado con 8 años de experiencia",
          bio: "Especialista en instalaciones eléctricas residenciales y comerciales. Certificado por la SENA. Atención inmediata en Cúcuta y área metropolitana.",
          skills: JSON.stringify(["electricidad", "tecnologia", "mecanica"]),
          hourlyRate: 25000,
          rating: 4.8,
          totalReviews: 47,
          totalJobs: 63,
          availability: "AVAILABLE",
          isVerified: true,
          latitude: 7.896,
          longitude: -72.504,
          serviceRadius: 10,
          certifications: JSON.stringify(["SENA - Electricidad Industrial", "Certificación ISO 9001"]),
        },
      }),
      db.freelancerProfile.create({
        data: {
          userId: freelancers[1].id,
          headline: "Plomera profesional — Soluciones rápidas",
          bio: "Técnica en plomería con experiencia en reparaciones de emergencia. Instalación de tuberías, grifos, sanitarios y sistemas de agua caliente.",
          skills: JSON.stringify(["plomeria", "construccion", "limpieza"]),
          hourlyRate: 22000,
          rating: 4.6,
          totalReviews: 32,
          totalJobs: 41,
          availability: "AVAILABLE",
          isVerified: true,
          latitude: 7.901,
          longitude: -72.498,
          serviceRadius: 12,
          certifications: JSON.stringify(["SENA - Instalaciones Sanitarias"]),
        },
      }),
      db.freelancerProfile.create({
        data: {
          userId: freelancers[2].id,
          headline: "Pintor y decorador de interiores",
          bio: "Transformo espacios con colores y texturas. Experiencia en pintura decorativa, acabados y remodelación de interiores.",
          skills: JSON.stringify(["pintura", "construccion", "limpieza"]),
          hourlyRate: 18000,
          rating: 4.9,
          totalReviews: 58,
          totalJobs: 72,
          availability: "BUSY",
          isVerified: true,
          latitude: 7.885,
          longitude: -72.512,
          serviceRadius: 8,
        },
      }),
      db.freelancerProfile.create({
        data: {
          userId: freelancers[3].id,
          headline: "Chef profesional y servicios de catering",
          bio: "Graduada del Instituto Culinario de Caracas. Especializada en cocina criolla venezolana y colombiana. Eventos y servicio a domicilio.",
          skills: JSON.stringify(["cocina", "limpieza"]),
          hourlyRate: 35000,
          rating: 4.7,
          totalReviews: 24,
          totalJobs: 31,
          availability: "AVAILABLE",
          isVerified: false,
          latitude: 7.892,
          longitude: -72.515,
          serviceRadius: 15,
        },
      }),
    ]);

    // ============================================================================
    // Create Corporate Profile
    // ============================================================================

    await db.corporateProfile.create({
      data: {
        userId: corporates[0].id,
        companyName: "TechCorp Solutions S.A.S.",
        taxId: "900-123-456-7",
        industry: "Tecnología",
        companySize: "11-50",
        description: "Empresa de desarrollo de software y consultoría tecnológica con presencia en el corredor fronterizo Colombo-Venezolano.",
        isVerified: true,
      },
    });

    // ============================================================================
    // Create Wallets with initial credits
    // ============================================================================

    await Promise.all([
      ...freelancers.map((f) =>
        db.wallet.create({ data: { userId: f.id, balance: 10 } })
      ),
      ...clients.map((c) =>
        db.wallet.create({ data: { userId: c.id, balance: 0 } })
      ),
      ...corporates.map((c) =>
        db.wallet.create({ data: { userId: c.id, balance: 50 } })
      ),
    ]);

    // ============================================================================
    // Create KYC Verifications
    // ============================================================================

    await Promise.all([
      ...freelancers.slice(0, 3).map((f) =>
        db.kYCVerification.create({
          data: {
            userId: f.id,
            status: "APPROVED",
            documentType: "CC",
            documentNumber: "1098" + Math.floor(Math.random() * 90000000 + 10000000),
            biometricMatch: 96 + Math.random() * 3.5,
            submittedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
            reviewedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
          },
        })
      ),
      db.kYCVerification.create({
        data: {
          userId: freelancers[3].id,
          status: "PENDING",
          documentType: "CE",
          documentNumber: "V-" + Math.floor(Math.random() * 90000000 + 10000000),
          biometricMatch: null,
          submittedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        },
      }),
    ]);

    // ============================================================================
    // Create Service Tickets
    // ============================================================================

    const tickets = await Promise.all([
      db.serviceTicket.create({
        data: {
          clientId: clients[0].id,
          title: "Reparación de nevera — No enfría",
          description: "Mi nevera LG de 18 pies dejó de enfriar hace 2 días. Hace un ruido extraño del compresor. Necesito diagnóstico y reparación urgente. Ubicación en el barrio San Luis.",
          category: "mecanica",
          urgency: "HIGH",
          status: "OPEN",
          latitude: 7.8939,
          longitude: -72.5076,
          locationName: "Barrio San Luis, Cúcuta",
          budgetMin: 80000,
          budgetMax: 200000,
          maxBids: 5,
          currentBidCount: 2,
          expiresAt: new Date(Date.now() + 18 * 60 * 60 * 1000),
        },
      }),
      db.serviceTicket.create({
        data: {
          clientId: clients[0].id,
          title: "Instalación eléctrica en apartamento nuevo",
          description: "Necesito instalar la instalación eléctrica completa en un apartamento de 70m². Incluye puntos de luz, tomacorrientes y tablero principal. El apartamento está en etapa de obra negra.",
          category: "electricidad",
          urgency: "NORMAL",
          status: "BIDDING_CLOSED",
          latitude: 7.898,
          longitude: -72.503,
          locationName: "Conjunto Residencial El Prado, Cúcuta",
          budgetMin: 500000,
          budgetMax: 1200000,
          maxBids: 3,
          currentBidCount: 3,
          expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        },
      }),
      db.serviceTicket.create({
        data: {
          clientId: clients[1].id,
          title: "Fuga de agua en baño principal",
          description: "Tengo una fuga de agua en el baño principal que está afectando el techo del apartamento de abajo. Necesito solución inmediata para evitar daños mayores.",
          category: "plomeria",
          urgency: "URGENT",
          status: "OPEN",
          latitude: 7.885,
          longitude: -72.512,
          locationName: "Urb. La Parroquia, San Antonio del Táchira",
          budgetMin: 50000,
          budgetMax: 150000,
          maxBids: 5,
          currentBidCount: 1,
          expiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000),
        },
      }),
      db.serviceTicket.create({
        data: {
          clientId: clients[0].id,
          title: "Pintura completa de sala y comedor",
          description: "Necesito pintar las paredes y cielo raso de la sala y el comedor (aprox 45m²). Quiero un color claro neutro. Los muros están en buen estado, solo necesitan limpieza y pintura.",
          category: "pintura",
          urgency: "LOW",
          status: "AWARDED",
          latitude: 7.8939,
          longitude: -72.5076,
          locationName: "Barrio San Luis, Cúcuta",
          budgetMin: 200000,
          budgetMax: 400000,
          maxBids: 5,
          currentBidCount: 3,
        },
      }),
      db.serviceTicket.create({
        data: {
          clientId: clients[1].id,
          title: "Mudanza de apartamento 3 habitaciones",
          description: "Necesito servicio de mudanza desde un apartamento en 3er piso sin ascensor hasta una casa en zona residencial. Incluye muebles, electrodomésticos y cajas.",
          category: "transporte",
          urgency: "NORMAL",
          status: "OPEN",
          latitude: 7.898,
          longitude: -72.502,
          locationName: "San Antonio del Táchira → Cúcuta",
          budgetMin: 300000,
          budgetMax: 600000,
          maxBids: 4,
          currentBidCount: 0,
          expiresAt: new Date(Date.now() + 36 * 60 * 60 * 1000),
        },
      }),
    ]);

    // ============================================================================
    // Create Bids (Cotizaciones)
    // ============================================================================

    const bids = await Promise.all([
      // Ticket 1: Reparación de nevera (2 bids)
      db.bid.create({
        data: {
          ticketId: tickets[0].id,
          freelancerId: freelancers[0].id,
          freelancerProfileId: freelancerProfiles[0].id,
          amount: 120000,
          description: "Diagnóstico del compresor + reparación. Incluye revisión completa del sistema de refrigeración. Garantía de 30 días.",
          estimatedHours: 3,
          status: "PENDING",
        },
      }),
      db.bid.create({
        data: {
          ticketId: tickets[0].id,
          freelancerId: freelancers[2].id,
          freelancerProfileId: freelancerProfiles[2].id,
          amount: 95000,
          description: "Reparación de compressor y carga de gas. Tengo experiencia con neveras LG. Si es solo gas, el precio es menor.",
          estimatedHours: 2,
          status: "PENDING",
        },
      }),
      // Ticket 2: Instalación eléctrica (3 bids — CLOSED)
      db.bid.create({
        data: {
          ticketId: tickets[1].id,
          freelancerId: freelancers[0].id,
          freelancerProfileId: freelancerProfiles[0].id,
          amount: 850000,
          description: "Instalación completa según RETIE. Incluye tablero, breakers, cableado y puntos. Certificable.",
          estimatedDays: 5,
          status: "PENDING",
        },
      }),
      db.bid.create({
        data: {
          ticketId: tickets[1].id,
          freelancerId: freelancers[2].id,
          freelancerProfileId: freelancerProfiles[2].id,
          amount: 720000,
          description: "Instalación eléctrica con materiales de primera calidad. Incluye diseño del plano eléctrico.",
          estimatedDays: 7,
          status: "PENDING",
        },
      }),
      db.bid.create({
        data: {
          ticketId: tickets[1].id,
          freelancerId: freelancers[1].id,
          freelancerProfileId: freelancerProfiles[1].id,
          amount: 920000,
          description: "Instalación completa certified. Cableado, tomas, interruptores y tablero. Cumple normas RETIE.",
          estimatedDays: 6,
          status: "PENDING",
        },
      }),
      // Ticket 3: Fuga de agua (1 bid)
      db.bid.create({
        data: {
          ticketId: tickets[2].id,
          freelancerId: freelancers[1].id,
          freelancerProfileId: freelancerProfiles[1].id,
          amount: 85000,
          description: "Ubicación y reparación de fuga. Reemplazo de tubería dañada si es necesario. Atención inmediata.",
          estimatedHours: 2,
          status: "PENDING",
        },
      }),
      // Ticket 4: Pintura (AWARDED — 3 bids, one accepted)
      db.bid.create({
        data: {
          ticketId: tickets[3].id,
          freelancerId: freelancers[2].id,
          freelancerProfileId: freelancerProfiles[2].id,
          amount: 320000,
          description: "Pintura de alta calidad (vinilo). Incluye preparación de paredes, cielo raso y dos manos de pintura.",
          estimatedDays: 3,
          status: "ACCEPTED",
        },
      }),
      db.bid.create({
        data: {
          ticketId: tickets[3].id,
          freelancerId: freelancers[1].id,
          freelancerProfileId: freelancerProfiles[1].id,
          amount: 280000,
          description: "Pintura vinílica premium. Incluye impermeabilización previa y limpieza final.",
          estimatedDays: 4,
          status: "REJECTED",
        },
      }),
      db.bid.create({
        data: {
          ticketId: tickets[3].id,
          freelancerId: freelancers[0].id,
          freelancerProfileId: freelancerProfiles[0].id,
          amount: 350000,
          description: "Pintura profesional con acabado impecable. Incluye retoques de imperfecciones en muros.",
          estimatedDays: 2,
          status: "REJECTED",
        },
      }),
    ]);

    // Link awarded bid to ticket 4
    await db.serviceTicket.update({
      where: { id: tickets[3].id },
      data: { awardedBidId: bids[6].id },
    });

    // Create credit transactions for bids
    for (const freelancer of freelancers.slice(0, 3)) {
      const bidCount = bids.filter((b) => b.freelancerId === freelancer.id).length;
      const wallet = await db.wallet.findUnique({ where: { userId: freelancer.id } });
      if (wallet) {
        for (let i = 0; i < bidCount; i++) {
          await db.creditTransaction.create({
            data: {
              walletId: wallet.id,
              type: "BID_PLACED",
              amount: -1,
              description: "Cotización enviada",
              referenceId: bids.filter((b) => b.freelancerId === freelancer.id)[i]?.id,
              createdAt: new Date(Date.now() - (bidCount - i) * 2 * 60 * 60 * 1000),
            },
          });
        }
      }
    }

    // Update wallet balances
    await db.wallet.update({
      where: { userId: freelancers[0].id },
      data: { balance: 10 - 2, totalSpent: 2 },
    });
    await db.wallet.update({
      where: { userId: freelancers[1].id },
      data: { balance: 10 - 2, totalSpent: 2 },
    });
    await db.wallet.update({
      where: { userId: freelancers[2].id },
      data: { balance: 10 - 2, totalSpent: 2 },
    });

    // ============================================================================
    // Create Chat Room for awarded ticket
    // ============================================================================

    const chatRoom = await db.chatRoom.create({
      data: { ticketId: tickets[3].id },
    });
    await db.chatRoomMember.createMany({
      data: [
        { roomId: chatRoom.id, userId: clients[0].id },
        { roomId: chatRoom.id, userId: freelancers[2].id },
      ],
    });
    await db.chatMessage.createMany({
      data: [
        {
          roomId: chatRoom.id,
          senderId: clients[0].id,
          content: "Hola Pedro, acepté tu cotización. ¿Cuándo puedes empezar?",
          messageType: "TEXT",
          createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
        },
        {
          roomId: chatRoom.id,
          senderId: freelancers[2].id,
          content: "¡Hola María! Puedo pasar mañana a las 8am para preparar las paredes. ¿Te parece bien?",
          messageType: "TEXT",
          createdAt: new Date(Date.now() - 2.5 * 60 * 60 * 1000),
        },
        {
          roomId: chatRoom.id,
          senderId: clients[0].id,
          content: "Perfecto, te espero a esa hora. La dirección es Calle 5 #12-34, Barrio San Luis.",
          messageType: "TEXT",
          createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
        },
        {
          roomId: chatRoom.id,
          senderId: freelancers[2].id,
          content: "Perfecto, llevo los materiales. ¿Ya tienes la pintura o prefieres que yo la consiga?",
          messageType: "TEXT",
          createdAt: new Date(Date.now() - 1.5 * 60 * 60 * 1000),
        },
      ],
    });

    return NextResponse.json({
      success: true,
      message: "Datos de demostración cargados exitosamente.",
      data: {
        users: {
          clients: clients.length,
          freelancers: freelancers.length,
          corporates: corporates.length,
        },
        tickets: tickets.length,
        bids: bids.length,
      },
    });
  } catch (error) {
    console.error("[Seed] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
