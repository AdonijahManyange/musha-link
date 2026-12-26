import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request
) {
  try {
    const { role, universityId, schoolEmail, verificationMethod, genderForAnalytics, ageRangeForAnalytics, countryForAnalytics, demographicsAnalyticsConsent } =
      await request.json();

    if (
      role !== "STUDENT" &&
      role !== "LANDLORD"
    ) {
      return NextResponse.json(
        {
          error:
            "Invalid account type.",
        },
        {
          status: 400,
        }
      );
    }

    let validatedUniversityId = "";
    let normalizedSchoolEmail = "";
    const acceptedGenderValues = ["WOMAN", "MAN", "NON_BINARY", "ANOTHER_IDENTITY", "PREFER_NOT_TO_SAY"];
    const acceptedAgeRanges = ["AGE_13_17", "AGE_18_24", "AGE_25_34", "AGE_35_44", "AGE_45_54", "AGE_55_64", "AGE_65_PLUS"];
    const consentToDemographics = role === "STUDENT" && demographicsAnalyticsConsent === true;
    if (consentToDemographics && genderForAnalytics && !acceptedGenderValues.includes(genderForAnalytics)) {
      return NextResponse.json({ error: "Choose a valid gender option." }, { status: 400 });
    }
    if (consentToDemographics && ageRangeForAnalytics && !acceptedAgeRanges.includes(ageRangeForAnalytics)) {
      return NextResponse.json({ error: "Choose a valid age range." }, { status: 400 });
    }
    let studentVerificationMethod: "SCHOOL_EMAIL" | "STUDENT_CARD" = "SCHOOL_EMAIL";
    if (role === "STUDENT") {
      studentVerificationMethod = verificationMethod === "STUDENT_CARD" ? "STUDENT_CARD" : "SCHOOL_EMAIL";
      normalizedSchoolEmail = typeof schoolEmail === "string" ? schoolEmail.trim().toLowerCase() : "";
      if (typeof universityId !== "string" || (studentVerificationMethod === "SCHOOL_EMAIL" && (!normalizedSchoolEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedSchoolEmail)))) {
        return NextResponse.json({ error: "Select your university and enter a valid school email or choose student card review." }, { status: 400 });
      }
      const university = await prisma.university.findUnique({ where: { id: universityId }, select: { id: true } });
      if (!university) return NextResponse.json({ error: "Select a valid university." }, { status: 400 });
      validatedUniversityId = university.id;
    }

    const response =
      NextResponse.json({
        success: true,
      });

    /*
     * Remember which account type the user selected.
     */
    response.cookies.set(
      "musha_signup_role",
      role,
      {
        httpOnly: true,
        sameSite: "lax",
        secure:
          process.env.NODE_ENV ===
          "production",
        maxAge: 10 * 60,
        path: "/",
      }
    );

    /*
     * Explicitly tell the authentication
     * system this is a SIGNUP flow.
     */
    response.cookies.set(
      "musha_auth_flow",
      "signup",
      {
        httpOnly: true,
        sameSite: "lax",
        secure:
          process.env.NODE_ENV ===
          "production",
        maxAge: 10 * 60,
        path: "/",
      }
    );

    if (role === "STUDENT") {
      response.cookies.set("musha_signup_university", validatedUniversityId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 10 * 60, path: "/" });
      response.cookies.set("musha_signup_school_email", normalizedSchoolEmail, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 10 * 60, path: "/" });
      response.cookies.set("musha_signup_verification_method", studentVerificationMethod, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 10 * 60, path: "/" });
      response.cookies.set("musha_signup_gender", consentToDemographics && acceptedGenderValues.includes(genderForAnalytics) && genderForAnalytics !== "PREFER_NOT_TO_SAY" ? genderForAnalytics : "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 10 * 60, path: "/" });
      response.cookies.set("musha_signup_age", consentToDemographics && acceptedAgeRanges.includes(ageRangeForAnalytics) ? ageRangeForAnalytics : "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 10 * 60, path: "/" });
      response.cookies.set("musha_signup_country", consentToDemographics && typeof countryForAnalytics === "string" ? countryForAnalytics.trim().slice(0, 80) : "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 10 * 60, path: "/" });
      response.cookies.set("musha_signup_demographics_consent", consentToDemographics ? "true" : "false", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 10 * 60, path: "/" });
    }

    return response;
  } catch {
    return NextResponse.json(
      {
        error:
          "Something went wrong.",
      },
      {
        status: 500,
      }
    );
  }
}
