import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  appointmentSlots,
  appointments,
  farmers,
  labServices,
  laboratories,
  notifications,
  reviews,
  soilReports,
  soilSamples,
  supportTickets,
  users,
} from './src/db/schema.ts';
import { ensureDemoDataSeeded } from './src/db/seed.ts';
import {
  type AuthRequest,
  createSignedToken,
  getOrCreateFirebaseUser,
  hashPassword,
  optionalAuth,
  requireAuth,
  requireRole,
  verifyPassword,
} from './src/middleware/auth.ts';
import { askSoilAssistant, type SoilReportContext } from './src/lib/gemini.ts';
import {
  checkSupabaseAppointmentsTable,
  fetchSupabaseAppointments,
  syncAppointmentToSupabase,
  updateAppointmentStatusInSupabase,
  updateSupabaseAppointment,
} from './src/lib/supabase.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '6mb' }));

// 1. Health check (instantaneous, non-blocking for container readiness probes)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'SoilCare API' });
});

// Ensure demo data exists lazily on API requests (without startup DB probes)
app.use('/api', async (req, _res, next) => {
  if (req.path === '/supabase/status') {
    return next();
  }
  try {
    await ensureDemoDataSeeded();
  } catch (err) {
    console.error('Seed check error:', err);
  }
  next();
});

app.get('/api/supabase/status', async (_req: Request, res: Response) => {
  const status = await checkSupabaseAppointmentsTable();
  res.json(status);
});

// 2. Authentication & Profile Routes
app.post('/api/auth/session', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const authUser = req.authUser!;
    const { fullName, phone, role, village, district, pinCode, farmLocation, landAreaAcres, primaryCrops } =
      req.body || {};

    if (fullName || phone) {
      await db
        .update(users)
        .set({
          ...(fullName ? { fullName: String(fullName).slice(0, 120) } : {}),
          ...(phone ? { phone: String(phone).slice(0, 30) } : {}),
        })
        .where(eq(users.id, authUser.id));
    }

    // Allow initial role selection only if user was just created as farmer and explicitly requests lab_admin
    if (role === 'lab_admin' && authUser.role === 'farmer') {
      await db.update(users).set({ role: 'lab_admin' }).where(eq(users.id, authUser.id));
      authUser.role = 'lab_admin';
    }

    if (authUser.role === 'farmer') {
      const existingFarmer = await db
        .select()
        .from(farmers)
        .where(eq(farmers.userId, authUser.id))
        .limit(1);
      if (existingFarmer.length === 0) {
        await db.insert(farmers).values({
          userId: authUser.id,
          fullName: fullName || authUser.fullName,
          phone: phone || authUser.phone || '',
          village: village || '',
          district: district || '',
          pinCode: pinCode || '',
          farmLocation: farmLocation || '',
          landAreaAcres: Number(landAreaAcres) > 0 ? Number(landAreaAcres) : 2.5,
          primaryCrops: primaryCrops || 'Paddy, Ragi',
        });
      }
    }

    const [freshUser] = await db.select().from(users).where(eq(users.id, authUser.id)).limit(1);
    const [farmerProfile] = await db
      .select()
      .from(farmers)
      .where(eq(farmers.userId, authUser.id))
      .limit(1);

    res.json({
      user: {
        id: freshUser.id,
        uid: freshUser.uid,
        email: freshUser.email,
        fullName: freshUser.fullName,
        phone: freshUser.phone,
        role: freshUser.role,
        language: freshUser.language,
        isDemo: freshUser.isDemo,
      },
      farmerProfile: farmerProfile || null,
    });
  } catch (err) {
    console.error('Session sync failed:', err);
    res.status(500).json({ error: 'Unable to synchronize user session.' });
  }
});

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const {
      email,
      password,
      fullName,
      phone,
      role,
      village,
      district,
      pinCode,
      farmLocation,
      landAreaAcres,
      primaryCrops,
      labName,
      labAddress,
      labCity,
    } = req.body || {};

    if (!email || !password || !fullName) {
      return res.status(400).json({ error: 'Full name, email, and password are required.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const assignedRole = role === 'lab_admin' ? 'lab_admin' : 'farmer';
    const uid = `local-${crypto.randomUUID()}`;
    const passwordHash = hashPassword(String(password));

    const [createdUser] = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        passwordHash,
        fullName: String(fullName).trim(),
        phone: phone ? String(phone).trim() : '',
        role: assignedRole,
        language: 'en',
        isDemo: false,
      })
      .returning();

    let farmerProfile = null;
    if (assignedRole === 'farmer') {
      const [fp] = await db
        .insert(farmers)
        .values({
          userId: createdUser.id,
          fullName: createdUser.fullName,
          phone: createdUser.phone || '',
          village: village ? String(village).trim() : '',
          district: district ? String(district).trim() : '',
          pinCode: pinCode ? String(pinCode).trim() : '',
          farmLocation: farmLocation ? String(farmLocation).trim() : '',
          landAreaAcres: Number(landAreaAcres) > 0 ? Number(landAreaAcres) : 2.0,
          primaryCrops: primaryCrops ? String(primaryCrops).trim() : 'Paddy, Pulses',
        })
        .returning();
      farmerProfile = fp;
    } else if (assignedRole === 'lab_admin') {
      const code = `LAB-${Math.floor(1000 + Math.random() * 9000)}`;
      const [newLab] = await db
        .insert(laboratories)
        .values({
          ownerUserId: createdUser.id,
          name: labName ? String(labName).trim() : `${createdUser.fullName} Soil Laboratory`,
          code,
          description: 'Registered soil testing laboratory on SoilCare awaiting Super Admin verification.',
          address: labAddress ? String(labAddress).trim() : 'Main Road, Agri Market Yard',
          village: village ? String(village).trim() : '',
          district: district ? String(district).trim() : 'Bengaluru Rural',
          city: labCity ? String(labCity).trim() : 'Bengaluru',
          state: 'Karnataka',
          pinCode: pinCode ? String(pinCode).trim() : '560001',
          phone: createdUser.phone || '+91 90000 00000',
          email: cleanEmail,
          latitude: 12.9716,
          longitude: 77.5946,
          verified: false,
          isDemo: false,
          imageUrl: '/src/assets/images/lab_soil_testing_1796658451362.jpg',
          accreditation: 'Pending Verification',
        })
        .returning();

      await db.insert(labServices).values([
        {
          labId: newLab.id,
          serviceKey: 'ph',
          name: 'Soil pH Testing',
          description: 'Standard soil acidity and alkalinity test.',
          priceInr: 120,
          processingDays: 1,
          isActive: true,
        },
        {
          labId: newLab.id,
          serviceKey: 'complete_health',
          name: 'Complete Soil Health Testing (12 Parameters)',
          description: 'pH, EC, OC, N, P, K, and micronutrients package.',
          priceInr: 600,
          processingDays: 3,
          isActive: true,
        },
      ]);
    }

    const token = createSignedToken({
      uid: createdUser.uid,
      role: createdUser.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.status(201).json({
      token,
      user: {
        id: createdUser.id,
        uid: createdUser.uid,
        email: createdUser.email,
        fullName: createdUser.fullName,
        phone: createdUser.phone,
        role: createdUser.role,
        language: createdUser.language,
        isDemo: createdUser.isDemo,
      },
      farmerProfile,
    });
  } catch (err) {
    console.error('Register failed:', err);
    res.status(500).json({ error: 'Unable to complete registration right now.' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const found = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    if (found.length === 0 || !found[0].passwordHash) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const u = found[0];
    if (!verifyPassword(String(password), u.passwordHash!)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const [farmerProfile] = await db
      .select()
      .from(farmers)
      .where(eq(farmers.userId, u.id))
      .limit(1);

    const token = createSignedToken({
      uid: u.uid,
      role: u.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.json({
      token,
      user: {
        id: u.id,
        uid: u.uid,
        email: u.email,
        fullName: u.fullName,
        phone: u.phone,
        role: u.role,
        language: u.language,
        isDemo: u.isDemo,
      },
      farmerProfile: farmerProfile || null,
    });
  } catch (err) {
    console.error('Login failed:', err);
    res.status(500).json({ error: 'Unable to sign in.' });
  }
});

app.post('/api/auth/demo-login', async (req: Request, res: Response) => {
  try {
    const { demoRole } = req.body || {};
    const uidMap: Record<string, string> = {
      farmer: 'demo-farmer-001',
      lab_admin: 'demo-lab-admin-001',
      super_admin: 'demo-super-admin-001',
    };
    const targetUid = uidMap[String(demoRole)];
    if (!targetUid) {
      return res.status(400).json({ error: 'Invalid demo role requested.' });
    }

    const found = await db
      .select()
      .from(users)
      .where(and(eq(users.uid, targetUid), eq(users.isDemo, true)))
      .limit(1);
    if (found.length === 0) {
      return res.status(404).json({ error: 'Demo account unavailable.' });
    }
    const u = found[0];
    const [farmerProfile] = await db
      .select()
      .from(farmers)
      .where(eq(farmers.userId, u.id))
      .limit(1);

    const token = createSignedToken({
      uid: u.uid,
      role: u.role,
      exp: Date.now() + 1000 * 60 * 60 * 24,
    });

    res.json({
      token,
      user: {
        id: u.id,
        uid: u.uid,
        email: u.email,
        fullName: u.fullName,
        phone: u.phone,
        role: u.role,
        language: u.language,
        isDemo: u.isDemo,
      },
      farmerProfile: farmerProfile || null,
    });
  } catch (err) {
    console.error('Demo login failed:', err);
    res.status(500).json({ error: 'Unable to start demo session.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.authUser!;
    const [farmerProfile] = await db
      .select()
      .from(farmers)
      .where(eq(farmers.userId, u.id))
      .limit(1);
    const [managedLab] = await db
      .select()
      .from(laboratories)
      .where(eq(laboratories.ownerUserId, u.id))
      .limit(1);

    res.json({
      user: u,
      farmerProfile: farmerProfile || null,
      managedLab: managedLab || null,
    });
  } catch (err) {
    console.error('Fetch me failed:', err);
    res.status(500).json({ error: 'Failed to load account profile.' });
  }
});

app.patch('/api/auth/language', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const lang = req.body?.language === 'kn' ? 'kn' : 'en';
    await db
      .update(users)
      .set({ language: lang })
      .where(eq(users.id, req.authUser!.id));
    res.json({ language: lang });
  } catch (err) {
    console.error('Language update failed:', err);
    res.status(500).json({ error: 'Failed to update language preference.' });
  }
});

app.put('/api/farmer/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.authUser!;
    const { fullName, phone, village, district, state, pinCode, farmLocation, landAreaAcres, primaryCrops } =
      req.body || {};

    if (!fullName || !String(fullName).trim()) {
      return res.status(400).json({ error: 'Farmer name is required.' });
    }

    await db
      .update(users)
      .set({
        fullName: String(fullName).trim(),
        phone: phone ? String(phone).trim() : '',
      })
      .where(eq(users.id, u.id));

    const existing = await db
      .select()
      .from(farmers)
      .where(eq(farmers.userId, u.id))
      .limit(1);

    let profile;
    if (existing.length === 0) {
      const [inserted] = await db
        .insert(farmers)
        .values({
          userId: u.id,
          fullName: String(fullName).trim(),
          phone: phone ? String(phone).trim() : '',
          village: village ? String(village).trim() : '',
          district: district ? String(district).trim() : '',
          state: state ? String(state).trim() : 'Karnataka',
          pinCode: pinCode ? String(pinCode).trim() : '',
          farmLocation: farmLocation ? String(farmLocation).trim() : '',
          landAreaAcres: Number(landAreaAcres) > 0 ? Number(landAreaAcres) : 2.5,
          primaryCrops: primaryCrops ? String(primaryCrops).trim() : 'Paddy, Ragi',
        })
        .returning();
      profile = inserted;
    } else {
      const [updated] = await db
        .update(farmers)
        .set({
          fullName: String(fullName).trim(),
          phone: phone ? String(phone).trim() : '',
          village: village ? String(village).trim() : '',
          district: district ? String(district).trim() : '',
          state: state ? String(state).trim() : 'Karnataka',
          pinCode: pinCode ? String(pinCode).trim() : '',
          farmLocation: farmLocation ? String(farmLocation).trim() : '',
          landAreaAcres: Number(landAreaAcres) > 0 ? Number(landAreaAcres) : 2.5,
          primaryCrops: primaryCrops ? String(primaryCrops).trim() : 'Paddy, Ragi',
        })
        .where(eq(farmers.userId, u.id))
        .returning();
      profile = updated;
    }

    res.json({ farmerProfile: profile });
  } catch (err) {
    console.error('Update farmer profile failed:', err);
    res.status(500).json({ error: 'Unable to update farmer profile.' });
  }
});

// 3. Laboratories Discovery & Comparison
app.get('/api/labs', async (req: Request, res: Response) => {
  try {
    const q = String(req.query.q || '').trim();
    const serviceKey = String(req.query.serviceKey || '').trim();
    const verifiedOnly = req.query.verified === 'true';
    const sampleCollectionOnly = req.query.sampleCollection === 'true';
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;

    const conditions = [];
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(laboratories.name, pattern),
          ilike(laboratories.village, pattern),
          ilike(laboratories.district, pattern),
          ilike(laboratories.city, pattern),
          ilike(laboratories.pinCode, pattern),
          ilike(laboratories.address, pattern)
        )
      );
    }
    if (verifiedOnly) {
      conditions.push(eq(laboratories.verified, true));
    }
    if (sampleCollectionOnly) {
      conditions.push(eq(laboratories.supportsSampleCollection, true));
    }

    const labRows =
      conditions.length > 0
        ? await db
            .select()
            .from(laboratories)
            .where(and(...conditions))
            .orderBy(desc(laboratories.verified), desc(laboratories.ratingAvg))
        : await db
            .select()
            .from(laboratories)
            .orderBy(desc(laboratories.verified), desc(laboratories.ratingAvg));

    const allServices = await db
      .select()
      .from(labServices)
      .where(eq(labServices.isActive, true));

    const enriched = labRows
      .map((lab) => {
        const services = allServices.filter((s) => s.labId === lab.id);
        const minPrice = services.length > 0 ? Math.min(...services.map((s) => s.priceInr)) : 0;
        return {
          ...lab,
          services,
          minPrice,
        };
      })
      .filter((lab) => {
        if (serviceKey && !lab.services.some((s) => s.serviceKey === serviceKey)) {
          return false;
        }
        if (maxPrice !== null && !Number.isNaN(maxPrice)) {
          const relevantPrice = serviceKey
            ? lab.services.find((s) => s.serviceKey === serviceKey)?.priceInr ?? Infinity
            : lab.minPrice;
          if (relevantPrice > maxPrice) return false;
        }
        return true;
      });

    res.json({ laboratories: enriched });
  } catch (err) {
    console.error('Fetch labs failed:', err);
    res.status(500).json({ error: 'Unable to load laboratories.' });
  }
});

