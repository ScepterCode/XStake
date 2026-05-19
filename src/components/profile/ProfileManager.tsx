'use client';

/**
 * Profile Manager Component
 * 
 * Provides UI for viewing and updating user profile information.
 * Includes verification status tracking and real-time updates.
 * 
 * Validates: Requirements 1.4, 8.4
 */

import { useState, useEffect } from 'react';
import {
  UserProfile,
  getCurrentUserProfile,
  updateUserProfile,
  getVerificationStatus,
  subscribeToProfileUpdates,
} from '@/lib/api/user-profile';

interface ProfileManagerProps {
  onProfileUpdate?: (profile: UserProfile) => void;
  showVerificationStatus?: boolean;
}

export default function ProfileManager({
  onProfileUpdate,
  showVerificationStatus = true,
}: ProfileManagerProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  
  // Form state
  const [displayName, setDisplayName] = useState('');
  const [twitterHandle, setTwitterHandle] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  
  // Verification status
  const [verificationStatus, setVerificationStatus] = useState<{
    phoneVerified: boolean;
    umpireVerified: boolean;
  } | null>(null);

  // Load profile on mount
  useEffect(() => {
    loadProfile();
  }, []);

  // Subscribe to real-time updates
  useEffect(() => {
    if (!profile) return;

    const unsubscribe = subscribeToProfileUpdates(profile.id, (updatedProfile) => {
      setProfile(updatedProfile);
      if (onProfileUpdate) {
        onProfileUpdate(updatedProfile);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [profile, onProfileUpdate]);

  // Load verification status
  useEffect(() => {
    if (showVerificationStatus) {
      loadVerificationStatus();
    }
  }, [showVerificationStatus]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const userProfile = await getCurrentUserProfile();
      
      if (userProfile) {
        setProfile(userProfile);
        setDisplayName(userProfile.display_name || '');
        setTwitterHandle(userProfile.twitter_handle);
        setPhoneNumber(userProfile.phone_number || '');
      } else {
        setError('Profile not found. Please try logging in again.');
      }
    } catch (err) {
      console.error('Profile load error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const loadVerificationStatus = async () => {
    try {
      const status = await getVerificationStatus();
      if (status) {
        setVerificationStatus(status);
      }
    } catch (err) {
      console.error('Failed to load verification status:', err);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!profile) return;

    try {
      setUpdating(true);
      setError(null);
      setSuccessMessage(null);

      // Prepare update data (only include changed fields)
      const updateData: {
        display_name?: string;
        twitter_handle?: string;
        phone_number?: string;
      } = {};

      if (displayName !== (profile.display_name || '')) {
        updateData.display_name = displayName;
      }

      if (twitterHandle !== profile.twitter_handle) {
        updateData.twitter_handle = twitterHandle;
      }

      if (phoneNumber !== (profile.phone_number || '')) {
        updateData.phone_number = phoneNumber;
      }

      // Check if any fields changed
      if (Object.keys(updateData).length === 0) {
        setError('No changes to save');
        return;
      }

      const updatedProfile = await updateUserProfile(updateData);
      
      setProfile(updatedProfile);
      setSuccessMessage('Profile updated successfully!');
      
      if (onProfileUpdate) {
        onProfileUpdate(updatedProfile);
      }

      // Reload verification status if phone number changed
      if (updateData.phone_number && showVerificationStatus) {
        loadVerificationStatus();
      }

      // Clear success message after 3 seconds
      setTimeout(() => {
        setSuccessMessage(null);
      }, 3000);
    } catch (err) {
      console.error('Profile update error:', err);
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setUpdating(false);
    }
  };

  const handleReset = () => {
    if (profile) {
      setDisplayName(profile.display_name || '');
      setTwitterHandle(profile.twitter_handle);
      setPhoneNumber(profile.phone_number || '');
      setError(null);
      setSuccessMessage(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
        <p className="text-red-800">Failed to load profile. Please try again.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-2xl font-bold mb-6">Profile Management</h2>

        {/* Verification Status */}
        {showVerificationStatus && verificationStatus && (
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <h3 className="text-sm font-semibold mb-2">Verification Status</h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Phone Verified:</span>
                <span className={`text-sm font-medium ${
                  verificationStatus.phoneVerified ? 'text-green-600' : 'text-yellow-600'
                }`}>
                  {verificationStatus.phoneVerified ? '✓ Verified' : '⚠ Not Verified'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Umpire Status:</span>
                <span className={`text-sm font-medium ${
                  verificationStatus.umpireVerified ? 'text-green-600' : 'text-gray-500'
                }`}>
                  {verificationStatus.umpireVerified ? '✓ Verified Umpire' : 'Not an Umpire'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Profile Stats */}
        <div className="mb-6 grid grid-cols-3 gap-4">
          <div className="text-center p-3 bg-blue-50 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">{profile.reputation_score}</div>
            <div className="text-xs text-gray-600">Reputation</div>
          </div>
          <div className="text-center p-3 bg-green-50 rounded-lg">
            <div className="text-2xl font-bold text-green-600">{profile.total_bets_won}</div>
            <div className="text-xs text-gray-600">Bets Won</div>
          </div>
          <div className="text-center p-3 bg-purple-50 rounded-lg">
            <div className="text-2xl font-bold text-purple-600">{profile.total_bets_created}</div>
            <div className="text-xs text-gray-600">Bets Created</div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        {/* Success Message */}
        {successMessage && (
          <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm text-green-800">{successMessage}</p>
          </div>
        )}

        {/* Profile Form */}
        <form onSubmit={handleUpdateProfile} className="space-y-4">
          <div>
            <label htmlFor="displayName" className="block text-sm font-medium text-gray-700 mb-1">
              Display Name
            </label>
            <input
              type="text"
              id="displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={100}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter your display name"
            />
          </div>

          <div>
            <label htmlFor="twitterHandle" className="block text-sm font-medium text-gray-700 mb-1">
              Twitter Handle
            </label>
            <input
              type="text"
              id="twitterHandle"
              value={twitterHandle}
              onChange={(e) => setTwitterHandle(e.target.value)}
              maxLength={50}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="@username"
            />
          </div>

          <div>
            <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700 mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              id="phoneNumber"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              maxLength={20}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="+234..."
            />
            {phoneNumber !== (profile.phone_number || '') && (
              <p className="mt-1 text-xs text-yellow-600">
                ⚠ Changing your phone number will require re-verification
              </p>
            )}
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              disabled={updating}
              className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              {updating ? 'Updating...' : 'Update Profile'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={updating}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors"
            >
              Reset
            </button>
          </div>
        </form>

        {/* Account Info */}
        <div className="mt-6 pt-6 border-t border-gray-200">
          <h3 className="text-sm font-semibold mb-2 text-gray-700">Account Information</h3>
          <div className="space-y-1 text-sm text-gray-600">
            <p>User ID: <span className="font-mono text-xs">{profile.id}</span></p>
            <p>Member since: {new Date(profile.created_at).toLocaleDateString()}</p>
            {profile.is_umpire && (
              <p className="text-blue-600 font-medium">✓ Umpire Account</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
