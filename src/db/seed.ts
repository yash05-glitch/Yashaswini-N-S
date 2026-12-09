import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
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
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

function getUpcomingDate(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export async function ensureDemoDataSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const [{ total: existingLabs }] = await db.select({ total: count() }).from(laboratories);
  if (Number(existingLabs) > 0) {
    return;
  }

  // 1. Demo Presentation Accounts (isDemo: true, no hardcoded passwords)
  const [demoFarmer] = await db
    .insert(users)
    .values({
      uid: 'demo-farmer-001',
      email: 'ramesh.farmer@demo.soilcare.in',
      fullName: 'Ramesh Gowda (Demo Farmer)',
      phone: '+91 98450 11223',
      role: 'farmer',
      language: 'en',
      isDemo: true,
    })
    .onConflictDoNothing()
    .returning();

  const [demoLabAdmin] = await db
    .insert(users)
    .values({
      uid: 'demo-lab-admin-001',
      email: 'dr.ananya.lab@demo.soilcare.in',
      fullName: 'Dr. Ananya Kulkarni (Demo Lab Admin)',
      phone: '+91 98801 44556',
      role: 'lab_admin',
      language: 'en',
      isDemo: true,
    })
    .onConflictDoNothing()
    .returning();

  await db
    .insert(users)
    .values({
      uid: 'demo-super-admin-001',
      email: 'portal.admin@demo.soilcare.in',
      fullName: 'Kavitha Rao (Demo Super Admin)',
      phone: '+91 99000 77889',
      role: 'super_admin',
      language: 'en',
      isDemo: true,
    })
    .onConflictDoNothing();

  const farmerUser =
    demoFarmer ||
    (await db.select().from(users).where(eq(users.uid, 'demo-farmer-001')).limit(1))[0];
  const labAdminUser =
    demoLabAdmin ||
    (await db.select().from(users).where(eq(users.uid, 'demo-lab-admin-001')).limit(1))[0];

  if (farmerUser) {
    await db
      .insert(farmers)
      .values({
        userId: farmerUser.id,
        fullName: 'Ramesh Gowda',
        phone: '+91 98450 11223',
        village: 'Kanakapura Hobli',
        district: 'Ramanagara',
        state: 'Karnataka',
        pinCode: '562117',
        farmLocation: 'Survey No. 48/2, Doddalahalli Road, Kanakapura',
        landAreaAcres: 4.5,
        primaryCrops: 'Paddy, Ragi, Mulberry, Tomato',
      })
      .onConflictDoNothing();
  }

  // 2. Demo Laboratories across Karnataka (clearly marked isDemo: true)
  const demoLabsData = [
    {
      ownerUserId: labAdminUser ? labAdminUser.id : null,
      name: 'KrishiVeda Soil & Water Diagnostics (Demo Lab)',
      code: 'LAB-BLR-01',
      description:
        'Demo listing: NABL-calibrated agricultural laboratory equipped with digital flame photometers, atomic absorption spectrophotometers, and precision pH/EC probes serving Bengaluru Rural and Ramanagara farmers.',
      address: 'Plot 14, Agri Tech Park, GKVK Post, Yelahanka',
      village: 'Yelahanka',
      district: 'Bengaluru Urban',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560065',
      phone: '+91 80 2363 4410',
      email: 'info@krishivedalab.demo.in',
      latitude: 13.0801,
      longitude: 77.5792,
      operatingHours: 'Mon–Sat: 8:30 AM – 6:00 PM',
      supportsSampleCollection: true,
      sampleCollectionFee: 150,
      verified: true,
      isDemo: true,
      ratingAvg: 4.8,
      reviewCount: 2,
      imageUrl: '/src/assets/images/lab_soil_testing_1796658451362.jpg',
      accreditation: 'NABL ISO/IEC 17025 (Demo)',
    },
    {
      ownerUserId: null,
      name: 'Cauvery Basin Agri Soil Lab (Demo Lab)',
      code: 'LAB-MYS-02',
      description:
        'Demo listing: Specialized paddy, sugarcane, and orchard soil testing center offering rapid macro- and micronutrient profiling and crop-wise fertilizer calibration.',
      address: 'No. 28, Hunsur Main Road, Hinkal',
      village: 'Hinkal',
      district: 'Mysuru',
      city: 'Mysuru',
      state: 'Karnataka',
      pinCode: '570017',
      phone: '+91 821 241 8820',
      email: 'support@cauveryagrilab.demo.in',
      latitude: 12.3118,
      longitude: 76.6122,
      operatingHours: 'Mon–Sat: 9:00 AM – 5:30 PM',
      supportsSampleCollection: true,
      sampleCollectionFee: 120,
      verified: true,
      isDemo: true,
      ratingAvg: 4.7,
      reviewCount: 1,
      imageUrl: '/src/assets/images/lab_agronomist_team_1796658451765.jpg',
      accreditation: 'Karnataka Agri Dept. Empanelled (Demo)',
    },
    {
      ownerUserId: null,
      name: 'Mandya GreenEarth Soil Clinic (Demo Lab)',
      code: 'LAB-MND-03',
      description:
        'Demo listing: Farmer-cooperative soil clinic focused on sugarcane, ragi, and coconut soil salinity management with fast 48-hour digital reports.',
      address: 'MC Road, Near APMC Market Yard',
      village: 'Mandya Rural',
      district: 'Mandya',
      city: 'Mandya',
      state: 'Karnataka',
      pinCode: '571401',
      phone: '+91 8232 224 910',
      email: 'clinic@mandyaearth.demo.in',
      latitude: 12.5218,
      longitude: 76.8951,
      operatingHours: 'Mon–Fri: 9:00 AM – 5:00 PM · Sat: 9:00 AM – 1:30 PM',
      supportsSampleCollection: false,
      sampleCollectionFee: 0,
      verified: true,
      isDemo: true,
      ratingAvg: 4.6,
      reviewCount: 1,
      imageUrl: '/src/assets/images/farmer_soil_collection_1796658451858.jpg',
      accreditation: 'ICAR Soil Health Partner (Demo)',
    },
    {
      ownerUserId: null,
      name: 'Malnad & Dharwad Agro Analytical Center (Demo Lab)',
      code: 'LAB-DWD-04',
      description:
        'Demo listing: Black cotton soil and horticulture analytical center supporting cotton, chilli, pulse, and plantation crops across North Karnataka.',
      address: 'PB Road, Opposite Krishi Bhavan, Sattur',
      village: 'Sattur',
      district: 'Dharwad',
      city: 'Hubballi-Dharwad',
      state: 'Karnataka',
      pinCode: '580009',
      phone: '+91 836 246 7711',
      email: 'labs@malnadagro.demo.in',
      latitude: 15.4055,
      longitude: 75.0439,
      operatingHours: 'Mon–Sat: 9:00 AM – 6:00 PM',
      supportsSampleCollection: true,
      sampleCollectionFee: 180,
      verified: false,
      isDemo: true,
      ratingAvg: 4.5,
      reviewCount: 1,
      imageUrl: '/src/assets/images/healthy_crops_harvest_1796658453926.jpg',
      accreditation: 'Pending Verification (Demo)',
    },
  ];

  const insertedLabs = await db.insert(laboratories).values(demoLabsData).returning();

  // 3. Configurable Soil Testing Services per Lab
  const serviceCatalog = [
    {
      serviceKey: 'ph',
      name: 'Soil pH Testing',
      description: 'Measures soil acidity or alkalinity (1:2.5 soil-water suspension) to evaluate nutrient availability.',
      basePrice: 120,
      days: 1,
    },
    {
      serviceKey: 'ec',
      name: 'Electrical Conductivity (EC)',
      description: 'Assesses total soluble salts and salinity risk affecting seed germination and root uptake.',
      basePrice: 140,
      days: 1,
    },
    {
      serviceKey: 'nitrogen',
      name: 'Nitrogen (N) Testing',
      description: 'Alkaline permanganate estimation of available Nitrogen for vegetative growth planning.',
      basePrice: 180,
      days: 2,
    },
    {
      serviceKey: 'phosphorus',
      name: 'Phosphorus (P) Testing',
      description: 'Olsen / Bray extraction method measuring plant-available Phosphorus for root and flower vigor.',
      basePrice: 180,
      days: 2,
    },
    {
      serviceKey: 'potassium',
      name: 'Potassium (K) Testing',
      description: 'Neutral ammonium acetate flame-photometer analysis for crop drought and disease resilience.',
      basePrice: 180,
      days: 2,
    },
    {
      serviceKey: 'organic_carbon',
      name: 'Organic Carbon Testing',
      description: 'Walkley-Black wet oxidation test indicating soil humus, moisture retention, and microbial health.',
      basePrice: 160,
      days: 2,
    },
    {
      serviceKey: 'micronutrients',
      name: 'Micronutrient Testing (Zn, B, Fe, S)',
      description: 'DTPA & spectrophotometric analysis for Zinc, Boron, Iron, and Sulphur deficiencies.',
      basePrice: 420,
      days: 3,
    },
    {
      serviceKey: 'complete_health',
      name: 'Complete Soil Health Testing (12 Parameters)',
      description: 'Comprehensive package: pH, EC, Organic Carbon, N, P, K, plus Zn, B, Fe, S and crop advisory.',
      basePrice: 650,
      days: 3,
    },
  ];

  const allServices: Array<typeof labServices.$inferSelect> = [];
  for (let i = 0; i < insertedLabs.length; i++) {
    const lab = insertedLabs[i];
    const priceMultiplier = i === 0 ? 1 : i === 1 ? 0.9 : i === 2 ? 0.85 : 1.05;
    const rows = serviceCatalog.map((svc) => ({
      labId: lab.id,
      serviceKey: svc.serviceKey,
      name: svc.name,
      description: svc.description,
      priceInr: Math.round((svc.basePrice * priceMultiplier) / 10) * 10,
      processingDays: svc.days + (i === 3 ? 1 : 0),
      isActive: true,
    }));
    const createdServices = await db.insert(labServices).values(rows).returning();
    allServices.push(...createdServices);
  }

  // 4. Appointment Slots for next 7 days for every lab
  const timeWindows = [
    '09:00 AM - 10:00 AM',
    '10:30 AM - 11:30 AM',
    '12:00 PM - 01:00 PM',
    '02:30 PM - 03:30 PM',
    '04:00 PM - 05:00 PM',
  ];

  const slotRows: Array<typeof appointmentSlots.$inferInsert> = [];
  for (const lab of insertedLabs) {
    for (let day = 0; day < 7; day++) {
      const slotDate = getUpcomingDate(day);
      for (const window of timeWindows) {
        slotRows.push({
          labId: lab.id,
          slotDate,
          timeSlot: window,
          maxCapacity: 3,
          bookedCount: day === 0 && window === '09:00 AM - 10:00 AM' ? 1 : 0,
          isBlocked: false,
        });
      }
    }
  }
  await db.insert(appointmentSlots).values(slotRows);

  // 5. Demo Reviews
  await db.insert(reviews).values([
    {
      labId: insertedLabs[0].id,
      userId: farmerUser?.id ?? null,
      authorName: 'Ramesh Gowda (Demo)',
      rating: 5,
      comment: 'Demo review: Clear digital report delivered in 3 days with Kannada recommendations for paddy.',
      isDemo: true,
    },
    {
      labId: insertedLabs[0].id,
      userId: null,
      authorName: 'Shankarappa M. (Demo)',
      rating: 5,
      comment: 'Demo review: Field sample pickup was punctual and helped us fix Zinc deficiency before sowing.',
      isDemo: true,
    },
    {
      labId: insertedLabs[1].id,
      userId: null,
      authorName: 'Lakshmi Devi (Demo)',
      rating: 5,
      comment: 'Demo review: Accurate EC and pH testing for our sugarcane plot near Hinkal.',
      isDemo: true,
    },
  ]);

  // 6. Demo Appointments, Soil Samples, and Verified Demo Report for Presentation
  if (farmerUser) {
    const lab1 = insertedLabs[0];
    const lab2 = insertedLabs[1];
    const lab1CompleteSvc = allServices.find(
      (s) => s.labId === lab1.id && s.serviceKey === 'complete_health'
    );
    const lab1PhSvc = allServices.find(
      (s) => s.labId === lab1.id && s.serviceKey === 'ph'
    );
    const lab2MicroSvc = allServices.find(
      (s) => s.labId === lab2.id && s.serviceKey === 'micronutrients'
    );

    const [apptCompleted] = await db
      .insert(appointments)
      .values({
        bookingCode: 'SC-2026-1041',
        userId: farmerUser.id,
        labId: lab1.id,
        serviceId: lab1CompleteSvc?.id ?? null,
        farmerName: 'Ramesh Gowda',
        mobileNumber: '+91 98450 11223',
        villageDistrict: 'Kanakapura, Ramanagara',
        farmLocation: 'Survey No. 48/2, Doddalahalli Road',
        landArea: '4.5 Acres',
        currentCrop: 'Paddy',
        preferredCrop: 'Ragi & Maize',
        serviceName: lab1CompleteSvc?.name || 'Complete Soil Health Testing (12 Parameters)',
        priceInr: lab1CompleteSvc?.priceInr || 650,
        appointmentDate: getUpcomingDate(-6),
        timeSlot: '09:00 AM - 10:00 AM',
        sampleCount: 2,
        collectionType: 'home_collection',
        instructions: 'Demo booking: North and South paddy plot composite sample.',
        status: 'completed',
      })
      .returning();

    const [sampleCompleted] = await db
      .insert(soilSamples)
      .values({
        sampleCode: 'SMP-2026-4091',
        appointmentId: apptCompleted.id,
        labId: lab1.id,
        status: 'completed',
        sampleDepthCm: '0-15 cm',
        collectionMethod: 'Composite V-cut',
        notes: 'Demo sample: Moisture air-dried, sieved through 2mm mesh.',
        updatedBy: 'Dr. Ananya Kulkarni',
      })
      .returning();

    await db.insert(soilReports).values({
      reportCode: 'RPT-2026-8801',
      appointmentId: apptCompleted.id,
      sampleId: sampleCompleted.id,
      labId: lab1.id,
      farmerUserId: farmerUser.id,
      farmerName: 'Ramesh Gowda',
      farmLocation: 'Survey No. 48/2, Kanakapura, Ramanagara',
      cropTested: 'Paddy (Preparing for Ragi & Maize)',
      collectionDate: getUpcomingDate(-6),
      testingDate: getUpcomingDate(-3),
      phLevel: 6.4,
      ecDsM: 0.42,
      nitrogenKgHa: 215,
      phosphorusKgHa: 24.5,
      potassiumKgHa: 192,
      organicCarbonPct: 0.58,
      zincPpm: 0.52,
      boronPpm: 0.68,
      ironPpm: 5.1,
      sulphurPpm: 14.2,
      observations:
        'Demo laboratory result: Soil reaction is slightly acidic to neutral (ideal pH 6.4). Salinity is safely low. Nitrogen and Zinc are mildly below optimal threshold; Phosphorus and Potassium are in the medium-adequate band.',
      recommendations:
        'Apply 4 tonnes/acre well-decomposed FYM or compost 15 days before sowing. Supplement basal Nitrogen split and Zinc Sulphate (10 kg/acre) only after confirming field moisture with local agronomist.',
      recommendedCrops: 'Ragi, Maize, Red Gram, Groundnut',
      enteredByLabAdmin: 'Dr. Ananya Kulkarni (Demo Lab)',
      verifiedByLab: true,
      isDemo: true,
    });

    const [apptInProgress] = await db
      .insert(appointments)
      .values({
        bookingCode: 'SC-2026-1042',
        userId: farmerUser.id,
        labId: lab2.id,
        serviceId: lab2MicroSvc?.id ?? null,
        farmerName: 'Ramesh Gowda',
        mobileNumber: '+91 98450 11223',
        villageDistrict: 'Kanakapura, Ramanagara',
        farmLocation: 'East Orchard Block, Doddalahalli',
        landArea: '2.0 Acres',
        currentCrop: 'Tomato',
        preferredCrop: 'Chilli',
        serviceName: lab2MicroSvc?.name || 'Micronutrient Testing (Zn, B, Fe, S)',
        priceInr: lab2MicroSvc?.priceInr || 380,
        appointmentDate: getUpcomingDate(-1),
        timeSlot: '10:30 AM - 11:30 AM',
        sampleCount: 1,
        collectionType: 'lab_visit',
        instructions: 'Demo booking: Check Boron and Zinc for vegetable plot.',
        status: 'testing_in_progress',
      })
      .returning();

    await db.insert(soilSamples).values({
      sampleCode: 'SMP-2026-4092',
      appointmentId: apptInProgress.id,
      labId: lab2.id,
      status: 'testing_in_progress',
      sampleDepthCm: '0-15 cm',
      collectionMethod: 'Auger composite',
      notes: 'Demo sample: DTPA extraction underway on AAS.',
      updatedBy: 'Cauvery Basin Lab Team',
    });

    const [apptRequested] = await db
      .insert(appointments)
      .values({
        bookingCode: 'SC-2026-1043',
        userId: farmerUser.id,
        labId: lab1.id,
        serviceId: lab1PhSvc?.id ?? null,
        farmerName: 'Ramesh Gowda',
        mobileNumber: '+91 98450 11223',
        villageDistrict: 'Kanakapura, Ramanagara',
        farmLocation: 'Lower Tank Bund Plot',
        landArea: '1.5 Acres',
        currentCrop: 'Mulberry',
        preferredCrop: 'Mulberry',
        serviceName: lab1PhSvc?.name || 'Soil pH Testing',
        priceInr: lab1PhSvc?.priceInr || 120,
        appointmentDate: getUpcomingDate(1),
        timeSlot: '09:00 AM - 10:00 AM',
        sampleCount: 1,
        collectionType: 'lab_visit',
        instructions: 'Demo booking: Routine seasonal pH check.',
        status: 'requested',
      })
      .returning();

    await db.insert(soilSamples).values({
      sampleCode: 'SMP-2026-4093',
      appointmentId: apptRequested.id,
      labId: lab1.id,
      status: 'requested',
      sampleDepthCm: '0-15 cm',
      collectionMethod: 'Farmer drop-off',
      notes: 'Awaiting lab confirmation.',
      updatedBy: 'System',
    });

    await db.insert(notifications).values([
      {
        userId: farmerUser.id,
        title: 'Soil Report Ready (RPT-2026-8801)',
        message: 'Your Complete Soil Health report from KrishiVeda Soil & Water Diagnostics is ready to view and download.',
        type: 'report',
        relatedId: 'RPT-2026-8801',
        isRead: false,
      },
      {
        userId: farmerUser.id,
        title: 'Testing in Progress (SC-2026-1042)',
        message: 'Cauvery Basin Agri Soil Lab has started micronutrient analysis on sample SMP-2026-4092.',
        type: 'sample',
        relatedId: 'SC-2026-1042',
        isRead: false,
      },
      {
        userId: farmerUser.id,
        title: 'Pre-Monsoon Soil Check Reminder',
        message: 'Testing soil 3 weeks before Kharif sowing helps calibrate Nitrogen and Organic Carbon inputs.',
        type: 'reminder',
        relatedId: '',
        isRead: true,
      },
    ]);
  }

  await db.insert(supportTickets).values([
    {
      userId: farmerUser?.id ?? null,
      labId: insertedLabs[0].id,
      senderName: 'Ramesh Gowda (Demo)',
      senderPhone: '+91 98450 11223',
      senderEmail: 'ramesh.farmer@demo.soilcare.in',
      subject: 'Home sample collection guidance for 4-acre plot',
      message: 'Demo ticket: Should I collect 6 sub-samples across the paddy field before mixing?',
      category: 'support',
      status: 'resolved',
      adminReply: 'Yes, collect 6–8 V-shaped cores at 15 cm depth in a zig-zag pattern and mix in a clean bucket.',
    },
    {
      userId: null,
      labId: insertedLabs[3].id,
      senderName: 'Basavaraj Patil (Demo)',
      senderPhone: '+91 94481 33445',
      senderEmail: 'basavaraj@demo.in',
      subject: 'Request to verify Dharwad lab accreditation',
      message: 'Demo feedback: Please expedite verification badge for Malnad & Dharwad Agro Analytical Center.',
      category: 'feedback',
      status: 'open',
      adminReply: '',
    },
  ]);
}
