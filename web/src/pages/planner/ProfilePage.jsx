import { Bell, Check, ImagePlus, Save, Trash2, Volume2, VolumeX } from 'lucide-react'
import { useState } from 'react'
import { authApi } from '../../api/endpoints'
import { AVATAR_CATALOG, StudentAvatar } from '../../components/illustrations/Avatars'
import Layout from '../../components/Layout'
import { playAlarmToneOnce, unlockAlarmAudio } from '../../components/planner/alarmAudio'
import { EDUCATION_TRACKS } from '../../components/planner/dateUtils'
import { useAuth } from '../../context/AuthContext'

export default function ProfilePage() {
  const { user, setUserState } = useAuth()

  const [form, setForm] = useState({
    name: user?.name || '',
    education_level: user?.education_level || EDUCATION_TRACKS[0],
    course_goal: user?.course_goal || '',
    bio_motto: user?.bio_motto || '',
    preferred_language: user?.preferred_language || 'en',
  })

  const [alarmPrefs, setAlarmPrefs] = useState({
    alarm_muted: Boolean(user?.alarm_prefs?.alarm_muted),
    alarm_tone: user?.alarm_prefs?.alarm_tone || 'chime',
    alarm_volume: Number(user?.alarm_prefs?.alarm_volume ?? 0.7),
    default_session_minutes: Number(user?.alarm_prefs?.default_session_minutes ?? 45),
  })

  const [notifPerm, setNotifPerm] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  )
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setToast('')
    try {
      const res = await authApi.updateProfile({
        ...form,
        alarm_prefs: alarmPrefs,
      })
      if (res.user) setUserState?.(res.user)
      setToast('Profile, learning track, and alarm preferences saved!')
    } catch (err) {
      setError(err.message || 'Could not update profile.')
    } finally {
      setSaving(false)
    }
  }

  const handleSelectPresetAvatar = async (avatarId) => {
    setError('')
    setToast('')
    try {
      const res = await authApi.updateProfile({ avatar_id: avatarId, clear_custom_avatar: true })
      if (res.user) setUserState?.(res.user)
      setToast('Preset avatar updated!')
    } catch (err) {
      setError(err.message || 'Could not change avatar.')
    }
  }

  const handleUploadFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    setError('')
    setToast('')
    try {
      const res = await authApi.uploadAvatarFile(file)
      if (res.user) setUserState?.(res.user)
      setToast('Custom avatar image uploaded!')
    } catch (err) {
      setError(err.message || 'Could not upload avatar image.')
    } finally {
      setUploading(false)
    }
  }

  const handleClearCustomAvatar = async () => {
    setError('')
    try {
      const res = await authApi.updateProfile({
        avatar_id: user?.avatar_id || 'scholar_owl',
        clear_custom_avatar: true,
      })
      if (res.user) setUserState?.(res.user)
      setToast('Switched back to preset avatar.')
    } catch (err) {
      setError(err.message || 'Could not remove custom image.')
    }
  }

  const requestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    const res = await Notification.requestPermission()
    setNotifPerm(res)
  }

  const previewSound = () => {
    unlockAlarmAudio()
    playAlarmToneOnce(alarmPrefs.alarm_tone, alarmPrefs.alarm_volume)
  }

  return (
    <Layout title="Student Profile & Preferences">
      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}
      {toast ? (
        <div className="alert alert-success" role="status">
          {toast}
        </div>
      ) : null}

      <div className="grid-asymmetric">
        {/* Profile Identity & Education Track Form */}
        <section className="card">
          <div className="section-header">
            <h2>Identity &amp; Study Track</h2>
            <span className="badge badge-primary">{form.education_level}</span>
          </div>

          <form className="form-stack" onSubmit={handleSaveProfile}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="prof-name">Display Name</label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="prof-track">Education Level / Track</label>
                <select
                  id="prof-track"
                  value={form.education_level}
                  onChange={(e) => setForm((f) => ({ ...f, education_level: e.target.value }))}
                >
                  {EDUCATION_TRACKS.map((track) => (
                    <option key={track} value={track}>
                      {track}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="prof-goal">Course / Stream / Goal (optional)</label>
                <input
                  id="prof-goal"
                  type="text"
                  placeholder="e.g., B.Sc Computer Science, Class 12 Bio, GATE 2027"
                  value={form.course_goal}
                  onChange={(e) => setForm((f) => ({ ...f, course_goal: e.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="prof-lang">Interface Language</label>
                <select
                  id="prof-lang"
                  value={form.preferred_language}
                  onChange={(e) => setForm((f) => ({ ...f, preferred_language: e.target.value }))}
                >
                  <option value="en">English</option>
                  <option value="ta">தமிழ் (Tamil)</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="prof-bio">Bio / Study Motto</label>
              <textarea
                id="prof-bio"
                rows={2}
                placeholder="Share a reminder or motto that keeps you focused..."
                value={form.bio_motto}
                onChange={(e) => setForm((f) => ({ ...f, bio_motto: e.target.value }))}
              />
            </div>

            <hr style={{ border: 0, borderBlockStart: '1px solid var(--border)', marginBlock: '0.25rem' }} />

            <h3 style={{ fontSize: '1.05rem', margin: 0 }}>Syllabus Time-Limit Alarm Settings</h3>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="prof-tone">Alarm Tone</label>
                <select
                  id="prof-tone"
                  value={alarmPrefs.alarm_tone}
                  onChange={(e) => setAlarmPrefs((p) => ({ ...p, alarm_tone: e.target.value }))}
                >
                  <option value="chime">Gentle Chime</option>
                  <option value="bell">Soft Study Bell</option>
                  <option value="pulse">Calm Triple Pulse</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="prof-default-mins">Default Chapter Session (minutes)</label>
                <input
                  id="prof-default-mins"
                  type="number"
                  min={5}
                  max={240}
                  value={alarmPrefs.default_session_minutes}
                  onChange={(e) =>
                    setAlarmPrefs((p) => ({ ...p, default_session_minutes: Number(e.target.value) || 45 }))
                  }
                />
              </div>
            </div>

            <div className="flex-between" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <label className="radio-option">
                <input
                  type="checkbox"
                  checked={alarmPrefs.alarm_muted}
                  onChange={(e) => setAlarmPrefs((p) => ({ ...p, alarm_muted: e.target.checked }))}
                />
                {alarmPrefs.alarm_muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
                <span>Mute audio alarm sound</span>
              </label>

              <div className="flex-row" style={{ flex: '1 1 180px', maxInlineSize: '260px' }}>
                <label htmlFor="prof-vol" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                  Volume
                </label>
                <input
                  id="prof-vol"
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.1"
                  value={alarmPrefs.alarm_volume}
                  onChange={(e) =>
                    setAlarmPrefs((p) => ({ ...p, alarm_volume: Number(e.target.value) }))
                  }
                />
              </div>

              <button type="button" className="btn btn-secondary btn-sm" onClick={previewSound}>
                <Volume2 size={15} aria-hidden="true" />
                <span>Test Sound</span>
              </button>
            </div>

            <div className="flex-between" style={{ padding: '0.75rem', background: 'var(--surface-subtle)', borderRadius: '12px' }}>
              <div className="flex-row">
                <Bell size={16} style={{ color: 'var(--navy)' }} aria-hidden="true" />
                <span style={{ fontSize: '0.86rem' }}>
                  Browser Notifications:{' '}
                  <strong>
                    {notifPerm === 'granted'
                      ? 'Enabled'
                      : notifPerm === 'denied'
                        ? 'Blocked in browser settings'
                        : notifPerm === 'unsupported'
                          ? 'Unsupported'
                          : 'Not yet enabled'}
                  </strong>
                </span>
              </div>
              {notifPerm === 'default' ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={requestNotifPermission}>
                  Enable Notifications
                </button>
              ) : null}
            </div>

            <div className="flex-row">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={16} aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Save Profile & Alarm Preferences'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Avatar Picker & Custom Image Upload */}
        <section className="card">
          <div className="section-header">
            <h2>Avatar Studio</h2>
            <span className="badge badge-sage">{user?.avatar_data_url ? 'Custom Photo' : 'Preset Avatar'}</span>
          </div>

          <div className="avatar-preview-hero">
            <StudentAvatar
              avatarId={user?.avatar_id}
              avatarDataUrl={user?.avatar_data_url}
              size={84}
              alt={user?.name}
            />
            <div style={{ minInlineSize: 0 }}>
              <strong style={{ fontSize: '1.08rem', color: 'var(--text-strong)' }}>{user?.name}</strong>
              <p className="muted-caption" style={{ margin: '0.2rem 0 0' }}>
                {user?.course_goal || user?.education_level}
              </p>
              {user?.bio_motto ? (
                <p className="muted-caption" style={{ margin: '0.25rem 0 0', fontStyle: 'italic' }}>
                  &ldquo;{user.bio_motto}&rdquo;
                </p>
              ) : null}
            </div>
          </div>

          <div className="form-stack" style={{ marginBlockEnd: '1.25rem' }}>
            <div className="flex-row">
              <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
                <ImagePlus size={15} aria-hidden="true" />
                <span>{uploading ? 'Uploading...' : 'Upload JPG / PNG Photo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="visually-hidden"
                  onChange={handleUploadFile}
                  disabled={uploading}
                />
              </label>

              {user?.avatar_data_url ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleClearCustomAvatar}>
                  <Trash2 size={14} aria-hidden="true" />
                  <span>Use Preset Instead</span>
                </button>
              ) : null}
            </div>
            <span className="muted-caption">Max 1.5 MB · JPG, PNG, or WebP stored in your student profile.</span>
          </div>

          <strong style={{ display: 'block', fontSize: '0.88rem', marginBlockEnd: '0.65rem' }}>
            Or Choose a Built-in Avatar
          </strong>
          <div className="avatar-grid">
            {Object.entries(AVATAR_CATALOG).map(([id, meta]) => {
              const selected = !user?.avatar_data_url && user?.avatar_id === id
              return (
                <button
                  key={id}
                  type="button"
                  className={`avatar-option ${selected ? 'selected' : ''}`}
                  onClick={() => handleSelectPresetAvatar(id)}
                >
                  <StudentAvatar avatarId={id} size={48} />
                  <span>{meta.labelEn}</span>
                  {selected ? (
                    <span className="badge badge-sage" style={{ fontSize: '0.7rem' }}>
                      <Check size={11} aria-hidden="true" /> Active
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </Layout>
  )
}
