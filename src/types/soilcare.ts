export type UserRole = 'farmer' | 'lab_admin' | 'super_admin';
export type AppLanguage = 'en' | 'kn';

export type PageId =
  | 'home'
  | 'about'
  | 'labs'
  | 'lab-details'
  | 'services'
  | 'book'
  | 'booking-confirmation'
  | 'track'
  | 'farmer-dashboard'
  | 'my-appointments'
  | 'my-reports'
  | 'health-card'
  | 'ai-assistant'
  | 'farmer-profile'
  | 'lab-dashboard'
  | 'lab-services'
  | 'lab-appointments'
  | 'lab-upload-report'
  | 'super-admin'
  | 'contact'
  | 'auth';

export interface UserAccount {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  language: AppLanguage;
  isDemo: boolean;
}

export interface FarmerProfile {
  id: number;
  userId: number;
  fullName: string;
  phone: string;
  village: string;
  district: string;
  state: string;
  pinCode: string;
  farmLocation: string;
  landAreaAcres: number;
  primaryCrops: string;
}

export interface LabService {
  id: number;
  labId: number;
  serviceKey: string;
  name: string;
  description: string;
  priceInr: number;
  processingDays: number;
  isActive: boolean;
}

export interface Laboratory {
  id: number;
  ownerUserId: number | null;
  name: string;
  code: string;
  description: string;
  address: string;
  village: string;
  district: string;
  city: string;
  state: string;
  pinCode: string;
  phone: string;
  email: string;
  latitude: number;
  longitude: number;
  operatingHours: string;
  supportsSampleCollection: boolean;
  sampleCollectionFee: number;
  verified: boolean;
  isDemo: boolean;
  ratingAvg: number;
  reviewCount: number;
  imageUrl: string;
  accreditation: string;
  services?: LabService[];
  minPrice?: number;
}

export interface AppointmentSlot {
  id: number;
  labId: number;
  slotDate: string;
  timeSlot: string;
  maxCapacity: number;
  bookedCount: number;
  isBlocked: boolean;
}

export interface Appointment {
  id: number;
  bookingCode: string;
  userId: number;
  labId: number;
  serviceId: number | null;
  farmerName: string;
  mobileNumber: string;
  villageDistrict: string;
  farmLocation: string;
  landArea: string;
  currentCrop: string;
  preferredCrop: string;
  serviceName: string;
  priceInr: number;
  appointmentDate: string;
  timeSlot: string;
  sampleCount: number;
  collectionType: 'lab_visit' | 'home_collection';
  instructions: string;
  status:
    | 'requested'
    | 'confirmed'
    | 'rejected'
    | 'cancelled'
    | 'sample_pending'
    | 'sample_received'
    | 'testing_in_progress'
    | 'report_generated'
    | 'completed';
  rejectionReason?: string;
  labName?: string;
  labCity?: string;
  labPhone?: string;
  sampleCode?: string;
  source?: 'supabase' | 'cloudsql' | 'both';
  createdAt: string;
  updatedAt: string;
}

export interface SoilReport {
  id: number;
  reportCode: string;
  appointmentId: number;
  sampleId: number | null;
  labId: number;
  farmerUserId: number;
  farmerName: string;
  farmLocation: string;
  cropTested: string;
  collectionDate: string;
  testingDate: string;
  phLevel: number;
  ecDsM: number;
  nitrogenKgHa: number;
  phosphorusKgHa: number;
  potassiumKgHa: number;
  organicCarbonPct: number;
  zincPpm: number;
  boronPpm: number;
  ironPpm: number;
  sulphurPpm: number;
  observations: string;
  recommendations: string;
  recommendedCrops: string;
  enteredByLabAdmin: string;
  verifiedByLab: boolean;
  documentName?: string;
  documentData?: string;
  isDemo: boolean;
  labName?: string;
  labAddress?: string;
  labCity?: string;
  labPhone?: string;
  labAccreditation?: string;
  createdAt: string;
}

export interface AppNotification {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  relatedId: string;
  isRead: boolean;
  createdAt: string;
}

export interface LabReview {
  id: number;
  labId: number;
  authorName: string;
  rating: number;
  comment: string;
  isDemo: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: number;
  senderName: string;
  senderPhone: string;
  senderEmail: string;
  subject: string;
  message: string;
  category: 'support' | 'complaint' | 'feedback';
  status: 'open' | 'in_review' | 'resolved';
  adminReply: string;
  createdAt: string;
}