app.get('/api/labs/:id', async (req: Request, res: Response) => {
  try {
    const labId = Number(req.params.id);
    if (!Number.isInteger(labId) || labId <= 0) {
      return res.status(400).json({ error: 'Invalid laboratory ID.' });
    }

    const [lab] = await db
      .select()
      .from(laboratories)
      .where(eq(laboratories.id, labId))
      .limit(1);
    if (!lab) {
      return res.status(404).json({ error: 'Laboratory not found.' });
    }

    const services = await db
      .select()
      .from(labServices)
      .where(and(eq(labServices.labId, labId), eq(labServices.isActive, true)));

    const today = new Date().toISOString().slice(0, 10);
    const slots = await db
      .select()
      .from(appointmentSlots)
      .where(
        and(
          eq(appointmentSlots.labId, labId),
          sql`${appointmentSlots.slotDate} >= ${today}`
        )
      )
      .orderBy(appointmentSlots.slotDate, appointmentSlots.id);

    const labReviews = await db
      .select()
      .from(reviews)
      .where(eq(reviews.labId, labId))
      .orderBy(desc(reviews.createdAt));

    res.json({ laboratory: lab, services, slots, reviews: labReviews });
  } catch (err) {
    console.error('Fetch lab details failed:', err);
    res.status(500).json({ error: 'Unable to load laboratory details.' });
  }
});

app.post('/api/labs/:id/reviews', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const labId = Number(req.params.id);
    const { rating, comment } = req.body || {};
    const numRating = Number(rating);
    if (!Number.isInteger(labId) || labId <= 0 || !Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ error: 'Please provide a valid rating between 1 and 5.' });
    }
    if (!comment || String(comment).trim().length < 4) {
      return res.status(400).json({ error: 'Please write a short review comment.' });
    }

    const [created] = await db
      .insert(reviews)
      .values({
        labId,
        userId: req.authUser!.id,
        authorName: req.authUser!.fullName,
        rating: numRating,
        comment: String(comment).trim().slice(0, 600),
        isDemo: req.authUser!.isDemo,
      })
      .returning();

    const allLabReviews = await db.select().from(reviews).where(eq(reviews.labId, labId));
    const avg =
      allLabReviews.reduce((sum, r) => sum + r.rating, 0) / Math.max(1, allLabReviews.length);

    await db
      .update(laboratories)
      .set({
        ratingAvg: Number(avg.toFixed(1)),
        reviewCount: allLabReviews.length,
      })
      .where(eq(laboratories.id, labId));

    res.status(201).json({ review: created });
  } catch (err) {
    console.error('Create review failed:', err);
    res.status(500).json({ error: 'Unable to submit review.' });
  }
});

