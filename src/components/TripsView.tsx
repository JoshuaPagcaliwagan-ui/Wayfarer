import React, { useMemo, useState } from 'react';
import { Bell, Calendar, MapPin, MessageSquare, Plus, QrCode, Search, Users } from 'lucide-react';
import type { CombinedUserProfile, PublicProfile, TravelPlan, UpcomingReminder } from '../types/travel';
import { buildSmsReminderUri, formatDateRange, getTripDays } from '../utils/travelLogic';
import { CreateEditTripModal } from './CreateEditTripModal';
import { QrScannerModal } from './QrScannerModal';
import { TripCoverImage } from './TripCoverImage';
import { TripDetailView } from './TripDetailView';

interface TripsViewProps {
  currentUser: CombinedUserProfile;
  plans: TravelPlan[];
  friends: PublicProfile[];
  reminders: UpcomingReminder[];
  selectedPlanId: string | null;
  onSelectPlanId: (id: string | null) => void;
}

export const TripsView: React.FC<TripsViewProps> = ({
  currentUser,
  plans,
  friends,
  reminders,
  selectedPlanId,
  onSelectPlanId,
}) => {
  const [filter, setFilter] = useState<'all' | 'mine' | 'shared'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showScannerModal, setShowScannerModal] = useState(false);

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) || null,
    [plans, selectedPlanId],
  );

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return plans.filter((plan) => {
      if (filter === 'mine' && plan.ownerId !== currentUser.uid) return false;
      if (filter === 'shared' && plan.ownerId === currentUser.uid) return false;
      if (
        q &&
        !plan.name.toLowerCase().includes(q) &&
        !plan.locationName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [plans, filter, searchQuery, currentUser.uid]);

  if (selectedPlan) {
    return (
      <TripDetailView
        plan={selectedPlan}
        currentUser={currentUser}
        friends={friends}
        onBack={() => onSelectPlanId(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F292E] font-display">
            Travel Plans
          </h1>
          <p className="mt-1 text-sm text-[#4A6166]">
            Trips you created and itineraries shared with you.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowScannerModal(true)}
            className="min-h-[44px] px-4 rounded-xl border border-[#0F292E]/15 bg-white text-[#0F292E] text-sm font-semibold hover:bg-[#EAE6DD] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <QrCode className="w-4 h-4" />
            Scan QR
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="min-h-[44px] px-4 rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Trip
          </button>
        </div>
      </div>

      {/* Upcoming Trip Reminders */}
      {reminders.length > 0 && (
        <div className="rounded-2xl bg-[#0F292E] text-[#F8F7F4] p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Bell className="w-4 h-4 text-[#D95D39]" />
              Upcoming Trip Reminders
            </div>
            <span className="text-xs text-[#F8F7F4]/75 tabular-nums">
              {currentUser.reminderDaysBefore}d window
            </span>
          </div>
          <div className="divide-y divide-white/10">
            {reminders.map((rem) => (
              <div
                key={rem.plan.id}
                className="py-2 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => onSelectPlanId(rem.plan.id)}
                  className="text-left text-sm text-white/95 hover:underline"
                >
                  {rem.message}
                </button>
                {currentUser.smsRemindersEnabled && currentUser.phone && (
                  <a
                    href={buildSmsReminderUri(currentUser.phone, rem.plan, rem.daysUntil)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8F7F4] bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-lg w-fit"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Send SMS Reminder
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#EAE6DD] rounded-xl w-full sm:w-auto">
          {(
            [
              { id: 'all', label: `All (${plans.length})` },
              {
                id: 'mine',
                label: `My Trips (${plans.filter((p) => p.ownerId === currentUser.uid).length})`,
              },
              {
                id: 'shared',
                label: `Shared (${plans.filter((p) => p.ownerId !== currentUser.uid).length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`flex-1 sm:flex-initial min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-[#0F292E] shadow-sm'
                  : 'text-[#4A6166] hover:text-[#0F292E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#4A6166] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search trips or destinations..."
            aria-label="Search travel plans"
            className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-white pl-10 pr-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
          />
        </div>
      </div>

      {/* Trip Cards Grid */}
      {filteredPlans.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-10 text-center">
          <MapPin className="w-10 h-10 text-[#D95D39] mx-auto" />
          <h2 className="mt-3 text-lg font-bold text-[#0F292E] font-display">
            {plans.length === 0 ? 'Plan your first journey' : 'No matching trips'}
          </h2>
          <p className="mt-1 text-sm text-[#4A6166] max-w-md mx-auto">
            {plans.length === 0
              ? 'Create a travel plan with dates and map location, or scan a friend’s QR code to join theirs.'
              : 'Try a different filter or search keyword.'}
          </p>
          {plans.length === 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="min-h-[44px] px-5 rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c]"
              >
                Create Travel Plan
              </button>
              <button
                type="button"
                onClick={() => setShowScannerModal(true)}
                className="min-h-[44px] px-5 rounded-xl border border-[#0F292E]/15 text-[#0F292E] text-sm font-semibold hover:bg-[#F8F7F4]"
              >
                Scan QR Code
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredPlans.map((plan) => {
            const isOwner = plan.ownerId === currentUser.uid;
            const daysCount = getTripDays(plan.startDate, plan.endDate).length;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => onSelectPlanId(plan.id)}
                className="group text-left rounded-3xl bg-white border border-[#0F292E]/10 overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col"
              >
                <div className="relative h-44 w-full overflow-hidden">
                  <TripCoverImage
                    coverKey={plan.coverKey}
                    alt={plan.locationName}
                    className="w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <div className="text-xs text-white/85 flex items-center gap-1.5">
                      <span>{isOwner ? 'My Trip' : `Shared by ${plan.ownerName}`}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{daysCount}d</span>
                    </div>
                    <h2 className="mt-0.5 text-lg font-bold leading-snug truncate font-display">
                      {plan.name}
                    </h2>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3 w-full">
                  <div className="space-y-1.5 text-xs text-[#4A6166]">
                    <div className="flex items-center gap-2 text-[#0F292E] font-medium">
                      <MapPin className="w-4 h-4 text-[#D95D39] shrink-0" />
                      <span className="truncate">{plan.locationName}</span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <Calendar className="w-4 h-4 shrink-0" />
                      <span>{formatDateRange(plan.startDate, plan.endDate)}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#0F292E]/10 flex items-center justify-between text-xs text-[#4A6166]">
                    <span className="tabular-nums">
                      {plan.itinerary.length} {plan.itinerary.length === 1 ? 'activity' : 'activities'}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Users className="w-3.5 h-3.5" />
                      {plan.sharedUsers.length + 1}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <CreateEditTripModal
          currentUser={currentUser}
          onSaved={(newId) => {
            setShowCreateModal(false);
            onSelectPlanId(newId);
          }}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {showScannerModal && (
        <QrScannerModal
          currentUser={currentUser}
          onJoined={(planId) => {
            setShowScannerModal(false);
            onSelectPlanId(planId);
          }}
          onClose={() => setShowScannerModal(false)}
        />
      )}
    </div>
  );
};
