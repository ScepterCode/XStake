'use client';

import { useState, useEffect } from 'react';
import {
  isPushNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  getPushSubscription,
  showLocalNotification,
} from '@/lib/pwa/push-notifications';

export function NotificationSettings() {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Check if notifications are supported
    setIsSupported(isPushNotificationSupported());
    setPermission(getNotificationPermission());

    // Check if already subscribed
    checkSubscription();
  }, []);

  const checkSubscription = async () => {
    const subscription = await getPushSubscription();
    setIsSubscribed(!!subscription);
  };

  const handleEnableNotifications = async () => {
    setIsLoading(true);

    try {
      // Request permission
      const newPermission = await requestNotificationPermission();
      setPermission(newPermission);

      if (newPermission !== 'granted') {
        alert('Please allow notifications in your browser settings');
        return;
      }

      // TODO: Replace with your actual VAPID public key
      // Generate VAPID keys: npx web-push generate-vapid-keys
      const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';

      if (!VAPID_PUBLIC_KEY) {
        console.warn('VAPID public key not configured');
        // For now, just show a test notification
        await showLocalNotification('Notifications Enabled', {
          body: 'You will now receive notifications from XStake',
          icon: '/icon.svg',
        });
        setIsSubscribed(true);
        return;
      }

      // Subscribe to push notifications
      const subscription = await subscribeToPushNotifications(VAPID_PUBLIC_KEY);

      if (subscription) {
        // TODO: Send subscription to your backend
        // await fetch('/api/notifications/subscribe', {
        //   method: 'POST',
        //   headers: { 'Content-Type': 'application/json' },
        //   body: JSON.stringify(subscription),
        // });

        setIsSubscribed(true);

        // Show test notification
        await showLocalNotification('Notifications Enabled', {
          body: 'You will now receive notifications from XStake',
          icon: '/icon.svg',
        });
      }
    } catch (error) {
      console.error('Failed to enable notifications:', error);
      alert('Failed to enable notifications. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisableNotifications = async () => {
    setIsLoading(true);

    try {
      const success = await unsubscribeFromPushNotifications();

      if (success) {
        // TODO: Remove subscription from your backend
        // await fetch('/api/notifications/unsubscribe', {
        //   method: 'POST',
        // });

        setIsSubscribed(false);
      }
    } catch (error) {
      console.error('Failed to disable notifications:', error);
      alert('Failed to disable notifications. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestNotification = async () => {
    await showLocalNotification('Test Notification', {
      body: 'This is a test notification from XStake',
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag: 'test',
      requireInteraction: false,
    });
  };

  if (!isSupported) {
    return (
      <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div>
            <h3 className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
              Notifications Not Supported
            </h3>
            <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-1">
              Your browser doesn't support push notifications. Please use a modern browser like Chrome, Firefox, or Safari.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Status */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium text-gray-900 dark:text-white">
            Push Notifications
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {isSubscribed
              ? 'You will receive notifications about your bets'
              : 'Get notified about bet updates, resolutions, and more'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {permission === 'granted' && isSubscribed && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
              Enabled
            </span>
          )}
          {permission === 'denied' && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
              Blocked
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        {!isSubscribed ? (
          <button
            onClick={handleEnableNotifications}
            disabled={isLoading || permission === 'denied'}
            className="px-4 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-medium rounded-md transition-colors"
          >
            {isLoading ? 'Enabling...' : 'Enable Notifications'}
          </button>
        ) : (
          <>
            <button
              onClick={handleTestNotification}
              className="px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium rounded-md transition-colors"
            >
              Test Notification
            </button>
            <button
              onClick={handleDisableNotifications}
              disabled={isLoading}
              className="px-4 py-2 bg-red-500 hover:bg-red-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-medium rounded-md transition-colors"
            >
              {isLoading ? 'Disabling...' : 'Disable'}
            </button>
          </>
        )}
      </div>

      {/* Permission denied help */}
      {permission === 'denied' && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-red-600 dark:text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h4 className="text-sm font-medium text-red-800 dark:text-red-200">
                Notifications Blocked
              </h4>
              <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                You have blocked notifications for this site. To enable them:
              </p>
              <ol className="text-sm text-red-700 dark:text-red-300 mt-2 ml-4 list-decimal space-y-1">
                <li>Click the lock icon in your browser's address bar</li>
                <li>Find "Notifications" in the permissions list</li>
                <li>Change the setting to "Allow"</li>
                <li>Refresh this page</li>
              </ol>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