// 4. Soil Testing Services Catalog
app.get('/api/services', async (_req: Request, res: Response) => {
  try {
    const rows = await db
      .select({
        service: labServices,
        labName: laboratories.name,
        labCity: laboratories.city,
        labVerified: laboratories.verified,
        labIsDemo: laboratories.isDemo,
      })
      .from(labServices)
      .innerJoin(laboratories, eq(labServices.labId, laboratories.id))
      .where(eq(labServices.isActive, true));

    res.json({ services: rows });
  } catch (err) {
    console.error('Fetch services failed:', err);
    res.status(500).json({ error: 'Unable to load testing services.' });
  }
});

// 5. Appointment Slots & Double-Booking Prevention
app.get('/api/slots', async (req: Request, res: Response) => {
  try {
    const labId = Number(req.query.labId);
    const date = String(req.query.date || '').trim();
    if (!Number.isInteger(labId) || labId <= 0) {
      return res.status(400).json({ error: 'Valid laboratory ID is required.' });
    }

    const conditions = [eq(appointmentSlots.labId, labId)];
    if (date) {
      conditions.push(eq(appointmentSlots.slotDate, date));
    } else {
      const today = new Date().toISOString().slice(0, 10);
      conditions.push(sql`${appointmentSlots.slotDate} >= ${today}`);
    }

    const slots = await db
      .select()
      .from(appointmentSlots)
      .where(and(...conditions))
      .orderBy(appointmentSlots.slotDate, appointmentSlots.id);

    res.json({ slots });
  } catch (err) {
    console.error('Fetch slots failed:', err);
    res.status(500).json({ error: 'Unable to load available time slots.' });
  }
});

app.post('/api/appointments', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    let actorId: number;
    let actorName: string;

    if (req.authUser) {
      actorId = req.authUser.id;
      actorName = req.authUser.fullName;
    } else {
      const [existingGuest] = await db
        .select()
        .from(users)
        .where(eq(users.uid, 'guest-bookings-soilcare'))
        .limit(1);
      if (existingGuest) {
        actorId = existingGuest.id;
        actorName = existingGuest.fullName;
      } else {
        const [createdGuest] = await db
          .insert(users)
          .values({
            uid: 'guest-bookings-soilcare',
            email: 'guest.bookings@soilcare.in',
            fullName: 'Guest Farmer',
            role: 'farmer',
            isDemo: false,
          })
          .returning();
        actorId = createdGuest.id;
        actorName = createdGuest.fullName;
      }
    }

    const {
      labId,
      serviceId,
      farmerName,
      mobileNumber,
      villageDistrict,
      farmLocation,
      landArea,
      currentCrop,
      preferredCrop,
      appointmentDate,
      timeSlot,
      sampleCount,
      collectionType,
      instructions,
    } = req.body || {};

    const numLabId = Number(labId);
    const numServiceId = Number(serviceId);
    const countSamples = Math.max(1, Math.min(20, Number(sampleCount) || 1));

    if (
      !Number.isInteger(numLabId) ||
      !Number.isInteger(numServiceId) ||
      !farmerName ||
      !mobileNumber ||
      !villageDistrict ||
      !farmLocation ||
      !landArea ||
      !currentCrop ||
      !preferredCrop ||
      !appointmentDate ||
      !timeSlot
    ) {
      return res.status(400).json({ error: 'Please complete all required appointment fields.' });
    }

    const [lab] = await db
      .select()
      .from(laboratories)
      .where(eq(laboratories.id, numLabId))
      .limit(1);
    if (!lab) {
      return res.status(404).json({ error: 'Selected laboratory was not found.' });
    }

    const [svc] = await db
      .select()
      .from(labServices)
      .where(and(eq(labServices.id, numServiceId), eq(labServices.labId, numLabId)))
      .limit(1);
    if (!svc) {
      return res.status(404).json({ error: 'Selected testing service is unavailable at this lab.' });
    }

    const chosenCollection =
      collectionType === 'home_collection' && lab.supportsSampleCollection
        ? 'home_collection'
        : 'lab_visit';

    const collectionAddon = chosenCollection === 'home_collection' ? lab.sampleCollectionFee : 0;
    const totalPrice = svc.priceInr * countSamples + collectionAddon;

    const bookingCode = `SC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const sampleCode = `SMP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const createdAppointment = await db.transaction(async (tx) => {
      // Check existing slot for double booking prevention
      const [slot] = await tx
        .select()
        .from(appointmentSlots)
        .where(
          and(
            eq(appointmentSlots.labId, numLabId),
            eq(appointmentSlots.slotDate, String(appointmentDate)),
            eq(appointmentSlots.timeSlot, String(timeSlot))
          )
        )
        .limit(1);

      if (slot) {
        if (slot.isBlocked || slot.bookedCount >= slot.maxCapacity) {
          throw new Error('SLOT_UNAVAILABLE');
        }
        await tx
          .update(appointmentSlots)
          .set({ bookedCount: slot.bookedCount + 1 })
          .where(eq(appointmentSlots.id, slot.id));
      } else {
        // Check if farmer already booked same lab/date/timeSlot
        const duplicate = await tx
          .select()
          .from(appointments)
          .where(
            and(
              eq(appointments.labId, numLabId),
              eq(appointments.appointmentDate, String(appointmentDate)),
              eq(appointments.timeSlot, String(timeSlot)),
              eq(appointments.userId, actorId)
            )
          )
          .limit(1);
        if (duplicate.length > 0 && req.authUser) {
          throw new Error('DUPLICATE_BOOKING');
        }
        await tx.insert(appointmentSlots).values({
          labId: numLabId,
          slotDate: String(appointmentDate),
          timeSlot: String(timeSlot),
          maxCapacity: 3,
          bookedCount: 1,
          isBlocked: false,
        });
      }

      const [appt] = await tx
        .insert(appointments)
        .values({
          bookingCode,
          userId: actorId,
          labId: numLabId,
          serviceId: svc.id,
          farmerName: String(farmerName).trim(),
          mobileNumber: String(mobileNumber).trim(),
          villageDistrict: String(villageDistrict).trim(),
          farmLocation: String(farmLocation).trim(),
          landArea: String(landArea).trim(),
          currentCrop: String(currentCrop).trim(),
          preferredCrop: String(preferredCrop).trim(),
          serviceName: svc.name,
          priceInr: totalPrice,
          appointmentDate: String(appointmentDate).trim(),
          timeSlot: String(timeSlot).trim(),
          sampleCount: countSamples,
          collectionType: chosenCollection,
          instructions: instructions ? String(instructions).trim() : '',
          status: 'requested',
        })
        .returning();

      await tx.insert(soilSamples).values({
        sampleCode,
        appointmentId: appt.id,
        labId: numLabId,
        status: 'requested',
        sampleDepthCm: '0-15 cm',
        collectionMethod: chosenCollection === 'home_collection' ? 'Field Pickup' : 'Lab Drop-off',
        notes: instructions ? String(instructions).trim() : '',
        updatedBy: req.authUser ? actorName : String(farmerName).trim(),
      });

      await tx.insert(notifications).values({
        userId: actorId,
        title: `Appointment Requested (${bookingCode})`,
        message: `Your soil test booking at ${lab.name} for ${appointmentDate} (${timeSlot}) has been sent.`,
        type: 'appointment',
        relatedId: bookingCode,
        isRead: false,
      });

      if (lab.ownerUserId) {
        await tx.insert(notifications).values({
          userId: lab.ownerUserId,
          title: `New Appointment Request (${bookingCode})`,
          message: `${farmerName} requested ${svc.name} (${countSamples} sample(s)) on ${appointmentDate}.`,
          type: 'appointment',
          relatedId: bookingCode,
          isRead: false,
        });
      }

      return { appt, sampleCode, labName: lab.name };
    });

    const supabaseSync = await syncAppointmentToSupabase({
      bookingCode: createdAppointment.appt.bookingCode,
      sampleCode: createdAppointment.sampleCode,
      labId: createdAppointment.appt.labId,
      labName: createdAppointment.labName,
      serviceId: createdAppointment.appt.serviceId,
      serviceName: createdAppointment.appt.serviceName,
      farmerName: createdAppointment.appt.farmerName,
      mobileNumber: createdAppointment.appt.mobileNumber,
      villageDistrict: createdAppointment.appt.villageDistrict,
      farmLocation: createdAppointment.appt.farmLocation,
      landArea: createdAppointment.appt.landArea,
      currentCrop: createdAppointment.appt.currentCrop,
      preferredCrop: createdAppointment.appt.preferredCrop,
      priceInr: createdAppointment.appt.priceInr,
      appointmentDate: createdAppointment.appt.appointmentDate,
      timeSlot: createdAppointment.appt.timeSlot,
      sampleCount: createdAppointment.appt.sampleCount,
      collectionType: createdAppointment.appt.collectionType,
      instructions: createdAppointment.appt.instructions || '',
      status: createdAppointment.appt.status,
    });

    res.status(201).json({
      appointment: createdAppointment.appt,
      sampleCode: createdAppointment.sampleCode,
      labName: createdAppointment.labName,
      supabaseSync,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'SLOT_UNAVAILABLE') {
      return res
        .status(409)
        .json({ error: 'This time slot is now full or blocked. Please select another slot.' });
    }
    if (msg === 'DUPLICATE_BOOKING') {
      return res
        .status(409)
        .json({ error: 'You already have a booking for this laboratory at the selected date and slot.' });
    }
    console.error('Create appointment failed:', err);
    res.status(500).json({ error: 'Unable to create appointment.' });
  }
});

