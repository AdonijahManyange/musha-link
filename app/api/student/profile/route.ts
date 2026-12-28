import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/* ============================================================
   GET — Current student profile
============================================================ */

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    const email = currentUser?.email;

    if (!email) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        verified: true,

        studentProfile: {
          select: {
            universityId: true,
            university: {
              select: {
                id: true,
                name: true,
                city: true,
              },
            },
            phone: true,
            city: true,
            province: true,
            country: true,
            profilePhotoUrl: true,
            bio: true,
          genderForAnalytics: true,
          ageRangeForAnalytics: true,
          demographicsAnalyticsConsent: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    if (user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Student access required." },
        { status: 403 }
      );
    }

    return NextResponse.json({ user });
  } catch (error) {
    console.error("GET student profile error:", error);

    return NextResponse.json(
      { error: "Failed to load profile." },
      { status: 500 }
    );
  }
}

/* ============================================================
   PATCH — Update student profile
============================================================ */

export async function PATCH(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    const email = currentUser?.email;

    if (!email) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        role: true,
      },
    });

    if (!existingUser) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    if (existingUser.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Student access required." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const name =
      typeof body.name === "string"
        ? body.name.trim()
        : "";

    const universityId =
      typeof body.universityId === "string"
        ? body.universityId.trim()
        : "";

    const phone =
      typeof body.phone === "string"
        ? body.phone.trim()
        : "";

    const city =
      typeof body.city === "string"
        ? body.city.trim()
        : "";

    const province =
      typeof body.province === "string"
        ? body.province.trim()
        : "";

    const country =
      typeof body.country === "string"
        ? body.country.trim()
        : "";

    const bio =
      typeof body.bio === "string"
        ? body.bio.trim()
        : "";
    const hasDemographicsUpdate = typeof body.demographicsAnalyticsConsent === "boolean";
    const allowedGenderValues = ["WOMAN", "MAN", "NON_BINARY", "ANOTHER_IDENTITY", "PREFER_NOT_TO_SAY"];
    const allowedAgeRanges = ["AGE_13_17", "AGE_18_24", "AGE_25_34", "AGE_35_44", "AGE_45_54", "AGE_55_64", "AGE_65_PLUS"];
    if (hasDemographicsUpdate && body.demographicsAnalyticsConsent && body.genderForAnalytics && !allowedGenderValues.includes(body.genderForAnalytics)) {
      return NextResponse.json({ error: "Choose a valid gender option." }, { status: 400 });
    }
    if (hasDemographicsUpdate && body.demographicsAnalyticsConsent && body.ageRangeForAnalytics && !allowedAgeRanges.includes(body.ageRangeForAnalytics)) {
      return NextResponse.json({ error: "Choose a valid age range." }, { status: 400 });
    }
    const demographicsData = hasDemographicsUpdate
      ? {
          genderForAnalytics: body.demographicsAnalyticsConsent && allowedGenderValues.includes(body.genderForAnalytics) && body.genderForAnalytics !== "PREFER_NOT_TO_SAY" ? body.genderForAnalytics : null,
          ageRangeForAnalytics: body.demographicsAnalyticsConsent && allowedAgeRanges.includes(body.ageRangeForAnalytics) ? body.ageRangeForAnalytics : null,
          demographicsAnalyticsConsent: body.demographicsAnalyticsConsent,
        }
      : {};

    if (!name) {
      return NextResponse.json(
        { error: "Full name is required." },
        { status: 400 }
      );
    }

    /* --------------------------------------------------------
       Validate university if one was selected
    -------------------------------------------------------- */

    if (universityId) {
      const university = await prisma.university.findUnique({
        where: { id: universityId },
        select: { id: true },
      });

      if (!university) {
        return NextResponse.json(
          { error: "Selected university was not found." },
          { status: 400 }
        );
      }
    }

    /* --------------------------------------------------------
       Update User + StudentProfile together
    -------------------------------------------------------- */

    const user = await prisma.user.update({
      where: { id: existingUser.id },

      data: {
        name,

        studentProfile: {
          upsert: {
            create: {
              universityId: universityId || null,
              phone: phone || null,
              city: city || null,
              province: province || null,
              country: country || null,
              bio: bio || null,
              ...demographicsData,
            },

            update: {
              universityId: universityId || null,
              phone: phone || null,
              city: city || null,
              province: province || null,
              country: country || null,
              bio: bio || null,
              ...demographicsData,
            },
          },
        },
      },

      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        verified: true,

        studentProfile: {
          select: {
            universityId: true,
            university: {
              select: {
                id: true,
                name: true,
                city: true,
              },
            },
            phone: true,
            city: true,
            province: true,
            country: true,
            profilePhotoUrl: true,
            bio: true,
            genderForAnalytics: true,
            ageRangeForAnalytics: true,
            demographicsAnalyticsConsent: true,
          },
        },
      },
    });

    return NextResponse.json({
      message: "Profile updated successfully.",
      user,
    });
  } catch (error) {
    console.error("PATCH student profile error:", error);

    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}
