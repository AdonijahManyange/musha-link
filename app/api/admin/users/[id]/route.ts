import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await getCurrentUser();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (admin.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    if (typeof body !== "object" || body === null) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const { action, reason } = body as {
      action?: unknown;
      reason?: unknown;
    };
    if (action !== "SUSPEND" && action !== "REACTIVATE") {
      return NextResponse.json({ error: "Invalid account action." }, { status: 400 });
    }
    if (typeof reason !== "string" || reason.trim().length < 8 || reason.trim().length > 500) {
      return NextResponse.json(
        { error: "Enter a reason between 8 and 500 characters." },
        { status: 400 }
      );
    }

    const { id } = await params;
    const result = await prisma.$transaction(async (transaction) => {
      const target = await transaction.user.findUnique({
        where: { id },
        select: { id: true, role: true, accountStatus: true },
      });
      if (!target || target.role === "ADMIN") {
        return { result: "NOT_FOUND" } as const;
      }

      const expectedStatus = action === "SUSPEND" ? "ACTIVE" : "SUSPENDED";
      if (target.accountStatus !== expectedStatus) {
        return { result: "CONFLICT" } as const;
      }

      const changed = await transaction.user.updateMany({
        where: {
          id,
          role: target.role,
          accountStatus: expectedStatus,
        },
        data:
          action === "SUSPEND"
            ? {
                accountStatus: "SUSPENDED",
                suspendedAt: new Date(),
                suspensionReason: reason.trim(),
              }
            : {
                accountStatus: "ACTIVE",
                suspendedAt: null,
                suspensionReason: null,
              },
      });
      if (changed.count !== 1) {
        return { result: "CONFLICT" } as const;
      }

      let affectedListingIds: string[] = [];
      if (target.role === "LANDLORD" && action === "SUSPEND") {
        const listings = await transaction.listing.updateManyAndReturn({
          where: {
            landlordId: id,
            status: "PUBLISHED",
            isActive: true,
          },
          data: { isActive: false },
          select: { id: true },
        });
        affectedListingIds = listings.map((listing) => listing.id);
      } else if (target.role === "LANDLORD") {
        const lastSuspension = await transaction.userAccountEvent.findFirst({
          where: { userId: id, action: "SUSPEND" },
          orderBy: { createdAt: "desc" },
          select: { affectedListingIds: true },
        });
        affectedListingIds = lastSuspension?.affectedListingIds ?? [];
        if (affectedListingIds.length > 0) {
          await transaction.listing.updateMany({
            where: {
              id: { in: affectedListingIds },
              landlordId: id,
              status: "PUBLISHED",
              isActive: false,
            },
            data: { isActive: true },
          });
        }
      }

      await transaction.userAccountEvent.create({
        data: {
          userId: id,
          adminId: admin.id,
          action,
          reason: reason.trim(),
          affectedListingIds: action === "SUSPEND" ? affectedListingIds : [],
        },
      });

      return { result: "UPDATED", accountStatus: action === "SUSPEND" ? "SUSPENDED" : "ACTIVE" } as const;
    });

    if (result.result === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Student or landlord account not found." },
        { status: 404 }
      );
    }
    if (result.result === "CONFLICT") {
      return NextResponse.json(
        { error: "This account was updated by another request. Refresh and try again." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      accountStatus: result.accountStatus,
    });
  } catch (error) {
    console.error("Admin account status update failed:", error);
    return NextResponse.json(
      { error: "Could not update this account. Please try again." },
      { status: 500 }
    );
  }
}
