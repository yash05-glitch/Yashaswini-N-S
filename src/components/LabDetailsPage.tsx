import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { AppointmentSlot, LabReview, LabService, Laboratory, PageId } from '../types/soilcare.ts';
import { LabMapView } from './LabMapView.tsx';

interface LabDetailsPageProps {
  labId: number;
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}

export const LabDetailsPage: React.FC<LabDetailsPageProps> = ({ labId, onNavigate }) => {
  const { user, apiFetch } = useAuth();
  const [lab, setLab] = useState<Laboratory | null>(null);
  const [services, setServices] = useState<LabService[]>([]);
  const [slots, setSlots] = useState<AppointmentSlot[]>([]);
  const [reviews, setReviews] = useState<LabReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState('');

  const loadDetail = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/labs/${labId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Laboratory not found.');
      setLab(data.laboratory);
      setServices(data.services || []);
      setSlots(data.slots || []);
      setReviews(data.reviews || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load laboratory details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labId]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('auth');
      return;
    }
    setSubmittingReview(true);
    setReviewMsg('');
    try {
      const res = await apiFetch(`/api/labs/${labId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit review.');
      setComment('');
      setReviewMsg('Thank you! Your review has been published.');
      await loadDetail();
    } catch (err: unknown) {
      setReviewMsg(err instanceof Error ? err.message : 'Review submission failed.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 space-y-6">
        <div className="h-64 rounded-2xl bg-white border border-[#244333]/10 animate-pulse" />
        <div className="h-64 rounded-2xl bg-white border border-[#244333]/10 animate-pulse" />
      </div>
    );
  }

  if (error || !lab) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#244333]">Laboratory Unavailable</h2>
        <p className="text-sm text-[#244333]/75">{error || 'Laboratory could not be found.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('labs')}
          className="px-5 py-2.5 rounded-lg bg-[#246B45] text-white text-sm font-semibold cursor-pointer"
        >
          Back to Find Labs
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <button
        type="button"
        onClick={() => onNavigate('labs')}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#246B45] hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to All Laboratories
      </button>

      {/* Lab Header Card */}
      <div className="bg-white rounded-2xl border border-[#244333]/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 bg-[#FAF8EF]">
          <img
            src={lab.imageUrl}
            alt={lab.name}
            referrerPolicy="no-referrer"
            className="w-full h-72 lg:h-full object-cover"
          />
        </div>
        <div className="lg:col-span-7 p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#244333]/70">
              <span className="inline-flex items-center gap-1 font-semibold text-[#246B45]">
                <ShieldCheck className="w-4 h-4" />
                {lab.verified ? 'Verified Laboratory' : 'Pending Verification'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{lab.accreditation}</span>
              {lab.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Demo Listing</span>
                </>
              )}
            </div>

            <h1 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
              {lab.name}
            </h1>
            <p className="text-sm text-[#244333]/80 leading-relaxed">{lab.description}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm text-[#244333]/85">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#246B45] mt-0.5 shrink-0" />
                <span>
                  {lab.address}, {lab.village ? `${lab.village}, ` : ''}
                  {lab.city}, {lab.district} - {lab.pinCode}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono-num">
                <Phone className="w-4 h-4 text-[#246B45] shrink-0" />
                <span>{lab.phone}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#246B45] shrink-0" />
                <span>{lab.email}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#246B45] shrink-0" />
                <span>{lab.operatingHours}</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#246B45] shrink-0" />
                <span>
                  {lab.supportsSampleCollection
                    ? `Farm Sample Pickup Available (₹${lab.sampleCollectionFee})`
                    : 'Farmer Drop-Off at Laboratory Only'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-[#E8B94F] fill-[#E8B94F] shrink-0" />
                <span className="font-mono-num font-semibold">{lab.ratingAvg.toFixed(1)}</span>
                <span className="text-xs text-[#244333]/65">({lab.reviewCount} reviews)</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#244333]/10">
            <button
              type="button"
              onClick={() => onNavigate('book', { labId: String(lab.id) })}
              className="px-6 py-3 rounded-xl bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] cursor-pointer"
            >
              Book Appointment at This Lab
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact', { labId: String(lab.id) })}
              className="px-5 py-3 rounded-xl border border-[#244333]/20 text-sm font-semibold text-[#244333] hover:bg-[#FAF8EF] cursor-pointer"
            >
              Contact Lab Admin
            </button>
          </div>
        </div>
      </div>

      {/* Services Table & Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white rounded-xl border border-[#244333]/10 p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#244333]">
            Available Soil Testing Services & Pricing
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#244333]/15 text-left text-xs text-[#244333]/65">
                  <th className="py-2.5 pr-4">Testing Service</th>
                  <th className="py-2.5 px-3">Turnaround</th>
                  <th className="py-2.5 px-3 text-right">Fee</th>
                  <th className="py-2.5 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#244333]/10">
                {services.map((svc) => (
                  <tr key={svc.id} className="hover:bg-[#FAF8EF]/60">
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-[#244333]">{svc.name}</div>
                      <div className="text-xs text-[#244333]/70 mt-0.5">{svc.description}</div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono-num text-xs">
                      {svc.processingDays} {svc.processingDays === 1 ? 'day' : 'days'}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap text-right font-mono-num font-bold text-[#246B45]">
                      ₹{svc.priceInr}
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate('book', { labId: String(lab.id), serviceId: String(svc.id) })
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#246B45]/10 text-[#246B45] text-xs font-semibold hover:bg-[#246B45] hover:text-white transition-colors cursor-pointer"
                      >
                        Select
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-xl border border-[#244333]/10 p-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#244333]">
              Location & Directions
            </h2>
            <LabMapView
              labs={[lab]}
              selectedLabId={lab.id}
              onViewLab={() => {}}
              heightClass="h-[300px]"
            />
          </div>

          <div className="bg-white rounded-xl border border-[#244333]/10 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#246B45]" />
              <h2 className="font-display text-lg font-bold text-[#244333]">
                Upcoming Appointment Slots
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {slots.slice(0, 8).map((slot) => {
                const available = !slot.isBlocked && slot.bookedCount < slot.maxCapacity;
                return (
                  <div
                    key={slot.id}
                    className={`p-3 rounded-lg border text-xs ${
                      available
                        ? 'border-[#246B45]/25 bg-[#FAF8EF]/60'
                        : 'border-red-200 bg-red-50/50 opacity-70'
                    }`}
                  >
                    <div className="font-mono-num font-semibold text-[#244333]">{slot.slotDate}</div>
                    <div className="text-[#244333]/75 mt-0.5">{slot.timeSlot}</div>
                    <div className="mt-1 font-medium text-[#246B45]">
                      {available
                        ? `${slot.maxCapacity - slot.bookedCount} spots left`
                        : 'Unavailable'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <div className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-6">
        <h2 className="font-display text-xl font-bold text-[#244333]">Farmer Reviews</h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <p className="text-sm text-[#244333]/70">No reviews yet. Be the first farmer to review this laboratory.</p>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="pb-4 border-b border-[#244333]/10 last:border-0">
                  <div className="flex items-center justify-between text-xs text-[#244333]/70">
                    <span className="font-bold text-sm text-[#244333]">{rev.authorName}</span>
                    <span className="font-mono-num font-semibold text-[#246B45]">
                      {rev.rating} / 5 Stars {rev.isDemo ? '· Demo' : ''}
                    </span>
                  </div>
                  <p className="text-sm text-[#244333]/80 mt-1.5">{rev.comment}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleReviewSubmit} className="lg:col-span-5 bg-[#FAF8EF] rounded-xl p-5 space-y-4">
            <h3 className="font-display font-bold text-base text-[#244333]">Share Your Experience</h3>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Rating</label>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 bg-white text-sm"
              >
                <option value={5}>5 Stars – Excellent</option>
                <option value={4}>4 Stars – Very Good</option>
                <option value={3}>3 Stars – Average</option>
                <option value={2}>2 Stars – Fair</option>
                <option value={1}>1 Star – Poor</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Comment</label>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share sample collection punctuality, report clarity, or staff support..."
                className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 bg-white text-sm"
                required
              />
            </div>
            {reviewMsg && <p className="text-xs font-medium text-[#246B45]">{reviewMsg}</p>}
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 rounded-lg bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] disabled:opacity-60 cursor-pointer"
            >
              {submittingReview ? 'Submitting...' : user ? 'Submit Review' : 'Sign In to Review'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
