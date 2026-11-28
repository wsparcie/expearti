import { useState, useEffect } from 'react'
import { useAuth } from '@/components/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  notificationApi
  
} from '@/lib/api'
import type {NotificationSettings} from '@/lib/api';
import {
  User,
  Mail,
  Shield,
  CalendarDays,
  Save,
  Lock,
  Check,
  AlertCircle,
  Bell,
} from 'lucide-react'

export default function ProfilePage() {
  const { user, updateUser, changePassword } = useAuth()

  const [profileForm, setProfileForm] = useState({
    username: '',
    note: '',
  })
  const [profileStatus, setProfileStatus] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle')
  const [profileError, setProfileError] = useState('')

  const [passwordForm, setPasswordForm] = useState({
    current: '',
    next: '',
    confirm: '',
  })
  const [passwordStatus, setPasswordStatus] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle')
  const [passwordError, setPasswordError] = useState('')

  const [notifications, setNotifications] =
    useState<NotificationSettings | null>(null)
  const [notificationStatus, setNotificationStatus] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle')

  useEffect(() => {
    notificationApi
      .get()
      .then((settings) => { setNotifications(settings); })
      .catch(() => {})
  }, [])

  const toggleNotification = async (key: keyof NotificationSettings) => {
    if (!notifications) {return}
    const next = { ...notifications, [key]: !notifications[key] }
    setNotifications(next)
    setNotificationStatus('saving')
    try {
      await notificationApi.update({ [key]: next[key] })
      setNotificationStatus('saved')
    } catch {
      setNotificationStatus('error')
      setNotifications(notifications)
    }
  }

  // Populate form from user once loaded
  useEffect(() => {
    if (user) {
      setProfileForm({
        username: user.username ?? '',
        note: user.note ?? '',
      })
    }
  }, [user])

  const handleProfileSave = async () => {
    setProfileStatus('saving')
    setProfileError('')
    try {
      await updateUser({
        username: profileForm.username || undefined,
        note: profileForm.note || undefined,
      })
      setProfileStatus('saved')
      setTimeout(() => { setProfileStatus('idle'); }, 2500)
    } catch (error) {
      setProfileStatus('error')
      setProfileError(error instanceof Error ? error.message : 'Update failed')
    }
  }

  const handlePasswordChange = async () => {
    setPasswordError('')
    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordError('New passwords do not match.')
      return
    }
    if (passwordForm.next.length < 8) {
      setPasswordError('New password must be at least 8 characters.')
      return
    }
    setPasswordStatus('saving')
    try {
      await changePassword(passwordForm.current, passwordForm.next)
      setPasswordStatus('saved')
      setPasswordForm({ current: '', next: '', confirm: '' })
      setTimeout(() => { setPasswordStatus('idle'); }, 2500)
    } catch (error) {
      setPasswordStatus('error')
      setPasswordError(
        error instanceof Error ? error.message : 'Password change failed',
      )
    }
  }

  if (!user) {return null}

  const initials = (user.username ?? user.email).charAt(0).toUpperCase()

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Avatar + name */}
      <div className="flex items-center space-x-4">
        <div className="h-16 w-16 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
          <span className="text-2xl font-bold text-indigo-600">{initials}</span>
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {user.username ?? 'Profile'}
          </h1>
          <p className="text-gray-500 text-sm">{user.email}</p>
        </div>
      </div>

      {/* Read-only account info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account Information</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-gray-500 flex items-center gap-1.5 mb-0.5">
              <Mail className="h-3.5 w-3.5" /> Email
            </p>
            <p className="font-medium text-gray-900 break-all">{user.email}</p>
          </div>
          <div>
            <p className="text-gray-500 flex items-center gap-1.5 mb-0.5">
              <Shield className="h-3.5 w-3.5" /> Role
            </p>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                user.role === 'ADMIN'
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-gray-100 text-gray-700'
              }`}
            >
              {user.role}
            </span>
          </div>
          <div>
            <p className="text-gray-500 flex items-center gap-1.5 mb-0.5">
              <CalendarDays className="h-3.5 w-3.5" /> Member since
            </p>
            <p className="font-medium text-gray-900">
              {new Date(user.createdAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Edit profile */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4" /> Edit Profile
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Username
            </label>
            <Input
              value={profileForm.username}
              onChange={(e) =>
                { setProfileForm({ ...profileForm, username: e.target.value }); }
              }
              placeholder="Enter username"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Bio / Note
            </label>
            <textarea
              className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              rows={3}
              value={profileForm.note}
              onChange={(e) =>
                { setProfileForm({ ...profileForm, note: e.target.value }); }
              }
              placeholder="A short bio or note about yourself…"
            />
          </div>

          {profileStatus === 'error' && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {profileError}
            </div>
          )}

          <Button
            onClick={handleProfileSave}
            disabled={profileStatus === 'saving'}
          >
            {profileStatus === 'saved' ? (
              <>
                <Check className="h-4 w-4 mr-2" /> Saved!
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                {profileStatus === 'saving' ? 'Saving…' : 'Save Changes'}
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Change password */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="h-4 w-4" /> Change Password
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Current Password
            </label>
            <Input
              type="password"
              value={passwordForm.current}
              onChange={(e) =>
                { setPasswordForm({ ...passwordForm, current: e.target.value }); }
              }
              placeholder="Enter current password"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              New Password
            </label>
            <Input
              type="password"
              value={passwordForm.next}
              onChange={(e) =>
                { setPasswordForm({ ...passwordForm, next: e.target.value }); }
              }
              placeholder="At least 8 characters"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Confirm New Password
            </label>
            <Input
              type="password"
              value={passwordForm.confirm}
              onChange={(e) =>
                { setPasswordForm({ ...passwordForm, confirm: e.target.value }); }
              }
              placeholder="Repeat new password"
            />
          </div>

          {(passwordStatus === 'error' || passwordError) ? <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {passwordError}
            </div> : null}

          <Button
            variant="outline"
            onClick={handlePasswordChange}
            disabled={
              passwordStatus === 'saving' ||
              !passwordForm.current ||
              !passwordForm.next ||
              !passwordForm.confirm
            }
          >
            {passwordStatus === 'saved' ? (
              <>
                <Check className="h-4 w-4 mr-2 text-green-600" /> Password
                Updated!
              </>
            ) : passwordStatus === 'saving' ? (
              'Updating…'
            ) : (
              'Update Password'
            )}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="h-4 w-4" /> Email Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {notifications ? (
            <>
              {[
                {
                  key: 'notifySettlement' as const,
                  label: 'Trip settlement summaries',
                },
                {
                  key: 'notifyInvitations' as const,
                  label: 'Trip invitations',
                },
                {
                  key: 'notifyNewExpenses' as const,
                  label: 'New expenses',
                },
              ].map(({ key, label }) => (
                <label
                  key={key}
                  className="flex items-center justify-between gap-3 text-sm text-gray-700"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={notifications[key]}
                    onChange={() => {
                      void toggleNotification(key)
                    }}
                  />
                </label>
              ))}
              {notificationStatus === 'error' && (
                <p className="text-sm text-red-600">
                  Could not save your preferences.
                </p>
              )}
              {notificationStatus === 'saved' && (
                <p className="text-sm text-green-600">Preferences saved.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-gray-500">Loading…</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
