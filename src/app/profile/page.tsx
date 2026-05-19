/**
 * User Profile Page
 * 
 * Displays and allows editing of user profile information.
 * Includes verification status tracking and profile statistics.
 * 
 * Validates: Requirements 1.4, 8.4
 */

'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import ProfileManager from '@/components/profile/ProfileManager';

export default function ProfilePage() {
  const { user, loading } = useAuth();
  const [redirecting, setRedirecting] = useState(false);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!loading && !user && !redirecting) {
      setRedirecting(true);
      window.location.href = '/login';
    }
  }, [user, loading, redirecting]);

  if (loading || redirecting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4">
        <ProfileManager showVerificationStatus={true} />
      </div>
    </div>
  );
}
