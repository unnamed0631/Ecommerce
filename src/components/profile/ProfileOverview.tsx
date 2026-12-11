import { useState } from "react";
import toast from "react-hot-toast";
import { Pencil } from "lucide-react";
import { getApiErrorMessage, updateProfile } from "@/api";
import type { Order, Profile, PublicUser } from "@/types";

interface ProfileOverviewProps {
  user: PublicUser | null;
  profile: Profile | null;
  orders: Order[];
  onProfileUpdate: (profile: Profile) => void;
}

const BIO_MAX_LENGTH = 5_000;

const ProfileOverview = ({ user, profile, orders, onProfileUpdate }: ProfileOverviewProps) => {
  const [editingBio, setEditingBio] = useState(false);
  const [draft, setDraft] = useState(profile?.bio ?? "");
  const [savingBio, setSavingBio] = useState(false);
  const [bioError, setBioError] = useState("");

  const displayName = user?.username?.trim() || user?.email?.split("@")[0] || "Guest";
  const email = user?.email ?? "No email on file";
  const initial = displayName.charAt(0).toUpperCase();
  const bio = profile?.bio?.trim() ?? "";
  const completedOrders = orders.filter((order) => order.status === "COMPLETED").length;
  const addressCount = profile?.addresses.length ?? 0;

  const startEditing = () => {
    setDraft(profile?.bio ?? "");
    setBioError("");
    setEditingBio(true);
  };

  const cancelEditing = () => {
    setEditingBio(false);
    setBioError("");
  };

  const saveBio = async () => {
    setSavingBio(true);
    setBioError("");

    try {
      const updated = await updateProfile({ bio: draft.trim() });
      onProfileUpdate(updated);
      setEditingBio(false);
      toast.success("Bio updated");
    } catch (error) {
      setBioError(getApiErrorMessage(error, "Could not update your bio."));
    } finally {
      setSavingBio(false);
    }
  };

  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl bg-gray-900 p-6 sm:p-8">
        <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-gray-700 bg-gray-800 text-3xl font-bold text-white shadow-lg">
            {initial}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-bold text-white sm:text-3xl">{displayName}</h2>
            <p className="mt-1 truncate text-gray-300">{email}</p>
            <p className="mt-1 text-xs tracking-widest text-gray-400 uppercase">
              {user?.role ?? "USER"}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-gray-50 p-4 text-center ring-1 ring-gray-900/5">
          <p className="text-2xl font-bold text-gray-900">{orders.length}</p>
          <p className="text-sm text-gray-500">Total orders</p>
        </div>
        <div className="rounded-xl bg-gray-50 p-4 text-center ring-1 ring-gray-900/5">
          <p className="text-2xl font-bold text-gray-900">{completedOrders}</p>
          <p className="text-sm text-gray-500">Completed</p>
        </div>
        <div className="rounded-xl bg-gray-50 p-4 text-center ring-1 ring-gray-900/5">
          <p className="text-2xl font-bold text-gray-900">{addressCount}</p>
          <p className="text-sm text-gray-500">Saved addresses</p>
        </div>
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold tracking-wide text-gray-500 uppercase">About</h3>
          {!editingBio && (
            <button
              type="button"
              onClick={startEditing}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-indigo-600 transition-colors hover:bg-indigo-50 hover:text-indigo-800"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit bio
            </button>
          )}
        </div>

        {editingBio ? (
          <div className="mt-3">
            <label htmlFor="profile-bio" className="sr-only">
              Bio
            </label>
            <textarea
              id="profile-bio"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={4}
              maxLength={BIO_MAX_LENGTH}
              placeholder="Tell other collectors about yourself…"
              className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-gray-400">
                {draft.length}/{BIO_MAX_LENGTH}
              </span>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={cancelEditing}
                  className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveBio}
                  disabled={savingBio}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {savingBio ? "Saving…" : "Save bio"}
                </button>
              </div>
            </div>

            {bioError && (
              <p role="alert" className="mt-2 text-sm text-red-600">
                {bioError}
              </p>
            )}
          </div>
        ) : bio ? (
          <p className="mt-2 whitespace-pre-line text-gray-700">{bio}</p>
        ) : (
          <p className="mt-2 text-sm text-gray-400">
            You have not written a bio yet. Click “Edit bio” to introduce yourself.
          </p>
        )}
      </div>
    </div>
  );
};

export default ProfileOverview;
