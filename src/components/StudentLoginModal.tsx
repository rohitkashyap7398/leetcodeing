import { useEffect, useRef, useState } from 'react';
import { Camera, LogOut, Mail, Phone, RefreshCw, Trash2, X } from 'lucide-react';
import type { StudentProfile } from '../types/dsa';

interface StudentLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeAccountKey: string;
  initialProfile: StudentProfile;
  isSubmitting: boolean;
  onSubmitStudentLogin: (profile: StudentProfile) => Promise<void>;
  onSignOut: () => Promise<void>;
}

function normalizePhoneDisplay(input: string): string {
  const cleaned = input.trim().replace(/[\s\-()]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
  if (/^\d{10}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  if (/^\d{11,15}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return cleaned;
}

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read photo file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processing unavailable.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function StudentLoginModal({
  isOpen,
  onClose,
  activeAccountKey,
  initialProfile,
  isSubmitting,
  onSubmitStudentLogin,
  onSignOut,
}: StudentLoginModalProps) {
  const [studentName, setStudentName] = useState(initialProfile.studentName);
  const [collegeName, setCollegeName] = useState(initialProfile.collegeName);
  const [phoneNumber, setPhoneNumber] = useState(initialProfile.phoneNumber);
  const [email, setEmail] = useState(initialProfile.email);
  const [photoDataUrl, setPhotoDataUrl] = useState(initialProfile.photoDataUrl);
  const [formError, setFormError] = useState('');

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setStudentName(initialProfile.studentName || '');
      setCollegeName(initialProfile.collegeName || '');
      setPhoneNumber(initialProfile.phoneNumber || '');
      setEmail(initialProfile.email || '');
      setPhotoDataUrl(initialProfile.photoDataUrl || '');
      setFormError('');
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialProfile]);

  if (!isOpen) return null;

  const isLoggedIn = Boolean(activeAccountKey);
  const normalizedPhone = normalizePhoneDisplay(phoneNumber);
  const currentSavedPhone = normalizePhoneDisplay(initialProfile.phoneNumber);
  const isSwitchingToNewNumber =
    isLoggedIn &&
    Boolean(normalizedPhone) &&
    normalizedPhone !== currentSavedPhone;

  const handleUseNewNumber = () => {
    setStudentName('');
    setCollegeName('');
    setPhoneNumber('');
    setEmail('');
    setPhotoDataUrl('');
    setFormError('');
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setPhotoDataUrl(dataUrl);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to load photo.'
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = studentName.trim();
    const cleanCollege = collegeName.trim();
    const cleanPhone = normalizePhoneDisplay(phoneNumber);
    const cleanEmail = email.trim();

    if (!cleanName) {
      setFormError('Please enter your student name.');
      return;
    }
    if (!cleanCollege) {
      setFormError('Please enter your college name.');
      return;
    }
    const digits = cleanPhone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Please enter your valid Gmail address.');
      return;
    }

    try {
      await onSubmitStudentLogin({
        studentName: cleanName,
        collegeName: cleanCollege,
        phoneNumber: cleanPhone,
        phoneVerified: false,
        email: cleanEmail,
        photoDataUrl,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save student login.'
      );
    }
  };

  const initial = (studentName.trim() || email.trim() || 'S')
    .charAt(0)
    .toUpperCase();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-login-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white/80 dark:bg-[#071316]/85 backdrop-blur-2xl border border-slate-200/70 dark:border-white/15 rounded-2xl shadow-2xl grid grid-cols-1 md:grid-cols-[270px_1fr] overflow-hidden">
        {/* Left/Top visual coder girl showcase */}
        <div className="relative h-44 md:h-auto min-h-[176px] md:min-h-full bg-slate-900 overflow-hidden shrink-0">
          <img
            src="/assets/aistudio/image_df219e1b.png"
            alt="Student coding at computer"
            className="w-full h-full object-cover object-[center_26%] md:object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent"
          />
          <div className="absolute inset-x-0 bottom-0 p-4 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-orange-300">
              DSA Doubt
            </div>
            <div className="text-sm font-bold leading-snug mt-0.5">
              Focus, Code &amp; Solve
            </div>
            <p className="text-[11px] text-slate-200/90 mt-0.5 leading-snug">
              TheCodeSpark Technologies Private Limited
            </p>
          </div>
        </div>

        {/* Right column: header + form */}
        <div className="flex flex-col min-w-0">
          <div className="px-6 py-4 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex items-center justify-center bg-white/95 rounded-lg px-2 py-1 border border-slate-200/80 shadow-xs shrink-0">
                <img
                  src="/assets/aistudio/tcs_logo_cropped-removebg-preview_8334b4c5.png"
                  alt="TheCodeSpark Technologies Private Limited"
                  className="h-7 w-auto object-contain"
                />
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400 truncate">
                  TheCodeSpark Technologies Private Limited
                </div>
                <h2
                  id="student-login-title"
                  className="text-base font-bold text-slate-900 dark:text-slate-100"
                >
                  Student Login & Profile
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Same number loads your solved questions · New number opens a fresh display
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close login modal"
              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white rounded-lg hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {isLoggedIn && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-white/55 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 rounded-xl text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                Active number:{' '}
                <strong className="font-mono text-slate-900 dark:text-slate-100">
                  {initialProfile.phoneNumber}
                </strong>
              </span>
              <button
                type="button"
                onClick={handleUseNewNumber}
                className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-orange-300 hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Use New Number
              </button>
            </div>
          )}

          {/* Student Photo Upload */}
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16 rounded-full bg-white/60 dark:bg-white/10 border border-slate-200/70 dark:border-white/15 flex items-center justify-center overflow-hidden shrink-0">
              {photoDataUrl ? (
                <img
                  src={photoDataUrl}
                  alt="Student preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-lg font-bold text-slate-600 dark:text-slate-200">
                  {initial}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Student Photo
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/60 dark:bg-white/10 border border-slate-200/70 dark:border-white/15 rounded-lg hover:bg-white/80 dark:hover:bg-white/15 cursor-pointer transition-colors">
                  <Camera className="w-3.5 h-3.5" />
                  {photoDataUrl ? 'Change Photo' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    className="sr-only"
                  />
                </label>
                {photoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="student-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Student Name
              </label>
              <input
                id="student-name"
                type="text"
                required
                maxLength={100}
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                className="w-full px-3 py-2 text-sm bg-white/55 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600 dark:focus:border-orange-400/70"
              />
            </div>

            <div>
              <label
                htmlFor="college-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                College Name
              </label>
              <input
                id="college-name"
                type="text"
                required
                maxLength={160}
                value={collegeName}
                onChange={(e) => setCollegeName(e.target.value)}
                placeholder="e.g. NIT Patna / IIT Delhi"
                className="w-full px-3 py-2 text-sm bg-white/55 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600 dark:focus:border-orange-400/70"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="student-phone"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Mobile Number
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="student-phone"
                type="tel"
                required
                maxLength={24}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="9876543210"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white/55 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600 dark:focus:border-orange-400/70"
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-300 mt-1">
              {isSwitchingToNewNumber
                ? 'Submitting this new mobile number will open a fresh workspace for it.'
                : 'Your questions and stars are saved under this mobile number.'}
            </p>
          </div>

          <div>
            <label
              htmlFor="student-gmail"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Gmail Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="student-gmail"
                type="email"
                required
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="yourname@gmail.com"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white/55 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600 dark:focus:border-orange-400/70"
              />
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="text-xs text-rose-700 dark:text-rose-200 bg-rose-50/80 dark:bg-rose-950/60 border border-rose-200/70 dark:border-rose-500/30 rounded-lg p-3"
            >
              {formError}
            </div>
          )}

          <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            {isLoggedIn ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-500/15 rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <span className="text-[11px] text-slate-500 dark:text-slate-300">
                No OTP needed — submit directly
              </span>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/60 dark:bg-white/10 border border-slate-200/70 dark:border-white/15 rounded-lg hover:bg-white/80 dark:hover:bg-white/15 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                {isSubmitting
                  ? 'Saving...'
                  : isLoggedIn && !isSwitchingToNewNumber
                  ? 'Save Profile'
                  : 'Submit & Login'}
              </button>
            </div>
          </div>
          </form>
        </div>
      </div>
    </div>
  );
}
