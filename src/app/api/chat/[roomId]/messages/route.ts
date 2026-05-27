import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync } from "@/lib/auth-guard";
import { z } from "zod";

const messageSchema = z.object({
  content: z.string().min(1, "El mensaje no puede estar vacío."),
  messageType: z.enum(["TEXT", "IMAGE", "FILE", "SYSTEM"]).default("TEXT"),
});

/**
 * GET /api/chat/[roomId]/messages — Get messages. Requires JWT auth.
 * POST /api/chat/[roomId]/messages — Send message. Requires JWT auth.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const userId = auth.user.userId;

    const { roomId } = await params;
    const { searchParams } = new URL(request.url);
    const before = searchParams.get("before") || undefined;
    const limit = parseInt(searchParams.get("limit") || "50");

    // Lookup room: by id or by ticketId
    let actualRoomId = roomId;
    let room = await db.chatRoom.findUnique({ where: { id: roomId } });
    if (!room) {
      room = await db.chatRoom.findUnique({ where: { ticketId: roomId } });
      if (room) actualRoomId = room.id;
    }
    if (!room) {
      return NextResponse.json({ success: false, error: "Conversación no encontrada." }, { status: 404 });
    }

    // Verify membership
    const membership = await db.chatRoomMember.findUnique({ where: { roomId_userId: { roomId: actualRoomId, userId } } });
    if (!membership) {
      return NextResponse.json({ success: false, error: "No tienes acceso a esta conversación." }, { status: 403 });
    }

    const where: Record<string, unknown> = { roomId: actualRoomId };
    if (before) where.createdAt = { lt: new Date(before) };

    const messages = await db.chatMessage.findMany({
      where,
      include: { sender: { select: { id: true, name: true, avatarUrl: true } } },
      orderBy: { createdAt: "asc" },
      take: limit,
    });

    // Mark received messages as read
    await db.chatMessage.updateMany({
      where: { roomId: actualRoomId, senderId: { not: userId }, isRead: false },
      data: { isRead: true },
    });

    const roomWithDetails = await db.chatRoom.findUnique({
      where: { id: actualRoomId },
      include: {
        ticket: { select: { id: true, title: true, status: true, client: { select: { id: true, name: true, avatarUrl: true } } } },
        members: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } },
      },
    });

    return NextResponse.json({ success: true, data: { room: roomWithDetails, messages } });
  } catch (error) {
    console.error("[Chat:GetMessages] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const senderId = auth.user.userId;

    const { roomId } = await params;
    const body = await request.json();

    const parsed = messageSchema.safeParse(body);
    if (!parsed.success) {
      const firstError = (parsed.error as any).errors?.[0];
      return NextResponse.json({ success: false, error: firstError?.message || "Datos de mensaje inválidos." }, { status: 400 });
    }
    const { content, messageType } = parsed.data;

    // Lookup room
    let actualRoomId = roomId;
    let room = await db.chatRoom.findUnique({ where: { id: roomId } });
    if (!room) {
      room = await db.chatRoom.findUnique({ where: { ticketId: roomId } });
      if (room) actualRoomId = room.id;
    }
    if (!room) {
      return NextResponse.json({ success: false, error: "Conversación no encontrada." }, { status: 404 });
    }

    // Verify membership
    const membership = await db.chatRoomMember.findUnique({ where: { roomId_userId: { roomId: actualRoomId, userId: senderId } } });
    if (!membership) {
      return NextResponse.json({ success: false, error: "No eres miembro de esta conversación." }, { status: 403 });
    }

    // Create message
    const message = await db.chatMessage.create({
      data: { roomId: actualRoomId, senderId, content, messageType, isRead: false },
      include: { sender: { select: { id: true, name: true, avatarUrl: true } } },
    });

    // Notify other members
    const members = await db.chatRoomMember.findMany({
      where: { roomId: actualRoomId, userId: { not: senderId } },
      include: { user: { select: { id: true, name: true } } },
    });
    for (const member of members) {
      await db.notification.create({
        data: {
          userId: member.userId,
          type: "CHAT_MESSAGE",
          title: `Mensaje de ${message.sender.name}`,
          message: content.length > 80 ? content.slice(0, 80) + "..." : content,
          data: JSON.stringify({ roomId: actualRoomId, messageId: message.id, ticketId: roomId }),
        },
      });
    }

    return NextResponse.json({ success: true, data: message });
  } catch (error) {
    console.error("[Chat:SendMessage] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
