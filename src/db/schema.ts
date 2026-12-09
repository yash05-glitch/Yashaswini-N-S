import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  passwordHash: text('password_hash'),
  fullName: text('full_name').notNull(),
  phone: text('phone').default(''),
  role: text('role').notNull().default('farmer'), // 'farmer' | 'lab_admin' | 'super_admin'
  language: text('language').notNull().default('en'), // 'en' | 'kn'
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const farmers = pgTable('farmers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull().default(''),
  village: text('village').notNull().default(''),
  district: text('district').notNull().default(''),
  state: text('state').notNull().default('Karnataka'),
  pinCode: text('pin_code').notNull().default(''),
  farmLocation: text('farm_location').notNull().default(''),
  landAreaAcres: real('land_area_acres').notNull().default(2.5),
  primaryCrops: text('primary_crops').notNull().default('Paddy, Ragi'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const laboratories = pgTable('laboratories', {
  id: serial('id').primaryKey(),
  ownerUserId: integer('owner_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
  address: text('address').notNull(),
  village: text('village').notNull().default(''),
  district: text('district').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull().default('Karnataka'),
  pinCode: text('pin_code').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  latitude: real('latitude').notNull(),
  longitude: real('longitude').notNull(),
  operatingHours: text('operating_hours').notNull().default('Mon–Sat: 9:00 AM – 6:00 PM'),
  supportsSampleCollection: boolean('supports_sample_collection').notNull().default(true),
  sampleCollectionFee: integer('sample_collection_fee').notNull().default(150),
  verified: boolean('verified').notNull().default(false),
  isDemo: boolean('is_demo').notNull().default(true),
  ratingAvg: real('rating_avg').notNull().default(4.7),
  reviewCount: integer('review_count').notNull().default(0),
  imageUrl: text('image_url').notNull(),
  accreditation: text('accreditation').notNull().default('NABL & Dept. of Agriculture'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const labServices = pgTable('lab_services', {
  id: serial('id').primaryKey(),
  labId: integer('lab_id')
    .references(() => laboratories.id, { onDelete: 'cascade' })
    .notNull(),
  serviceKey: text('service_key').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  priceInr: integer('price_inr').notNull(),
  processingDays: integer('processing_days').notNull().default(3),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appointmentSlots = pgTable('appointment_slots', {
  id: serial('id').primaryKey(),
  labId: integer('lab_id')
    .references(() => laboratories.id, { onDelete: 'cascade' })
    .notNull(),
  slotDate: text('slot_date').notNull(), // YYYY-MM-DD
  timeSlot: text('time_slot').notNull(),
  maxCapacity: integer('max_capacity').notNull().default(3),
  bookedCount: integer('booked_count').notNull().default(0),
  isBlocked: boolean('is_blocked').notNull().default(false),
});

export const appointments = pgTable('appointments', {
  id: serial('id').primaryKey(),
  bookingCode: text('booking_code').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  labId: integer('lab_id')
    .references(() => laboratories.id, { onDelete: 'cascade' })
    .notNull(),
  serviceId: integer('service_id')
    .references(() => labServices.id, { onDelete: 'set null' }),
  farmerName: text('farmer_name').notNull(),
  mobileNumber: text('mobile_number').notNull(),
  villageDistrict: text('village_district').notNull(),
  farmLocation: text('farm_location').notNull(),
  landArea: text('land_area').notNull(),
  currentCrop: text('current_crop').notNull(),
  preferredCrop: text('preferred_crop').notNull(),
  serviceName: text('service_name').notNull(),
  priceInr: integer('price_inr').notNull(),
  appointmentDate: text('appointment_date').notNull(),
  timeSlot: text('time_slot').notNull(),
  sampleCount: integer('sample_count').notNull().default(1),
  collectionType: text('collection_type').notNull().default('lab_visit'), // 'lab_visit' | 'home_collection'
  instructions: text('instructions').default(''),
  status: text('status').notNull().default('requested'),
  // 'requested' | 'confirmed' | 'rejected' | 'sample_pending' | 'sample_received' | 'testing_in_progress' | 'report_generated' | 'completed'
  rejectionReason: text('rejection_reason').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const soilSamples = pgTable('soil_samples', {
  id: serial('id').primaryKey(),
  sampleCode: text('sample_code').notNull().unique(),
  appointmentId: integer('appointment_id')
    .references(() => appointments.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  labId: integer('lab_id')
    .references(() => laboratories.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull().default('requested'),
  sampleDepthCm: text('sample_depth_cm').notNull().default('0-15 cm'),
  collectionMethod: text('collection_method').notNull().default('Composite V-cut'),
  notes: text('notes').default(''),
  updatedBy: text('updated_by').default('System'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const soilReports = pgTable('soil_reports', {
  id: serial('id').primaryKey(),
  reportCode: text('report_code').notNull().unique(),
  appointmentId: integer('appointment_id')
    .references(() => appointments.id, { onDelete: 'cascade' })
    .notNull(),
  sampleId: integer('sample_id')
    .references(() => soilSamples.id, { onDelete: 'set null' }),
  labId: integer('lab_id')
    .references(() => laboratories.id, { onDelete: 'cascade' })
    .notNull(),
  farmerUserId: integer('farmer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  farmerName: text('farmer_name').notNull(),
  farmLocation: text('farm_location').notNull(),
  cropTested: text('crop_tested').notNull(),
  collectionDate: text('collection_date').notNull(),
  testingDate: text('testing_date').notNull(),
  phLevel: real('ph_level').notNull(),
  ecDsM: real('ec_ds_m').notNull(),
  nitrogenKgHa: real('nitrogen_kg_ha').notNull(),
  phosphorusKgHa: real('phosphorus_kg_ha').notNull(),
  potassiumKgHa: real('potassium_kg_ha').notNull(),
  organicCarbonPct: real('organic_carbon_pct').notNull(),
  zincPpm: real('zinc_ppm').notNull().default(0.8),
  boronPpm: real('boron_ppm').notNull().default(0.6),
  ironPpm: real('iron_ppm').notNull().default(4.8),
  sulphurPpm: real('sulphur_ppm').notNull().default(12.5),
  observations: text('observations').notNull(),
  recommendations: text('recommendations').notNull(),
  recommendedCrops: text('recommended_crops').notNull().default('Paddy, Maize, Pulses'),
  enteredByLabAdmin: text('entered_by_lab_admin').notNull(),
  verifiedByLab: boolean('verified_by_lab').notNull().default(true),
  documentName: text('document_name').default(''),
  documentData: text('document_data').default(''),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('appointment'), // 'appointment' | 'sample' | 'report' | 'reminder' | 'system'
  relatedId: text('related_id').default(''),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  labId: integer('lab_id')
    .references(() => laboratories.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  authorName: text('author_name').notNull(),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const supportTickets = pgTable('support_tickets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  labId: integer('lab_id').references(() => laboratories.id, { onDelete: 'set null' }),
  senderName: text('sender_name').notNull(),
  senderPhone: text('sender_phone').notNull().default(''),
  senderEmail: text('sender_email').notNull().default(''),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  category: text('category').notNull().default('support'), // 'support' | 'complaint' | 'feedback'
  status: text('status').notNull().default('open'), // 'open' | 'in_review' | 'resolved'
  adminReply: text('admin_reply').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  farmerProfile: one(farmers, {
    fields: [users.id],
    references: [farmers.userId],
  }),
  appointments: many(appointments),
  notifications: many(notifications),
}));

export const laboratoriesRelations = relations(laboratories, ({ many }) => ({
  services: many(labServices),
  slots: many(appointmentSlots),
  appointments: many(appointments),
  reviews: many(reviews),
}));

export const labServicesRelations = relations(labServices, ({ one }) => ({
  laboratory: one(laboratories, {
    fields: [labServices.labId],
    references: [laboratories.id],
  }),
}));

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  laboratory: one(laboratories, {
    fields: [appointments.labId],
    references: [laboratories.id],
  }),
  user: one(users, {
    fields: [appointments.userId],
    references: [users.id],
  }),
  sample: one(soilSamples, {
    fields: [appointments.id],
    references: [soilSamples.appointmentId],
  }),
}));