app.get('/api/appointments', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.authUser!;

    let rows;
    if (u.role === 'super_admin') {
      rows = await db
        .select({
          appointment: appointments,
          labName: laboratories.name,
          labCity: laboratories.city,
          labPhone: laboratories.phone,
          sampleCode: soilSamples.sampleCode,
        })
        .from(appointments)
        .innerJoin(laboratories, eq(appointments.labId, laboratories.id))
        .leftJoin(soilSamples, eq(appointments.id, soilSamples.appointmentId))
        .orderBy(desc(appointments.createdAt));
    } else if (u.role === 'lab_admin') {
      const [ownedLab] = await db
        .select()
        .from(laboratories)
        .where(eq(laboratories.ownerUserId, u.id))
        .limit(1);
      if (!ownedLab) {
        return res.json({ appointments: [] });
      }
      rows = await db
        .select({
          appointment: appointments,
          labName: laboratories.name,
          labCity: laboratories.city,
          labPhone: laboratories.phone,
          sampleCode: soilSamples.sampleCode,
        })
        .from(appointments)
        .innerJoin(laboratories, eq(appointments.labId, laboratories.id))
        .leftJoin(soilSamples, eq(appointments.id, soilSamples.appointmentId))
        .where(eq(appointments.labId, ownedLab.id))
        .orderBy(desc(appointments.createdAt));
    } else {
      rows = await db
        .select({
          appointment: appointments,
          labName: laboratories.name,
          labCity: laboratories.city,
          labPhone: laboratories.phone,
          sampleCode: soilSamples.sampleCode,
        })
        .from(appointments)
        .innerJoin(laboratories, eq(appointments.labId, laboratories.id))
        .leftJoin(soilSamples, eq(appointments.id, soilSamples.appointmentId))
        .where(eq(appointments.userId, u.id))
        .orderBy(desc(appointments.createdAt));
    }

    res.json({
      appointments: rows.map((r) => ({
        ...r.appointment,
        labName: r.labName,
        labCity: r.labCity,
        labPhone: r.labPhone,
        sampleCode: r.sampleCode || '',
      })),
    });
  } catch (err) {
    console.error('Fetch appointments failed:', err);
    res.status(500).json({ error: 'Unable to load appointments.' });
  }
});

app.get('/api/appointments/track/:code', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ error: 'Please provide a valid Booking ID or Sample ID.' });
    }

    const rows = await db
      .select({
        appointment: appointments,
        labName: laboratories.name,
        labCity: laboratories.city,
        labPhone: laboratories.phone,
        sample: soilSamples,
      })
      .from(appointments)
      .innerJoin(laboratories, eq(appointments.labId, laboratories.id))
      .leftJoin(soilSamples, eq(appointments.id, soilSamples.appointmentId))
      .where(or(eq(appointments.bookingCode, code), eq(soilSamples.sampleCode, code)))
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({ error: `No booking or sample found for code "${code}".` });
    }

    const row = rows[0];
    const [report] = await db
      .select({ reportCode: soilReports.reportCode })
      .from(soilReports)
      .where(eq(soilReports.appointmentId, row.appointment.id))
      .limit(1);

    res.json({
      tracking: {
        bookingCode: row.appointment.bookingCode,
        sampleCode: row.sample?.sampleCode || 'Pending Assignment',
        status: row.appointment.status,
        serviceName: row.appointment.serviceName,
        appointmentDate: row.appointment.appointmentDate,
        timeSlot: row.appointment.timeSlot,
        collectionType: row.appointment.collectionType,
        sampleCount: row.appointment.sampleCount,
        labName: row.labName,
        labCity: row.labCity,
        labPhone: row.labPhone,
        sampleNotes: row.sample?.notes || '',
        updatedBy: row.sample?.updatedBy || 'Laboratory Team',
        updatedAt: row.appointment.updatedAt,
        rejectionReason: row.appointment.rejectionReason || '',
        reportCode: report?.reportCode || null,
        farmerFirstName: row.appointment.farmerName.split(' ')[0],
      },
    });
  } catch (err) {
    console.error('Track sample failed:', err);
    res.status(500).json({ error: 'Unable to track soil sample status.' });
  }
});

const VALID_STATUSES = [
  'requested',
  'confirmed',
  'rejected',
  'cancelled',
  'sample_pending',
  'sample_received',
  'testing_in_progress',
  'report_generated',
  'completed',
] as const;

app.patch(
  '/api/appointments/:id/status',
  requireAuth,
  requireRole('lab_admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const apptId = Number(req.params.id);
      const { status, notes, rejectionReason } = req.body || {};
      if (!Number.isInteger(apptId) || apptId <= 0) {
        return res.status(400).json({ error: 'Invalid appointment ID.' });
      }
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Invalid status value.' });
      }

      const [appt] = await db
        .select()
        .from(appointments)
        .where(eq(appointments.id, apptId))
        .limit(1);
      if (!appt) {
        return res.status(404).json({ error: 'Appointment not found.' });
      }

      if (req.authUser!.role === 'lab_admin') {
        const [ownedLab] = await db
          .select()
          .from(laboratories)
          .where(eq(laboratories.ownerUserId, req.authUser!.id))
          .limit(1);
        if (!ownedLab || ownedLab.id !== appt.labId) {
          return res.status(403).json({ error: 'You can only manage appointments for your own laboratory.' });
        }
      }

      const nextStatus = status === 'confirmed' ? 'confirmed' : String(status);

      const [updated] = await db
        .update(appointments)
        .set({
          status: nextStatus,
          rejectionReason: nextStatus === 'rejected' ? String(rejectionReason || 'Slot unavailable') : appt.rejectionReason,
          updatedAt: new Date(),
        })
        .where(eq(appointments.id, apptId))
        .returning();

      await db
        .update(soilSamples)
        .set({
          status: nextStatus,
          notes: notes !== undefined ? String(notes) : undefined,
          updatedBy: req.authUser!.fullName,
          updatedAt: new Date(),
        })
        .where(eq(soilSamples.appointmentId, apptId));

      const statusLabels: Record<string, string> = {
        confirmed: 'Appointment Confirmed',
        rejected: 'Appointment Rejected',
        cancelled: 'Appointment Cancelled',
        sample_pending: 'Sample Collection Pending',
        sample_received: 'Sample Received at Lab',
        testing_in_progress: 'Testing in Progress',
        report_generated: 'Report Generated',
        completed: 'Completed',
      };

      await db.insert(notifications).values({
        userId: appt.userId,
        title: `${statusLabels[nextStatus] || 'Status Updated'} (${appt.bookingCode})`,
        message:
          nextStatus === 'rejected' || nextStatus === 'cancelled'
            ? `Your booking ${appt.bookingCode} was ${nextStatus}: ${rejectionReason || 'Please select an alternate slot.'}`
            : `Your soil sample ${appt.bookingCode} is now: ${statusLabels[nextStatus] || nextStatus}.`,
        type: nextStatus.includes('report') || nextStatus === 'completed' ? 'report' : 'sample',
        relatedId: appt.bookingCode,
        isRead: false,
      });

      await updateAppointmentStatusInSupabase(
        appt.bookingCode,
        nextStatus,
        nextStatus === 'rejected' || nextStatus === 'cancelled'
          ? updated.rejectionReason || undefined
          : undefined
      );

      res.json({ appointment: updated });
    } catch (err) {
      console.error('Update appointment status failed:', err);
      res.status(500).json({ error: 'Unable to update appointment status.' });
    }
  }
);

// 6. Digital Soil Testing Reports & QR Access
app.get('/api/reports', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.authUser!;
    let rows;

    if (u.role === 'super_admin') {
      rows = await db
        .select({
          report: soilReports,
          labName: laboratories.name,
          labAddress: laboratories.address,
          labCity: laboratories.city,
          labPhone: laboratories.phone,
          labAccreditation: laboratories.accreditation,
        })
        .from(soilReports)
        .innerJoin(laboratories, eq(soilReports.labId, laboratories.id))
        .orderBy(desc(soilReports.createdAt));
    } else if (u.role === 'lab_admin') {
      const [ownedLab] = await db
        .select()
        .from(laboratories)
        .where(eq(laboratories.ownerUserId, u.id))
        .limit(1);
      if (!ownedLab) return res.json({ reports: [] });

      rows = await db
        .select({
          report: soilReports,
          labName: laboratories.name,
          labAddress: laboratories.address,
          labCity: laboratories.city,
          labPhone: laboratories.phone,
          labAccreditation: laboratories.accreditation,
        })
        .from(soilReports)
        .innerJoin(laboratories, eq(soilReports.labId, laboratories.id))
        .where(eq(soilReports.labId, ownedLab.id))
        .orderBy(desc(soilReports.createdAt));
    } else {
      rows = await db
        .select({
          report: soilReports,
          labName: laboratories.name,
          labAddress: laboratories.address,
          labCity: laboratories.city,
          labPhone: laboratories.phone,
          labAccreditation: laboratories.accreditation,
        })
        .from(soilReports)
        .innerJoin(laboratories, eq(soilReports.labId, laboratories.id))
        .where(eq(soilReports.farmerUserId, u.id))
        .orderBy(desc(soilReports.createdAt));
    }

    res.json({
      reports: rows.map((r) => ({
        ...r.report,
        labName: r.labName,
        labAddress: r.labAddress,
        labCity: r.labCity,
        labPhone: r.labPhone,
        labAccreditation: r.labAccreditation,
      })),
    });
  } catch (err) {
    console.error('Fetch reports failed:', err);
    res.status(500).json({ error: 'Unable to load soil testing reports.' });
  }
});

