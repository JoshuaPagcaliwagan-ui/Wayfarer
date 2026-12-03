import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, MapPin, Plus, Trash2, X } from 'lucide-react';
import type { ChecklistItem, CombinedUserProfile, LocationSuggestion, TravelPlan } from '../types/travel';
import { createTravelPlan, updateTravelPlan } from '../lib/firestoreService';
import { searchLocations } from '../utils/locationSearch';
import { generateSafeId, pickCoverKey, toIsoDateString, validateTripForm } from '../utils/travelLogic';
import { MapPickerModal } from './MapPickerModal';

interface CreateEditTripModalProps {
  currentUser: CombinedUserProfile;
  existingPlan?: TravelPlan | null;
  onSaved: (planId: string) => void;
  onClose: () => void;
}

export const CreateEditTripModal: React.FC<CreateEditTripModalProps> = ({
  currentUser,
  existingPlan,
  onSaved,
  onClose,
}) => {
  const isEditing = Boolean(existingPlan);
  const today = toIsoDateString(new Date());

  const [name, setName] = useState(existingPlan?.name || '');
  const [startDate, setStartDate] = useState(existingPlan?.startDate || today);
  const [endDate, setEndDate] = useState(existingPlan?.endDate || today);
  const [locationName, setLocationName] = useState(existingPlan?.locationName || '');
  const [locationLat, setLocationLat] = useState<number>(existingPlan?.locationLat ?? 0);
  const [locationLng, setLocationLng] = useState<number>(existingPlan?.locationLng ?? 0);
  const [hasCoordinates, setHasCoordinates] = useState<boolean>(
    existingPlan?.hasCoordinates ?? false,
  );

  // Location autocomplete
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);

  // Skippable additional information
  const [showExtras, setShowExtras] = useState(
    Boolean(
      existingPlan?.flightDetails ||
        existingPlan?.accommodation ||
        existingPlan?.notes ||
        (existingPlan?.checklist?.length ?? 0) > 0,
    ),
  );
  const [flightDetails, setFlightDetails] = useState(existingPlan?.flightDetails || '');
  const [accommodation, setAccommodation] = useState(existingPlan?.accommodation || '');
  const [notes, setNotes] = useState(existingPlan?.notes || '');
  const [checklist, setChecklist] = useState<ChecklistItem[]>(existingPlan?.checklist || []);
  const [newCheckText, setNewCheckText] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!showSuggestions || locationName.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const results = await searchLocations(locationName, controller.signal);
      setSuggestions(results);
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [locationName, showSuggestions]);

  const handleAddChecklistItem = () => {
    const clean = newCheckText.trim();
    if (!clean || checklist.length >= 50) return;
    setChecklist([...checklist, { id: generateSafeId('chk'), text: clean, done: false }]);
    setNewCheckText('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const validation = validateTripForm({
      name,
      startDate,
      endDate,
      locationName,
    });
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSaving(true);
    try {
      if (isEditing && existingPlan) {
        await updateTravelPlan(existingPlan.id, {
          name: name.trim(),
          startDate,
          endDate,
          locationName: locationName.trim(),
          locationLat,
          locationLng,
          hasCoordinates,
          flightDetails: flightDetails.trim(),
          accommodation: accommodation.trim(),
          notes: notes.trim(),
          checklist,
          coverKey: pickCoverKey(locationName),
        });
        onSaved(existingPlan.id);
      } else {
        const newId = await createTravelPlan({
          owner: currentUser,
          name,
          startDate,
          endDate,
          locationName,
          locationLat,
          locationLng,
          hasCoordinates,
          flightDetails,
          accommodation,
          notes,
          checklist,
        });
        onSaved(newId);
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save travel plan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-[#0F292E]/10 flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-[#0F292E]/10 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#0F292E] font-display">
              {isEditing ? 'Edit Travel Plan' : 'New Travel Plan'}
            </h2>
            <p className="text-xs text-[#4A6166]">
              Set your trip dates and destination. Logistics are optional.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trip form"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#4A6166] hover:bg-[#F8F7F4]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto p-6 space-y-4">
          {submitError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {submitError}
            </div>
          )}

          <div>
            <label htmlFor="trip-name" className="block text-xs font-semibold text-[#0F292E] mb-1.5">
              Trip name
            </label>
            <input
              id="trip-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Kyoto Autumn Escape"
              className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="trip-start" className="block text-xs font-semibold text-[#0F292E] mb-1.5">
                Start date
              </label>
              <input
                id="trip-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (endDate < val) setEndDate(val);
                }}
                className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
              />
              {errors.startDate && <p className="mt-1 text-xs text-red-600">{errors.startDate}</p>}
            </div>

            <div>
              <label htmlFor="trip-end" className="block text-xs font-semibold text-[#0F292E] mb-1.5">
                End date
              </label>
              <input
                id="trip-end"
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
              />
              {errors.endDate && <p className="mt-1 text-xs text-red-600">{errors.endDate}</p>}
            </div>
          </div>

          {/* Location autocomplete + Map Picker */}
          <div className="relative">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="trip-location" className="text-xs font-semibold text-[#0F292E]">
                Location
              </label>
              <button
                type="button"
                onClick={() => setShowMapPicker(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D95D39] hover:underline min-h-[32px] px-1"
              >
                <MapPin className="w-3.5 h-3.5" />
                Pick on map
              </button>
            </div>
            <input
              id="trip-location"
              type="text"
              value={locationName}
              onChange={(e) => {
                setLocationName(e.target.value);
                setShowSuggestions(true);
                setHasCoordinates(false);
              }}
              onFocus={() => setShowSuggestions(true)}
              placeholder="Search destination city or region..."
              className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
            />
            {errors.locationName && (
              <p className="mt-1 text-xs text-red-600">{errors.locationName}</p>
            )}

            {showSuggestions && suggestions.length > 0 && (
              <div className="mt-1 rounded-xl border border-[#0F292E]/15 bg-white shadow-lg overflow-hidden divide-y divide-[#0F292E]/10">
                {suggestions.map((s) => (
                  <button
                    key={`${s.label}-${s.lat}`}
                    type="button"
                    onClick={() => {
                      setLocationName(s.shortName || s.label);
                      setLocationLat(s.lat);
                      setLocationLng(s.lng);
                      setHasCoordinates(true);
                      setShowSuggestions(false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 text-sm hover:bg-[#F8F7F4] flex items-center gap-2.5 min-h-[44px]"
                  >
                    <MapPin className="w-4 h-4 text-[#D95D39] shrink-0" />
                    <span className="truncate text-[#0F292E]">{s.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Skippable Additional Information */}
          <div className="pt-2 border-t border-[#0F292E]/10">
            <button
              type="button"
              onClick={() => setShowExtras((v) => !v)}
              className="w-full min-h-[44px] flex items-center justify-between text-sm font-semibold text-[#0F292E] hover:text-[#D95D39]"
            >
              <span>Additional trip details (optional / skippable)</span>
              {showExtras ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showExtras && (
              <div className="mt-3 space-y-4">
                <div>
                  <label htmlFor="trip-flight" className="block text-xs font-semibold text-[#4A6166] mb-1">
                    Flight details
                  </label>
                  <textarea
                    id="trip-flight"
                    rows={2}
                    value={flightDetails}
                    onChange={(e) => setFlightDetails(e.target.value)}
                    placeholder="e.g. JL 061 · Departs 10:30 AM · Confirmation #K9X4P"
                    className="w-full rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 p-3 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                  />
                </div>

                <div>
                  <label htmlFor="trip-accommodation" className="block text-xs font-semibold text-[#4A6166] mb-1">
                    Accommodation
                  </label>
                  <textarea
                    id="trip-accommodation"
                    rows={2}
                    value={accommodation}
                    onChange={(e) => setAccommodation(e.target.value)}
                    placeholder="e.g. Machiya Gion Ryokan · Check-in 3:00 PM"
                    className="w-full rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 p-3 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                  />
                </div>

                <div>
                  <label htmlFor="trip-notes" className="block text-xs font-semibold text-[#4A6166] mb-1">
                    Notes
                  </label>
                  <textarea
                    id="trip-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Pass requirements, transit cards, budget reminders..."
                    className="w-full rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 p-3 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4A6166] mb-1">
                    Checklist ({checklist.length}/50)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCheckText}
                      onChange={(e) => setNewCheckText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddChecklistItem();
                        }
                      }}
                      placeholder="e.g. Passport, JR Pass, Power adapter"
                      className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                    />
                    <button
                      type="button"
                      onClick={handleAddChecklistItem}
                      aria-label="Add checklist item"
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-[#EAE6DD] text-[#0F292E] flex items-center justify-center hover:bg-[#DFDAD0]"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  {checklist.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {checklist.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F7F4] px-3 py-2 text-sm"
                        >
                          <span className="truncate text-[#0F292E]">{item.text}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setChecklist(checklist.filter((c) => c.id !== item.id))
                            }
                            aria-label={`Remove ${item.text}`}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#4A6166] hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-xl border border-[#0F292E]/15 text-sm font-semibold text-[#0F292E] hover:bg-[#F8F7F4]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[48px] rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Trip'}
            </button>
          </div>
        </form>
      </div>

      {showMapPicker && (
        <MapPickerModal
          initialLat={hasCoordinates ? locationLat : 35.0116}
          initialLng={hasCoordinates ? locationLng : 135.7681}
          initialLabel={locationName}
          onSelect={(res) => {
            setLocationName(res.label);
            setLocationLat(res.lat);
            setLocationLng(res.lng);
            setHasCoordinates(true);
            setShowSuggestions(false);
            setShowMapPicker(false);
          }}
          onClose={() => setShowMapPicker(false)}
        />
      )}
    </div>
  );
};
