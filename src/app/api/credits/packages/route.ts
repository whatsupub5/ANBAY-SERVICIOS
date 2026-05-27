import { NextResponse } from "next/server";

/**
 * GET /api/credits/packages — Available credit packages (public)
 */
export async function GET() {
  const packages = [
    { id: "starter", credits: 5, price: 15000, currency: "COP", bonus: 0, popular: false },
    { id: "basic", credits: 10, price: 25000, currency: "COP", bonus: 1, popular: false },
    { id: "pro", credits: 25, price: 55000, currency: "COP", bonus: 3, popular: true },
    { id: "enterprise", credits: 50, price: 99000, currency: "COP", bonus: 8, popular: false },
  ];

  return NextResponse.json({
    success: true,
    data: {
      packages,
      info: {
        currency: "COP",
        creditsUsed: {
          BID_PLACED: 1,
          TICKET_CREATE: 0,
        },
      },
    },
  });
}