app.get('/api/reports/:code', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const rows = await db
      .select({
        report: soilReports,
        labName: laboratories.name,
        labAddress: laboratories.address,
        labCity: laboratories.city,
        labPhone: laboratories.phone,
        labAccreditation: laboratories.accreditation,
      })
      .from(soilReports)
      .innerJoin(laboratories, eq(soilReports.labId, laboratories.id))
      .where(eq(soilReports.reportCode, code))
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Soil report not found.' });
    }

    const row = rows[0];
    const u = req.authUser;

    // Enforce authorization for private non-demo reports
    if (!row.report.isDemo) {
      if (!u) {
        return res.status(401).json({ error: 'Sign in required to access this private soil report.' });
      }
      const isOwner = u.id === row.report.farmerUserId;
      const isSuper = u.role === 'super_admin';
      let isLabOwner = false;
      if (u.role === 'lab_admin') {
        const [ownedLab] = await db
          .select()
          .from(laboratories)
          .where(eq(laboratories.ownerUserId, u.id))
          .limit(1);
        isLabOwner = Boolean(ownedLab && ownedLab.id === row.report.labId);
      }
      if (!isOwner && !isSuper && !isLabOwner) {
        return res.status(403).json({ error: 'You do not have permission to view this soil report.' });
      }
    }

    res.json({
      report: {
        ...row.report,
        labName: row.labName,
        labAddress: row.labAddress,
        labCity: row.labCity,
        labPhone: row.labPhone,
        labAccreditation: row.labAccreditation,
      },
    });
  } catch (err) {
    console.error('Fetch report by code failed:', err);
    res.status(500).json({ error: 'Unable to load soil report.' });
  }
});

