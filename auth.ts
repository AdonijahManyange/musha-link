import NextAuth, { CredentialsSignin } from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { comparePassword } from "@/lib/hash";

class SuspendedAccountSignin extends CredentialsSignin {
  code = "account-suspended";
}

export const { handlers, auth } = NextAuth({
  secret: process.env.AUTH_SECRET,

  providers: [
    // ==========================================================
    // GOOGLE
    // ==========================================================

    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,

      authorization: {
        params: {
          prompt: "select_account",
        },
      },
    }),

    // ==========================================================
    // EMAIL + PASSWORD
    // ==========================================================

    Credentials({
      name: "Email and Password",

      credentials: {
        email: {
          label: "Email",
          type: "email",
        },

        password: {
          label: "Password",
          type: "password",
        },
      },

      async authorize(credentials) {
        if (
          typeof credentials?.email !== "string" ||
          typeof credentials?.password !== "string"
        ) {
          return null;
        }

        const email = credentials.email
          .trim()
          .toLowerCase();

        const user = await prisma.user.findUnique({
          where: {
            email,
          },
        });

        if (!user || !user.password) {
          return null;
        }

        const passwordMatches =
          await comparePassword(
            credentials.password,
            user.password
          );

        if (!passwordMatches) {
          return null;
        }

        if (user.accountStatus !== "ACTIVE") {
          throw new SuspendedAccountSignin();
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],

  // ============================================================
  // CALLBACKS
  // ============================================================

  callbacks: {
    // ==========================================================
    // SIGN IN
    // ==========================================================

    async signIn({ user, account }) {
      /*
       * Only apply the special account-creation logic
       * to Google authentication.
       *
       * Credentials users are handled by authorize().
       */

      if (
        account?.provider !== "google" ||
        !user.email
      ) {
        return true;
      }

      const email = user.email
        .trim()
        .toLowerCase();

      // --------------------------------------------------------
      // Check whether this Google account already exists
      // --------------------------------------------------------

      const existingUser =
        await prisma.user.findUnique({
          where: {
            email,
          },
          select: {
            accountStatus: true,
          },
        });

      // Existing account → allow normal login.
      if (existingUser) {
        return existingUser.accountStatus === "ACTIVE"
          ? true
          : "/auth/login?error=account-suspended";
      }

      // --------------------------------------------------------
      // New Google account
      // --------------------------------------------------------

      const cookieStore = await cookies();

      const signupRole =
        cookieStore.get(
          "musha_signup_role"
        )?.value;
      const signupUniversityId = cookieStore.get("musha_signup_university")?.value;
      const signupSchoolEmail = cookieStore.get("musha_signup_school_email")?.value;
      const signupVerificationMethod = cookieStore.get("musha_signup_verification_method")?.value;
      const signupGender = cookieStore.get("musha_signup_gender")?.value;
      const signupAge = cookieStore.get("musha_signup_age")?.value;
      const signupCountry = cookieStore.get("musha_signup_country")?.value?.trim().slice(0, 80) || null;
      const signupDemographicsConsent = cookieStore.get("musha_signup_demographics_consent")?.value === "true";
      const allowedSignupGenders = ["WOMAN", "MAN", "NON_BINARY", "ANOTHER_IDENTITY"] as const;
      const allowedSignupAgeRanges = ["AGE_13_17", "AGE_18_24", "AGE_25_34", "AGE_35_44", "AGE_45_54", "AGE_55_64", "AGE_65_PLUS"] as const;
      const genderForAnalytics = allowedSignupGenders.find((value) => value === signupGender) ?? null;
      const ageRangeForAnalytics = allowedSignupAgeRanges.find((value) => value === signupAge) ?? null;
      const canSaveDemographics = signupDemographicsConsent;

      /*
       * IMPORTANT:
       *
       * If there is no signup role, this Google login came
       * from the LOGIN page rather than the SIGNUP page.
       *
       * We must NOT automatically create the account as
       * STUDENT.
       *
       * Send the user to signup so they can choose:
       *
       *   Student
       *   Landlord
       */

      if (
        signupRole !== "STUDENT" &&
        signupRole !== "LANDLORD"
      ) {
        return "/auth/signup";
      }

      if (signupRole === "STUDENT" && (!signupUniversityId || (signupVerificationMethod !== "STUDENT_CARD" && !signupSchoolEmail))) {
        return "/auth/signup";
      }

      // --------------------------------------------------------
      // Create the new account using the selected role
      // --------------------------------------------------------

      await prisma.user.create({
        data: {
          name: user.name,
          email,
          password: null,

          role:
            signupRole === "LANDLORD"
              ? "LANDLORD"
              : "STUDENT",

          verified: false,
          ...(signupRole === "STUDENT" ? {
            studentProfile: {
              create: {
                universityId: signupUniversityId,
                genderForAnalytics: canSaveDemographics ? genderForAnalytics : null,
                ageRangeForAnalytics: canSaveDemographics ? ageRangeForAnalytics : null,
                country: canSaveDemographics ? signupCountry : null,
                demographicsAnalyticsConsent: canSaveDemographics,
              },
            },
            studentVerification: { create: { method: signupVerificationMethod === "STUDENT_CARD" ? "STUDENT_CARD" : "SCHOOL_EMAIL", schoolEmail: signupSchoolEmail || null } },
          } : {}),
          notifications: {
            create: {
              type: "SYSTEM",
              title: signupRole === "STUDENT" ? "Verify your student status" : "Complete landlord verification",
              message: signupRole === "STUDENT"
                ? "Verify your student status to contact landlords and request property viewings."
                : "Complete landlord verification to publish listings and connect with students.",
              link: signupRole === "STUDENT"
                ? "/dashboard/student/verification"
                : "/dashboard/landlord/verification",
            },
          },
        },
      });

      // --------------------------------------------------------
      // Account created successfully
      // --------------------------------------------------------

      return true;
    },

    // ==========================================================
    // JWT
    // ==========================================================

    async jwt({ token, user }) {
      if (user?.email) {
        const dbUser = await prisma.user.findUnique({
          where: {
            email: user.email.trim().toLowerCase(),
          },
          select: {
            id: true,
            role: true,
          },
        });

        if (dbUser) {
          token.userId = dbUser.id;
          token.role = dbUser.role;
        }
      }

      return token;
    },

    // ==========================================================
    // SESSION
    // ==========================================================

    async session({ session, token }) {
      if (session.user) {
        session.user.id =
          token.userId as string;

        session.user.role =
          token.role as
            | "STUDENT"
            | "LANDLORD"
            | "ADMIN";
      }

      return session;
    },
  },
});
