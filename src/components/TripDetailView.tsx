import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Edit3,
  Hotel,
  MapPin,
  Plane,
  Plus,
  QrCode,
  StickyNote,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import type {
  CombinedUserProfile,
  ItineraryCategory,
  ItineraryItem,
  PublicProfile,
  TravelPlan,
} from '../types/travel';
import {
  deleteTravelPlan,
  removeSharedUserFromPlan,
  updateTravelPlan,
} from '../lib/firestoreService';
import {
  formatDateRange,
  generateSafeId,
  getTripDays,
  sortItineraryItems,
} from '../utils/travelLogic';
import { CreateEditTripModal } from './CreateEditTripModal';
import { ShareTripModal } from './ShareTripModal';
import { TripCoverImage } from './TripCoverImage';

interface TripDetailViewProps {
  plan: TravelPlan;
  currentUser: CombinedUserProfile;
  friends: PublicProfile[];
  onBack: () => void;
}

const CATEGORY_LABELS: Record<ItineraryCategory, string> = {
  transport: 'Transport',
  activity: 'Activity',
  dining: 'Dining',
  lodging: 'Lodging',
  sightseeing: 'Sightseeing',
};

export const TripDetailView: React.FC<TripDetailViewProps> = ({
  plan,
  currentUser,
  friends,
  onBack,
}) => {
  const isOwner = plan.ownerId === currentUser.uid;
  const days = useMemo(() => getTripDays(plan.startDate, plan.endDate), [plan.startDate, plan.endDate]);

  const [section, setSection] = useState<'itinerary' | 'details' | 'collaborators'>('itinerary');
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  // Add/Edit itinerary item state
  const [showItemForm, setShowItemForm] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemTime, setItemTime] = useState('09:00');
  const [itemTitle, setItemTitle] = useState('');
  const [itemLocation, setItemLocation] = useState('');
  const [itemCategory, setItemCategory] = useState<ItineraryCategory>('activity');
  const [itemNotes, setItemNotes] = useState('');

  // Quick checklist add state
  const [newCheckText, setNewCheckText] = useState('');

  const sortedItinerary = useMemo(() => sortItineraryItems(plan.itinerary || []), [plan.itinerary]);
  const dayItems = sortedItinerary.filter((item) => item.dayNumber === selectedDay);
  const activeDayInfo = days.find((d) => d.dayNumber === selectedDay) || days[0];

  const openNewItemForm = () => {
    setEditingItemId(null);
    setItemTime('09:00');
    setItemTitle('');
    setItemLocation('');
    setItemCategory('activity');
    setItemNotes('');
    setShowItemForm(true);
  };

  const openEditItemForm = (item: ItineraryItem) => {
    setEditingItemId(item.id);
    setItemTime(item.time);
    setItemTitle(item.title);
    setItemLocation(item.location);
    setItemCategory(item.category);
    setItemNotes(item.notes);
    setShowItemForm(true);
  };

  const handleSaveItineraryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !itemTitle.trim()) return;
    setBusy(true);

    const dayDate = activeDayInfo?.date || plan.startDate;
    const nextItem: ItineraryItem = {
      id: editingItemId || generateSafeId('act'),
      dayNumber: selectedDay,
      date: dayDate,
      time: itemTime || '09:00',
      title: itemTitle.trim(),
      location: itemLocation.trim(),
      category: itemCategory,
      notes: itemNotes.trim(),
    };

    const nextList = editingItemId
      ? plan.itinerary.map((i) => (i.id === editingItemId ? nextItem : i))
      : [...plan.itinerary, nextItem];

    try {
      await updateTravelPlan(plan.id, { itinerary: sortItineraryItems(nextList) });
      setShowItemForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItineraryItem = async (id: string) => {
    if (!isOwner) return;
    setBusy(true);
    try {
      await updateTravelPlan(plan.id, {
        itinerary: plan.itinerary.filter((i) => i.id !== id),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleChecklist = async (itemId: string) => {
    if (!isOwner) return;
    const next = plan.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c));
    await updateTravelPlan(plan.id, { checklist: next });
  };

  const handleAddChecklistItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !newCheckText.trim() || plan.checklist.length >= 50) return;
    const next = [
      ...plan.checklist,
      { id: generateSafeId('chk'), text: newCheckText.trim(), done: false },
    ];
    setNewCheckText('');
    await updateTravelPlan(plan.id, { checklist: next });
  };

  const handleDeleteTrip = async () => {
    if (!isOwner) return;
    setBusy(true);
    try {
      await deleteTravelPlan(plan);
      onBack();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 -ml-2 rounded-xl text-sm font-semibold text-[#0F292E] hover:bg-[#EAE6DD] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          All Trips
        </button>

        <div className="flex items-center gap-2">
          {isOwner && (
            <>
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="min-h-[44px] px-4 rounded-xl bg-[#0F292E] text-white text-xs sm:text-sm font-semibold hover:bg-[#173d44] inline-flex items-center gap-2"
              >
                <QrCode className="w-4 h-4" />
                Share
              </button>
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                aria-label="Edit travel plan"
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[#0F292E]/15 bg-white text-[#0F292E] hover:bg-[#F8F7F4] flex items-center justify-center"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label="Delete travel plan"
                className="min-h-[44px] min-w-[44px] rounded-xl border border-red-200 bg-white text-red-600 hover:bg-red-50 flex items-center justify-center"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Hero Trip Header Card */}
      <div className="rounded-3xl bg-white border border-[#0F292E]/10 overflow-hidden shadow-sm">
        <div className="relative h-48 sm:h-60">
          <TripCoverImage
            coverKey={plan.coverKey}
            alt={plan.locationName}
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F292E]/90 via-[#0F292E]/40 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-7 text-white">
            <div className="flex items-center gap-2 text-xs text-white/80">
              <span>{isOwner ? 'Created by you' : `Shared by ${plan.ownerName}`}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{days.length} {days.length === 1 ? 'day' : 'days'}</span>
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight font-display">
              {plan.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-white/90">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#D95D39]" />
                {plan.locationName}
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Calendar className="w-4 h-4 text-white/80" />
                {formatDateRange(plan.startDate, plan.endDate)}
              </span>
            </div>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#F8F7F4] border-t border-[#0F292E]/10 flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSection('itinerary')}
            className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
              section === 'itinerary'
                ? 'bg-white text-[#0F292E] shadow-sm'
                : 'text-[#4A6166] hover:text-[#0F292E]'
            }`}
          >
            Itinerary ({plan.itinerary.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('details')}
            className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
              section === 'details'
                ? 'bg-white text-[#0F292E] shadow-sm'
                : 'text-[#4A6166] hover:text-[#0F292E]'
            }`}
          >
            Details &amp; Checklist
          </button>
          <button
            type="button"
            onClick={() => setSection('collaborators')}
            className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
              section === 'collaborators'
                ? 'bg-white text-[#0F292E] shadow-sm'
                : 'text-[#4A6166] hover:text-[#0F292E]'
            }`}
          >
            Travelers ({plan.sharedUsers.length + 1})
          </button>
        </div>
      </div>

      {/* Section: Daily Time-Slotted Itinerary */}
      {section === 'itinerary' && (
        <div className="space-y-4">
          {/* Horizontal Day Selector */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {days.map((day) => {
              const active = day.dayNumber === selectedDay;
              const count = sortedItinerary.filter((i) => i.dayNumber === day.dayNumber).length;
              return (
                <button
                  key={day.dayNumber}
                  type="button"
                  onClick={() => setSelectedDay(day.dayNumber)}
                  className={`shrink-0 min-h-[48px] px-4 py-2 rounded-2xl border text-left transition-colors ${
                    active
                      ? 'bg-[#0F292E] text-white border-[#0F292E]'
                      : 'bg-white text-[#0F292E] border-[#0F292E]/10 hover:bg-[#F1EFEA]'
                  }`}
                >
                  <div className="text-xs font-semibold tabular-nums">
                    Day {day.dayNumber} {count > 0 ? `· ${count}` : ''}
                  </div>
                  <div className={`text-[11px] ${active ? 'text-white/75' : 'text-[#4A6166]'}`}>
                    {day.label}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-[#0F292E] font-display">
                  Day {selectedDay} Schedule
                </h2>
                <p className="text-xs text-[#4A6166]">{activeDayInfo?.label}</p>
              </div>
              {isOwner && (
                <button
                  type="button"
                  onClick={openNewItemForm}
                  className="min-h-[44px] px-4 rounded-xl bg-[#D95D39] text-white text-xs sm:text-sm font-semibold hover:bg-[#c24d2c] inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Add Activity
                </button>
              )}
            </div>

            {showItemForm && isOwner && (
              <form
                onSubmit={(e) => void handleSaveItineraryItem(e)}
                className="mb-5 rounded-2xl bg-[#F8F7F4] p-4 border border-[#0F292E]/10 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#4A6166] mb-1">Time</label>
                    <input
                      type="time"
                      value={itemTime}
                      onChange={(e) => setItemTime(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-white px-3 text-sm tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#4A6166] mb-1">
                      Activity or Route
                    </label>
                    <input
                      type="text"
                      value={itemTitle}
                      onChange={(e) => setItemTitle(e.target.value)}
                      placeholder="e.g. Morning hike at Fushimi Inari"
                      required
                      className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-white px-3 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#4A6166] mb-1">
                      Location / Stop
                    </label>
                    <input
                      type="text"
                      value={itemLocation}
                      onChange={(e) => setItemLocation(e.target.value)}
                      placeholder="e.g. Fushimi Ward, Kyoto"
                      className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#4A6166] mb-1">
                      Category
                    </label>
                    <select
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value as ItineraryCategory)}
                      className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-white px-3 text-sm"
                    >
                      {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4A6166] mb-1">
                    Notes (optional)
                  </label>
                  <input
                    type="text"
                    value={itemNotes}
                    onChange={(e) => setItemNotes(e.target.value)}
                    placeholder="Ticket info, transit line, meeting spot..."
                    className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-white px-3 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowItemForm(false)}
                    className="min-h-[44px] px-4 rounded-xl border border-[#0F292E]/15 text-sm font-medium text-[#0F292E]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[44px] px-5 rounded-xl bg-[#0F292E] text-white text-sm font-semibold hover:bg-[#173d44] disabled:opacity-50"
                  >
                    {editingItemId ? 'Update' : 'Save Activity'}
                  </button>
                </div>
              </form>
            )}

            {dayItems.length === 0 ? (
              <div className="py-10 text-center">
                <Clock className="w-8 h-8 text-[#4A6166]/60 mx-auto" />
                <p className="mt-2 text-sm font-medium text-[#0F292E]">No plans for Day {selectedDay} yet</p>
                <p className="mt-1 text-xs text-[#4A6166]">
                  {isOwner
                    ? 'Add timed stops, transit legs, or dining reservations.'
                    : 'The trip organizer has not added plans for this day yet.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#0F292E]/10">
                {dayItems.map((item) => (
                  <div key={item.id} className="py-4 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="font-mono text-sm font-semibold text-[#D95D39] tabular-nums pt-0.5 shrink-0 w-14">
                        {item.time}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-[#4A6166]">
                          <span>{CATEGORY_LABELS[item.category]}</span>
                          {item.location && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.location}</span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-0.5 text-base font-semibold text-[#0F292E]">
                          {item.title}
                        </h3>
                        {item.notes && (
                          <p className="mt-1 text-xs text-[#4A6166]">{item.notes}</p>
                        )}
                      </div>
                    </div>

                    {isOwner && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditItemForm(item)}
                          aria-label={`Edit ${item.title}`}
                          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#4A6166] hover:bg-[#F8F7F4]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteItineraryItem(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#4A6166] hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Section: Flight, Accommodation, Notes & Checklist */}
      {section === 'details' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-5 sm:p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F292E]">
                <Plane className="w-4 h-4 text-[#D95D39]" />
                Flight details
              </div>
              <p className="mt-1.5 text-sm text-[#4A6166] whitespace-pre-line">
                {plan.flightDetails || 'No flight details added.'}
              </p>
            </div>

            <div className="pt-4 border-t border-[#0F292E]/10">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F292E]">
                <Hotel className="w-4 h-4 text-[#D95D39]" />
                Accommodation
              </div>
              <p className="mt-1.5 text-sm text-[#4A6166] whitespace-pre-line">
                {plan.accommodation || 'No accommodation details added.'}
              </p>
            </div>

            <div className="pt-4 border-t border-[#0F292E]/10">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F292E]">
                <StickyNote className="w-4 h-4 text-[#D95D39]" />
                Notes
              </div>
              <p className="mt-1.5 text-sm text-[#4A6166] whitespace-pre-line">
                {plan.notes || 'No trip notes added.'}
              </p>
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-5 sm:p-6">
            <h3 className="text-base font-bold text-[#0F292E] font-display">
              Packing &amp; Prep Checklist
            </h3>
            {isOwner && (
              <form onSubmit={(e) => void handleAddChecklistItem(e)} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newCheckText}
                  onChange={(e) => setNewCheckText(e.target.value)}
                  placeholder="Add checklist item..."
                  className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3 text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#0F292E] text-white text-sm font-semibold hover:bg-[#173d44]"
                >
                  Add
                </button>
              </form>
            )}

            {plan.checklist.length === 0 ? (
              <p className="mt-4 text-sm text-[#4A6166]">No checklist items yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#0F292E]/10">
                {plan.checklist.map((c) => (
                  <li key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={!isOwner}
                      onClick={() => void handleToggleChecklist(c.id)}
                      className="flex items-center gap-3 text-left min-h-[40px] flex-1"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          c.done
                            ? 'bg-[#0F292E] border-[#0F292E] text-white'
                            : 'border-[#0F292E]/25 bg-white'
                        }`}
                      >
                        {c.done && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span
                        className={`text-sm ${
                          c.done ? 'line-through text-[#4A6166]' : 'text-[#0F292E]'
                        }`}
                      >
                        {c.text}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Section: Collaborators */}
      {section === 'collaborators' && (
        <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#0F292E]" />
              <h3 className="text-lg font-bold text-[#0F292E] font-display">Trip Travelers</h3>
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="min-h-[44px] px-4 rounded-xl bg-[#D95D39] text-white text-xs sm:text-sm font-semibold hover:bg-[#c24d2c]"
              >
                Invite via QR or Username
              </button>
            )}
          </div>

          <div className="divide-y divide-[#0F292E]/10">
            <div className="py-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[#0F292E]">{plan.ownerName}</p>
                <p className="text-xs text-[#4A6166]">@{plan.ownerUsername} · Organizer</p>
              </div>
            </div>

            {plan.sharedUsers.map((u) => (
              <div key={u.uid} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#0F292E]">{u.fullName}</p>
                  <p className="text-xs text-[#4A6166]">@{u.username} · Shared viewer</p>
                </div>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => void removeSharedUserFromPlan(plan, u.uid)}
                    className="min-h-[40px] px-3 rounded-xl border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {showEditModal && isOwner && (
        <CreateEditTripModal
          currentUser={currentUser}
          existingPlan={plan}
          onSaved={() => setShowEditModal(false)}
          onClose={() => setShowEditModal(false)}
        />
      )}

      {showShareModal && isOwner && (
        <ShareTripModal
          plan={plan}
          friends={friends}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {confirmDelete && isOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#0F292E]/10">
            <h3 className="text-lg font-bold text-[#0F292E] font-display">Delete travel plan?</h3>
            <p className="mt-2 text-sm text-[#4A6166]">
              This permanently removes &ldquo;{plan.name}&rdquo; and revokes shared access for all collaborators.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 text-sm font-semibold text-[#0F292E]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteTrip()}
                className="flex-1 min-h-[44px] rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
              >
                {busy ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