app.post(
  '/api/reports',
  requireAuth,
  requireRole('lab_admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.authUser!;
      const {
        appointmentId,
        collectionDate,
        testingDate,
        phLevel,
        ecDsM,
        nitrogenKgHa,
        phosphorusKgHa,
        potassiumKgHa,
        organicCarbonPct,
        zincPpm,
        boronPpm,
        ironPpm,
        sulphurPpm,
        observations,
        recommendations,
        recommendedCrops,
        documentName,
        documentData,
      } = req.body || {};

      const numApptId = Number(appointmentId);
      if (!Number.isInteger(numApptId) || numApptId <= 0) {
        return res.status(400).json({ error: 'Please select a valid appointment.' });
      }

      const [appt] = await db
        .select()
        .from(appointments)
        .where(eq(appointments.id, numApptId))
        .limit(1);
      if (!appt) {
        return res.status(404).json({ error: 'Appointment not found.' });
      }

      if (u.role === 'lab_admin') {
        const [ownedLab] = await db
          .select()
          .from(laboratories)
          .where(eq(laboratories.ownerUserId, u.id))
          .limit(1);
        if (!ownedLab || ownedLab.id !== appt.labId) {
          return res.status(403).json({ error: 'You can only upload reports for your own laboratory.' });
        }
      }

      const numericFields = [
        phLevel,
        ecDsM,
        nitrogenKgHa,
        phosphorusKgHa,
        potassiumKgHa,
        organicCarbonPct,
      ];
      if (numericFields.some((v) => v === undefined || v === '' || Number.isNaN(Number(v)))) {
        return res.status(400).json({
          error: 'All primary laboratory parameters (pH, EC, N, P, K, Organic Carbon) are required.',
        });
      }
      if (!observations || !recommendations) {
        return res.status(400).json({ error: 'Laboratory observations and recommendations are required.' });
      }

      // Validate PDF attachment if present
      let safeDocName = '';
      let safeDocData = '';
      if (documentData) {
        const strData = String(documentData);
        if (!strData.startsWith('data:application/pdf;base64,') && !strData.startsWith('data:image/')) {
          return res.status(400).json({ error: 'Only PDF or image report attachments are allowed.' });
        }
        if (strData.length > 4 * 1024 * 1024) {
          return res.status(400).json({ error: 'Uploaded attachment exceeds 4 MB limit.' });
        }
        safeDocName = String(documentName || 'lab-report.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
        safeDocData = strData;
      }

      const [sample] = await db
        .select()
        .from(soilSamples)
        .where(eq(soilSamples.appointmentId, appt.id))
        .limit(1);

      const reportCode = `RPT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      const [createdReport] = await db
        .insert(soilReports)
        .values({
          reportCode,
          appointmentId: appt.id,
          sampleId: sample?.id ?? null,
          labId: appt.labId,
          farmerUserId: appt.userId,
          farmerName: appt.farmerName,
          farmLocation: `${appt.farmLocation}, ${appt.villageDistrict}`,
          cropTested: `${appt.currentCrop} (Planned: ${appt.preferredCrop})`,
          collectionDate: String(collectionDate || appt.appointmentDate),
          testingDate: String(testingDate || new Date().toISOString().slice(0, 10)),
          phLevel: Number(phLevel),
          ecDsM: Number(ecDsM),
          nitrogenKgHa: Number(nitrogenKgHa),
          phosphorusKgHa: Number(phosphorusKgHa),
          potassiumKgHa: Number(potassiumKgHa),
          organicCarbonPct: Number(organicCarbonPct),
          zincPpm: zincPpm !== undefined && zincPpm !== '' ? Number(zincPpm) : 0.8,
          boronPpm: boronPpm !== undefined && boronPpm !== '' ? Number(boronPpm) : 0.6,
          ironPpm: ironPpm !== undefined && ironPpm !== '' ? Number(ironPpm) : 4.8,
          sulphurPpm: sulphurPpm !== undefined && sulphurPpm !== '' ? Number(sulphurPpm) : 12.0,
          observations: String(observations).trim(),
          recommendations: String(recommendations).trim(),
          recommendedCrops: recommendedCrops ? String(recommendedCrops).trim() : appt.preferredCrop,
          enteredByLabAdmin: u.fullName,
          verifiedByLab: true,
          documentName: safeDocName,
          documentData: safeDocData,
          isDemo: false,
        })
        .returning();

      await db
        .update(appointments)
        .set({ status: 'completed', updatedAt: new Date() })
        .where(eq(appointments.id, appt.id));

      if (sample) {
        await db
          .update(soilSamples)
          .set({
            status: 'completed',
            updatedBy: u.fullName,
            updatedAt: new Date(),
          })
          .where(eq(soilSamples.id, sample.id));
      }

      await db.insert(notifications).values({
        userId: appt.userId,
        title: `Digital Soil Report Ready (${reportCode})`,
        message: `Your laboratory report for booking ${appt.bookingCode} is published. View your Digital Soil Health Card and download PDF.`,
        type: 'report',
        relatedId: reportCode,
        isRead: false,
      });

      await updateAppointmentStatusInSupabase(appt.bookingCode, 'completed');

      res.status(201).json({ report: createdReport });
    } catch (err) {
      console.error('Upload soil report failed:', err);
      res.status(500).json({ error: 'Unable to publish soil testing report.' });
    }
  }
);

// 7. Notifications
app.get('/api/notifications', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const items = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.authUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(30);
    res.json({ notifications: items });
  } catch (err) {
    console.error('Fetch notifications failed:', err);
    res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const notifId = Number(req.params.id);
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, notifId), eq(notifications.userId, req.authUser!.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error('Mark notification read failed:', err);
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.authUser!.id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Mark all notifications read failed:', err);
    res.status(500).json({ error: 'Failed to update notifications.' });
  }
});

// 8. Laboratory Admin Dashboard & Management
app.get(
  '/api/lab-admin/dashboard',
  requireAuth,
  requireRole('lab_admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.authUser!;
      let [lab] = await db
        .select()
        .from(laboratories)
        .where(eq(laboratories.ownerUserId, u.id))
        .limit(1);

      if (!lab && u.role === 'super_admin') {
        [lab] = await db.select().from(laboratories).limit(1);
      }

      if (!lab) {
        return res.json({ laboratory: null, services: [], slots: [], appointments: [], reports: [] });
      }

      const services = await db
        .select()
        .from(labServices)
        .where(eq(labServices.labId, lab.id))
        .orderBy(labServices.id);

      const slots = await db
        .select()
        .from(appointmentSlots)
        .where(eq(appointmentSlots.labId, lab.id))
        .orderBy(appointmentSlots.slotDate, appointmentSlots.id);

      const appts = await db
        .select({
          appointment: appointments,
          sampleCode: soilSamples.sampleCode,
        })
        .from(appointments)
        .leftJoin(soilSamples, eq(appointments.id, soilSamples.appointmentId))
        .where(eq(appointments.labId, lab.id))
        .orderBy(desc(appointments.createdAt));

      const reports = await db
        .select()
        .from(soilReports)
        .where(eq(soilReports.labId, lab.id))
        .orderBy(desc(soilReports.createdAt));

      res.json({
        laboratory: lab,
        services,
        slots,
        appointments: appts.map((a) => ({ ...a.appointment, sampleCode: a.sampleCode || '' })),
        reports,
      });
    } catch (err) {
      console.error('Lab dashboard load failed:', err);
      res.status(500).json({ error: 'Unable to load laboratory dashboard.' });
    }
  }
);

app.put(
  '/api/lab-admin/profile',
  requireAuth,
  requireRole('lab_admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const u = req.authUser!;
      const [lab] = await db
        .select()
        .from(laboratories)
        .where(eq(laboratories.ownerUserId, u.id))
        .limit(1);
      if (!lab) {
        return res.status(404).json({ error: 'Laboratory profile not found for this account.' });
      }

      const {
        name,
        description,
        address,
        village,
        district,
        city,
        pinCode,
        phone,
        email,
        latitude,
        longitude,
        operatingHours,
        supportsSampleCollection,
        sampleCollectionFee,
        accreditation,
      } = req.body || {};

      const [updated] = await db
        .update(laboratories)
        .set({
          name: name ? String(name).trim() : lab.name,
          description: description ? String(description).trim() : lab.description,
          address: address ? String(address).trim() : lab.address,
          village: village !== undefined ? String(village).trim() : lab.village,
          district: district ? String(district).trim() : lab.district,
          city: city ? String(city).trim() : lab.city,
          pinCode: pinCode ? String(pinCode).trim() : lab.pinCode,
          phone: phone ? String(phone).trim() : lab.phone,
          email: email ? String(email).trim() : lab.email,
          latitude: Number.isFinite(Number(latitude)) ? Number(latitude) : lab.latitude,
          longitude: Number.isFinite(Number(longitude)) ? Number(longitude) : lab.longitude,
          operatingHours: operatingHours ? String(operatingHours).trim() : lab.operatingHours,
          supportsSampleCollection:
            typeof supportsSampleCollection === 'boolean'
              ? supportsSampleCollection
              : lab.supportsSampleCollection,
          sampleCollectionFee:
            Number.isFinite(Number(sampleCollectionFee)) && Number(sampleCollectionFee) >= 0
              ? Number(sampleCollectionFee)
              : lab.sampleCollectionFee,
          accreditation: accreditation ? String(accreditation).trim() : lab.accreditation,
        })
        .where(eq(laboratories.id, lab.id))
        .returning();

      res.json({ laboratory: updated });
    } catch (err) {
      console.error('Update lab profile failed:', err);
      res.status(500).json({ error: 'Unable to update laboratory profile.' });
    }
  }
);

app.post(
  '/api/lab-admin/services',
  requireAuth,
  requireRole('lab_admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const [lab] = await db
        .select()
        .from(laboratories)
        .where(eq(laboratories.ownerUserId, req.authUser!.id))
        .limit(1);
      if (!lab) return res.status(404).json({ error: 'Managed laboratory not found.' });

      const { serviceKey, name, description, priceInr, processingDays } = req.body || {};
      if (!name || !description || !Number.isFinite(Number(priceInr))) {
        return res.status(400).json({ error: 'Service name, description, and price are required.' });
      }

      const [created] = await db
        .insert(labServices)
        .values({
          labId: lab.id,
          serviceKey: serviceKey ? String(serviceKey).trim() : 'custom',
          name: String(name).trim(),
          description: String(description).trim(),
          priceInr: Math.max(50, Math.round(Number(priceInr))),
          processingDays: Math.max(1, Math.round(Number(processingDays) || 2)),
          isActive: true,
        })
        .returning();

      res.status(201).json({ service: created });
    } catch (err) {
      console.error('Add lab service failed:', err);
      res.status(500).json({ error: 'Unable to add testing service.' });
    }
  }
);

app.put(
  '/api/lab-admin/services/:id',
  requireAuth,
  requireRole('lab_admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const serviceId = Number(req.params.id);
      const [lab] = await db
        .select()
        .from(laboratories)
        .where(eq(laboratories.ownerUserId, req.authUser!.id))
        .limit(1);
      if (!lab) return res.status(404).json({ error: 'Managed laboratory not found.' });

      const { name, description, priceInr, processingDays, isActive } = req.body || {};
      const [updated] = await db
        .update(labServices)
        .set({
          ...(name ? { name: String(name).trim() } : {}),
          ...(description ? { description: String(description).trim() } : {}),
          ...(Number.isFinite(Number(priceInr)) ? { priceInr: Math.max(50, Math.round(Number(priceInr))) } : {}),
          ...(Number.isFinite(Number(processingDays))
            ? { processingDays: Math.max(1, Math.round(Number(processingDays))) }
            : {}),
          ...(typeof isActive === 'boolean' ? { isActive } : {}),
        })
        .where(and(eq(labServices.id, serviceId), eq(labServices.labId, lab.id)))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Service not found for your laboratory.' });
      res.json({ service: updated });
    } catch (err) {
      console.error('Update lab service failed:', err);
      res.status(500).json({ error: 'Unable to update testing service.' });
    }
  }
);

app.delete(
  '/api/lab-admin/services/:id',
  requireAuth,
  requireRole('lab_admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const serviceId = Number(req.params.id);
      const [lab] = await db
        .select()
        .from(laboratories)
        .where(eq(laboratories.ownerUserId, req.authUser!.id))
        .limit(1);
      if (!lab) return res.status(404).json({ error: 'Managed laboratory not found.' });

      await db
        .delete(labServices)
        .where(and(eq(labServices.id, serviceId), eq(labServices.labId, lab.id)));
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete lab service failed:', err);
      res.status(500).json({ error: 'Unable to delete service.' });
    }
  }
);

app.post(
  '/api/lab-admin/slots',
  requireAuth,
  requireRole('lab_admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const [lab] = await db
        .select()
        .from(laboratories)
        .where(eq(laboratories.ownerUserId, req.authUser!.id))
        .limit(1);
      if (!lab) return res.status(404).json({ error: 'Managed laboratory not found.' });

      const { slotDate, timeSlot, maxCapacity } = req.body || {};
      if (!slotDate || !timeSlot) {
        return res.status(400).json({ error: 'Date and time window are required.' });
      }

      const [created] = await db
        .insert(appointmentSlots)
        .values({
          labId: lab.id,
          slotDate: String(slotDate).trim(),
          timeSlot: String(timeSlot).trim(),
          maxCapacity: Math.max(1, Math.min(20, Number(maxCapacity) || 3)),
          bookedCount: 0,
          isBlocked: false,
        })
        .returning();

      res.status(201).json({ slot: created });
    } catch (err) {
      console.error('Add slot failed:', err);
      res.status(500).json({ error: 'Unable to add appointment slot.' });
    }
  }
);

app.patch(
  '/api/lab-admin/slots/:id',
  requireAuth,
  requireRole('lab_admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const slotId = Number(req.params.id);
      const [lab] = await db
        .select()
        .from(laboratories)
        .where(eq(laboratories.ownerUserId, req.authUser!.id))
        .limit(1);
      if (!lab) return res.status(404).json({ error: 'Managed laboratory not found.' });

      const { isBlocked, maxCapacity } = req.body || {};
      const [updated] = await db
        .update(appointmentSlots)
        .set({
          ...(typeof isBlocked === 'boolean' ? { isBlocked } : {}),
          ...(Number.isFinite(Number(maxCapacity))
            ? { maxCapacity: Math.max(1, Math.round(Number(maxCapacity))) }
            : {}),
        })
        .where(and(eq(appointmentSlots.id, slotId), eq(appointmentSlots.labId, lab.id)))
        .returning();

      res.json({ slot: updated });
    } catch (err) {
      console.error('Update slot failed:', err);
      res.status(500).json({ error: 'Unable to update slot.' });
    }
  }
);

// 9. Super Admin Platform Overview & Governance
async function getMergedAdminBookings() {
  const [cloudRows, sbRes] = await Promise.all([
    db
      .select({
        appointment: appointments,
        labName: laboratories.name,
        labCity: laboratories.city,
        labPhone: laboratories.phone,
        sampleCode: soilSamples.sampleCode,
      })
      .from(appointments)
      .innerJoin(laboratories, eq(appointments.labId, laboratories.id))
      .leftJoin(soilSamples, eq(appointments.id, soilSamples.appointmentId))
      .orderBy(desc(appointments.createdAt)),
    fetchSupabaseAppointments(),
  ]);

  const byCode = new Map<string, Record<string, unknown>>();

  for (const r of cloudRows) {
    byCode.set(r.appointment.bookingCode, {
      ...r.appointment,
      labName: r.labName,
      labCity: r.labCity,
      labPhone: r.labPhone,
      sampleCode: r.sampleCode || '',
      source: 'cloudsql',
    });
  }

  for (const sbRow of sbRes.appointments) {
    const existing = byCode.get(sbRow.booking_code);
    byCode.set(sbRow.booking_code, {
      id: (existing?.id as number) || sbRow.id,
      bookingCode: sbRow.booking_code,
      userId: (existing?.userId as number) || 0,
      labId: sbRow.lab_id,
      serviceId: sbRow.service_id,
      farmerName: sbRow.farmer_name,
      mobileNumber: sbRow.mobile_number,
      villageDistrict: sbRow.village_district,
      farmLocation: sbRow.farm_location,
      landArea: sbRow.land_area,
      currentCrop: sbRow.current_crop,
      preferredCrop: sbRow.preferred_crop,
      serviceName: sbRow.service_name,
      priceInr: sbRow.price_inr,
      appointmentDate: sbRow.appointment_date,
      timeSlot: sbRow.time_slot,
      sampleCount: sbRow.sample_count,
      collectionType: sbRow.collection_type === 'home_collection' ? 'home_collection' : 'lab_visit',
      instructions: sbRow.instructions || '',
      status: sbRow.status,
      rejectionReason: sbRow.rejection_reason || '',
      labName: sbRow.lab_name || (existing?.labName as string) || `Lab #${sbRow.lab_id}`,
      labCity: (existing?.labCity as string) || '',
      labPhone: (existing?.labPhone as string) || '',
      sampleCode: sbRow.sample_code || (existing?.sampleCode as string) || '',
      source: existing ? 'both' : 'supabase',
      createdAt: sbRow.created_at,
      updatedAt: sbRow.updated_at,
    });
  }

  const merged = Array.from(byCode.values()).sort(
    (a, b) => new Date(String(b.createdAt)).getTime() - new Date(String(a.createdAt)).getTime()
  );

  return {
    bookings: merged,
    supabaseCount: sbRes.appointments.length,
    supabaseError: sbRes.error || null,
  };
}

