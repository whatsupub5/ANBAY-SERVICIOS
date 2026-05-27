import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync } from "@/lib/auth-guard";

/**
 * GET /api/chat/rooms — List all chat rooms. Requires JWT auth.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const userId = auth.user.userId;

    const rooms = await db.chatRoom.findMany({
      where: { members: { some: { userId } } },
      include: {
        ticket: { select: { id: true, title: true, status: true } },
        members: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
        _count: { select: { messages: { where: { senderId: { not: userId }, isRead: false } } } },
      },
    });

    const transformedRooms = rooms
      .map((room) => {
        const otherMember = room.members.find((member) => member.userId !== userId);
        return {
          id: room.id,
          ticketId: room.ticketId,
          createdAt: room.createdAt.toISOString(),
          ticket: room.ticket,
          otherMember: otherMember ? { id: otherMember.user.id, name: otherMember.user.name, avatarUrl: otherMember.user.avatarUrl } : null,
          lastMessage: room.messages[0] ? { id: room.messages[0].id, content: room.messages[0].content, createdAt: room.messages[0].createdAt.toISOString(), senderId: room.messages[0].senderId } : null,
          unreadCount: room._count.messages,
        };
      })
      .sort((a, b) => {
        if (a.lastMessage && b.lastMessage) return new Date(b.lastMessage.createdAt).getTime() - new Date(a.lastMessage.createdAt).getTime();
        if (a.lastMessage) return -1;
        if (b.lastMessage) return 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    return NextResponse.json({ success: true, data: { rooms: transformedRooms } });
  } catch (error) {
    console.error("[Chat:ListRooms] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