app.get(
  '/api/super-admin/overview',
  requireAuth,
  requireRole('super_admin'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const allFarmers = await db
        .select({
          userId: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          isDemo: users.isDemo,
          createdAt: users.createdAt,
          village: farmers.village,
          district: farmers.district,
          landAreaAcres: farmers.landAreaAcres,
          primaryCrops: farmers.primaryCrops,
        })
        .from(users)
        .leftJoin(farmers, eq(users.id, farmers.userId))
        .where(eq(users.role, 'farmer'))
        .orderBy(desc(users.createdAt));

      const allLabs = await db
        .select()
        .from(laboratories)
        .orderBy(desc(laboratories.createdAt));

      const { bookings, supabaseCount, supabaseError } = await getMergedAdminBookings();

      const allReports = await db.select({ id: soilReports.id }).from(soilReports);

      const allTickets = await db
        .select()
        .from(supportTickets)
        .orderBy(desc(supportTickets.createdAt));

      res.json({
        stats: {
          totalFarmers: allFarmers.length,
          totalLabs: allLabs.length,
          verifiedLabs: allLabs.filter((l) => l.verified).length,
          totalAppointments: bookings.length,
          completedReports: allReports.length,
          openTickets: allTickets.filter((t) => t.status !== 'resolved').length,
        },
        farmers: allFarmers,
        laboratories: allLabs,
        appointments: bookings,
        tickets: allTickets,
        supabaseMeta: {
          count: supabaseCount,
          error: supabaseError,
        },
      });
    } catch (err) {
      console.error('Super admin overview failed:', err);
      res.status(500).json({ error: 'Unable to load platform overview.' });
    }
  }
);

app.get(
  '/api/super-admin/bookings',
  requireAuth,
  requireRole('super_admin'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const result = await getMergedAdminBookings();
      res.json(result);
    } catch (err) {
      console.error('Fetch admin bookings failed:', err);
      res.status(500).json({ error: 'Unable to load bookings.' });
    }
  }
);

app.put(
  '/api/super-admin/bookings/:bookingCode',
  requireAuth,
  requireRole('super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const bookingCode = String(req.params.bookingCode || '').trim().toUpperCase();
      if (!bookingCode) {
        return res.status(400).json({ error: 'Booking code is required.' });
      }

      const {
        farmerName,
        mobileNumber,
        villageDistrict,
        farmLocation,
        landArea,
        currentCrop,
        preferredCrop,
        appointmentDate,
        timeSlot,
        sampleCount,
        collectionType,
        priceInr,
        instructions,
        status,
        rejectionReason,
      } = req.body || {};

      if (status !== undefined && !VALID_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Invalid appointment status.' });
      }

      const cleanSampleCount =
        sampleCount !== undefined ? Math.max(1, Math.min(20, Number(sampleCount) || 1)) : undefined;
      const cleanPriceInr =
        priceInr !== undefined && Number.isFinite(Number(priceInr))
          ? Math.max(0, Math.round(Number(priceInr)))
          : undefined;
      const cleanCollection =
        collectionType === 'home_collection' || collectionType === 'lab_visit'
          ? collectionType
          : undefined;

      const [existingLocal] = await db
        .select()
        .from(appointments)
        .where(eq(appointments.bookingCode, bookingCode))
        .limit(1);

      if (existingLocal) {
        await db
          .update(appointments)
          .set({
            ...(farmerName !== undefined ? { farmerName: String(farmerName).trim() } : {}),
            ...(mobileNumber !== undefined ? { mobileNumber: String(mobileNumber).trim() } : {}),
            ...(villageDistrict !== undefined
              ? { villageDistrict: String(villageDistrict).trim() }
              : {}),
            ...(farmLocation !== undefined ? { farmLocation: String(farmLocation).trim() } : {}),
            ...(landArea !== undefined ? { landArea: String(landArea).trim() } : {}),
            ...(currentCrop !== undefined ? { currentCrop: String(currentCrop).trim() } : {}),
            ...(preferredCrop !== undefined ? { preferredCrop: String(preferredCrop).trim() } : {}),
            ...(appointmentDate !== undefined
              ? { appointmentDate: String(appointmentDate).trim() }
              : {}),
            ...(timeSlot !== undefined ? { timeSlot: String(timeSlot).trim() } : {}),
            ...(cleanSampleCount !== undefined ? { sampleCount: cleanSampleCount } : {}),
            ...(cleanCollection !== undefined ? { collectionType: cleanCollection } : {}),
            ...(cleanPriceInr !== undefined ? { priceInr: cleanPriceInr } : {}),
            ...(instructions !== undefined ? { instructions: String(instructions).trim() } : {}),
            ...(status !== undefined ? { status: String(status) } : {}),
            ...(rejectionReason !== undefined
              ? { rejectionReason: String(rejectionReason).trim() }
              : {}),
            updatedAt: new Date(),
          })
          .where(eq(appointments.id, existingLocal.id));

        if (status !== undefined) {
          await db
            .update(soilSamples)
            .set({
              status: String(status),
              updatedBy: req.authUser!.fullName,
              updatedAt: new Date(),
            })
            .where(eq(soilSamples.appointmentId, existingLocal.id));
        }

        await db.insert(notifications).values({
          userId: existingLocal.userId,
          title: `Booking Updated (${bookingCode})`,
          message: `Administrator updated appointment ${bookingCode}${
            status ? ` (Status: ${String(status).replace(/_/g, ' ')})` : ''
          }.`,
          type: 'appointment',
          relatedId: bookingCode,
          isRead: false,
        });
      }

      const sbRes = await updateSupabaseAppointment(bookingCode, {
        ...(farmerName !== undefined ? { farmerName: String(farmerName).trim() } : {}),
        ...(mobileNumber !== undefined ? { mobileNumber: String(mobileNumber).trim() } : {}),
        ...(villageDistrict !== undefined
          ? { villageDistrict: String(villageDistrict).trim() }
          : {}),
        ...(farmLocation !== undefined ? { farmLocation: String(farmLocation).trim() } : {}),
        ...(landArea !== undefined ? { landArea: String(landArea).trim() } : {}),
        ...(currentCrop !== undefined ? { currentCrop: String(currentCrop).trim() } : {}),
        ...(preferredCrop !== undefined ? { preferredCrop: String(preferredCrop).trim() } : {}),
        ...(appointmentDate !== undefined
          ? { appointmentDate: String(appointmentDate).trim() }
          : {}),
        ...(timeSlot !== undefined ? { timeSlot: String(timeSlot).trim() } : {}),
        ...(cleanSampleCount !== undefined ? { sampleCount: cleanSampleCount } : {}),
        ...(cleanCollection !== undefined ? { collectionType: cleanCollection } : {}),
        ...(cleanPriceInr !== undefined ? { priceInr: cleanPriceInr } : {}),
        ...(instructions !== undefined ? { instructions: String(instructions).trim() } : {}),
        ...(status !== undefined ? { status: String(status) } : {}),
        ...(rejectionReason !== undefined
          ? { rejectionReason: String(rejectionReason).trim() }
          : {}),
      });

      res.json({
        ok: true,
        bookingCode,
        supabaseUpdated: sbRes.ok,
        supabaseError: sbRes.error || null,
      });
    } catch (err) {
      console.error('Update admin booking failed:', err);
      res.status(500).json({ error: 'Unable to update booking.' });
    }
  }
);

app.post(
  '/api/super-admin/bookings/:bookingCode/cancel',
  requireAuth,
  requireRole('super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const bookingCode = String(req.params.bookingCode || '').trim().toUpperCase();
      const reason = String(req.body?.reason || 'Cancelled by administrator').trim();

      if (!bookingCode) {
        return res.status(400).json({ error: 'Booking code is required.' });
      }

      const [existingLocal] = await db
        .select()
        .from(appointments)
        .where(eq(appointments.bookingCode, bookingCode))
        .limit(1);

      if (existingLocal) {
        const wasActive =
          existingLocal.status !== 'cancelled' && existingLocal.status !== 'rejected';

        await db
          .update(appointments)
          .set({
            status: 'cancelled',
            rejectionReason: reason,
            updatedAt: new Date(),
          })
          .where(eq(appointments.id, existingLocal.id));

        await db
          .update(soilSamples)
          .set({
            status: 'cancelled',
            updatedBy: req.authUser!.fullName,
            updatedAt: new Date(),
          })
          .where(eq(soilSamples.appointmentId, existingLocal.id));

        if (wasActive) {
          const [slot] = await db
            .select()
            .from(appointmentSlots)
            .where(
              and(
                eq(appointmentSlots.labId, existingLocal.labId),
                eq(appointmentSlots.slotDate, existingLocal.appointmentDate),
                eq(appointmentSlots.timeSlot, existingLocal.timeSlot)
              )
            )
            .limit(1);
          if (slot && slot.bookedCount > 0) {
            await db
              .update(appointmentSlots)
              .set({ bookedCount: slot.bookedCount - 1 })
              .where(eq(appointmentSlots.id, slot.id));
          }
        }

        await db.insert(notifications).values({
          userId: existingLocal.userId,
          title: `Appointment Cancelled (${bookingCode})`,
          message: `Appointment ${bookingCode} was cancelled: ${reason}`,
          type: 'appointment',
          relatedId: bookingCode,
          isRead: false,
        });
      }

      const sbRes = await updateSupabaseAppointment(bookingCode, {
        status: 'cancelled',
        rejectionReason: reason,
      });

      res.json({
        ok: true,
        bookingCode,
        supabaseUpdated: sbRes.ok,
        supabaseError: sbRes.error || null,
      });
    } catch (err) {
      console.error('Cancel admin booking failed:', err);
      res.status(500).json({ error: 'Unable to cancel booking.' });
    }
  }
);

app.patch(
  '/api/super-admin/labs/:id/verify',
  requireAuth,
  requireRole('super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const labId = Number(req.params.id);
      const verified = Boolean(req.body?.verified);
      const [updated] = await db
        .update(laboratories)
        .set({ verified })
        .where(eq(laboratories.id, labId))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Laboratory not found.' });

      if (updated.ownerUserId) {
        await db.insert(notifications).values({
          userId: updated.ownerUserId,
          title: verified ? 'Laboratory Verified' : 'Laboratory Verification Updated',
          message: verified
            ? `${updated.name} is now verified and highlighted to farmers.`
            : `Verification status for ${updated.name} was updated by platform administration.`,
          type: 'system',
          relatedId: String(updated.id),
          isRead: false,
        });
      }

      res.json({ laboratory: updated });
    } catch (err) {
      console.error('Verify lab failed:', err);
      res.status(500).json({ error: 'Unable to update laboratory verification.' });
    }
  }
);

app.delete(
  '/api/super-admin/labs/:id',
  requireAuth,
  requireRole('super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const labId = Number(req.params.id);
      await db.delete(laboratories).where(eq(laboratories.id, labId));
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete lab failed:', err);
      res.status(500).json({ error: 'Unable to remove laboratory listing.' });
    }
  }
);

// 10. Support, Contact & Feedback
app.post('/api/support', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { labId, senderName, senderPhone, senderEmail, subject, message, category } = req.body || {};
    if (!senderName || !subject || !message) {
      return res.status(400).json({ error: 'Name, subject, and message are required.' });
    }

    const [created] = await db
      .insert(supportTickets)
      .values({
        userId: req.authUser?.id ?? null,
        labId: labId ? Number(labId) : null,
        senderName: String(senderName).trim(),
        senderPhone: senderPhone ? String(senderPhone).trim() : '',
        senderEmail: senderEmail ? String(senderEmail).trim() : '',
        subject: String(subject).trim(),
        message: String(message).trim(),
        category: ['support', 'complaint', 'feedback'].includes(category) ? category : 'support',
        status: 'open',
      })
      .returning();

    res.status(201).json({ ticket: created });
  } catch (err) {
    console.error('Create support ticket failed:', err);
    res.status(500).json({ error: 'Unable to submit message.' });
  }
});

app.get('/api/support/mine', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const tickets = await db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, req.authUser!.id))
      .orderBy(desc(supportTickets.createdAt));
    res.json({ tickets });
  } catch (err) {
    console.error('Fetch support tickets failed:', err);
    res.status(500).json({ error: 'Unable to load support requests.' });
  }
});

app.patch(
  '/api/super-admin/tickets/:id',
  requireAuth,
  requireRole('super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const ticketId = Number(req.params.id);
      const { status, adminReply } = req.body || {};
      const [updated] = await db
        .update(supportTickets)
        .set({
          status: ['open', 'in_review', 'resolved'].includes(status) ? status : 'resolved',
          adminReply: adminReply !== undefined ? String(adminReply).trim() : '',
        })
        .where(eq(supportTickets.id, ticketId))
        .returning();

      res.json({ ticket: updated });
    } catch (err) {
      console.error('Resolve ticket failed:', err);
      res.status(500).json({ error: 'Unable to update ticket.' });
    }
  }
);

// 11. AI Soil Assistant (Gemini 4 Hydrogen, grounded in farmer's verified report)
app.post('/api/ai-assistant', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { question, language, reportCode, history } = req.body || {};
    if (!question || String(question).trim().length < 2) {
      return res.status(400).json({ error: 'Please enter a question for the AI Soil Assistant.' });
    }

    let reportContext: SoilReportContext | null = null;
    if (reportCode) {
      const cleanCode = String(reportCode).trim().toUpperCase();
      const rows = await db
        .select({
          report: soilReports,
          labName: laboratories.name,
        })
        .from(soilReports)
        .innerJoin(laboratories, eq(soilReports.labId, laboratories.id))
        .where(eq(soilReports.reportCode, cleanCode))
        .limit(1);

      if (rows.length > 0) {
        const r = rows[0].report;
        const canAccess =
          r.isDemo ||
          (req.authUser &&
            (req.authUser.id === r.farmerUserId || req.authUser.role === 'super_admin'));
        if (canAccess) {
          reportContext = {
            reportCode: r.reportCode,
            labName: rows[0].labName,
            testingDate: r.testingDate,
            cropTested: r.cropTested,
            farmLocation: r.farmLocation,
            phLevel: r.phLevel,
            ecDsM: r.ecDsM,
            nitrogenKgHa: r.nitrogenKgHa,
            phosphorusKgHa: r.phosphorusKgHa,
            potassiumKgHa: r.potassiumKgHa,
            organicCarbonPct: r.organicCarbonPct,
            zincPpm: r.zincPpm,
            boronPpm: r.boronPpm,
            ironPpm: r.ironPpm,
            sulphurPpm: r.sulphurPpm,
            observations: r.observations,
            recommendations: r.recommendations,
            recommendedCrops: r.recommendedCrops,
          };
        }
      }
    }

    const answer = await askSoilAssistant({
      question: String(question).trim(),
      language: language === 'kn' ? 'kn' : 'en',
      report: reportContext,
      history: Array.isArray(history) ? history : [],
    });

    res.json({
      answer,
      groundedReportCode: reportContext?.reportCode || null,
    });
  } catch (err: unknown) {
    console.error('AI Soil Assistant error:', err);
    const message =
      err instanceof Error ? err.message : 'Unable to reach AI Soil Assistant right now.';
    res.status(500).json({ error: message });
  }
});

// Vite Dev Middleware or Static Production Build
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: '0.0.0.0',
        allowedHosts: true,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API route not found.' });
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`SoilCare server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SoilCare server:', err);
  process.exit(1);
});
