import React from 'react';
import { 
  CheckCircle2, 
  AlertCircle, 
  Building2, 
  ArrowRight, 
  X,
  Sparkles,
  User,
  MapPin,
  Phone,
  Mail
} from 'lucide-react';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

export function ProfileSetupSuccessPopup({ profile, onClose, onViewProfile }) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-300">
        {/* Success Header */}
        <div className="bg-gradient-to-br from-emerald-500 to-teal-600 p-8 text-center relative overflow-hidden">
          <div className="absolute inset-0 opacity-20">
            <div className="absolute top-4 left-8 w-2 h-2 bg-white rounded-full animate-ping" />
            <div className="absolute top-12 right-12 w-3 h-3 bg-white rounded-full animate-pulse" />
            <div className="absolute bottom-8 left-16 w-2 h-2 bg-white rounded-full animate-ping delay-500" />
          </div>
          <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
            <CheckCircle2 className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Profile Complete!</h2>
          <p className="text-white/80 text-sm">Your library profile is 100% set up</p>
        </div>

        {/* Profile Summary */}
        <div className="p-6">
          <div className="bg-gray-50 rounded-xl p-4 mb-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
                <Building2 className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">{profile?.libraryName || 'Your Library'}</h3>
                <p className="text-sm text-gray-500">{profile?.city}, {profile?.state}</p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex items-center gap-2 text-gray-600">
                <User className="w-4 h-4 text-gray-400" />
                <span>{profile?.ownerName}</span>
              </div>
              <div className="flex items-center gap-2 text-gray-600">
                <Phone className="w-4 h-4 text-gray-400" />
                <span>{profile?.ownerPhone}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 rounded-lg p-3 mb-6">
            <Sparkles className="w-5 h-5" />
            <span className="text-sm font-medium">You're all set to manage your library!</span>
          </div>

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 h-11 rounded-xl"
              onClick={onClose}
            >
              Continue to Dashboard
            </Button>
            <Button
              className="flex-1 h-11 rounded-xl bg-emerald-500 hover:bg-emerald-600"
              onClick={onViewProfile}
            >
              View Profile
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfileSetupIncompletePopup({ profile, completionPercentage, missingFields, onClose, onSetupNow }) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-300">
        {/* Warning Header */}
        <div className="bg-gradient-to-br from-amber-500 to-orange-500 p-8 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/70 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
            <AlertCircle className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Complete Your Profile</h2>
          <p className="text-white/80 text-sm">Your library profile is {completionPercentage}% complete</p>
        </div>

        {/* Progress Ring */}
        <div className="p-6">
          <div className="flex items-center justify-center mb-6">
            <div className="relative w-32 h-32">
              <svg className="w-32 h-32 transform -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  stroke="#f3f4f6"
                  strokeWidth="8"
                  fill="none"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  stroke="#f59e0b"
                  strokeWidth="8"
                  fill="none"
                  strokeDasharray={`${completionPercentage * 3.52} 352`}
                  strokeLinecap="round"
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold text-gray-900">{completionPercentage}%</span>
                <span className="text-xs text-gray-500">Complete</span>
              </div>
            </div>
          </div>

          {/* Missing Fields */}
          {missingFields && missingFields.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
              <h4 className="text-sm font-semibold text-amber-800 mb-2">Missing Information:</h4>
              <ul className="space-y-1">
                {missingFields.slice(0, 4).map((field, index) => (
                  <li key={index} className="text-sm text-amber-700 flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                    {field}
                  </li>
                ))}
                {missingFields.length > 4 && (
                  <li className="text-sm text-amber-600 italic">
                    +{missingFields.length - 4} more fields
                  </li>
                )}
              </ul>
            </div>
          )}

          <p className="text-gray-600 text-sm text-center mb-6">
            Complete your library profile to unlock all features and provide better service to your students.
          </p>

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 h-11 rounded-xl"
              onClick={onClose}
            >
              Later
            </Button>
            <Button
              className="flex-1 h-11 rounded-xl bg-amber-500 hover:bg-amber-600 text-white"
              onClick={onSetupNow}
            >
              Complete Setup <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function NoProfilePopup({ onClose, onSetupNow }) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-300">
        {/* Header */}
        <div className="bg-gradient-to-br from-blue-500 to-indigo-600 p-8 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/70 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
            <Building2 className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Welcome to LibManager!</h2>
          <p className="text-white/80 text-sm">Let's set up your library profile</p>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="space-y-3 mb-6">
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <User className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">Owner Details</p>
                <p className="text-xs text-gray-500">Your personal information</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                <Building2 className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">Library Information</p>
                <p className="text-xs text-gray-500">Name, seats, and details</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                <MapPin className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">Location & Contact</p>
                <p className="text-xs text-gray-500">Address and social links</p>
              </div>
            </div>
          </div>

          <p className="text-gray-500 text-sm text-center mb-6">
            Setting up your profile takes just 2 minutes and helps you manage your library better.
          </p>

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 h-11 rounded-xl"
              onClick={onClose}
            >
              Skip for Now
            </Button>
            <Button
              className="flex-1 h-11 rounded-xl bg-blue-500 hover:bg-blue-600 text-white"
              onClick={onSetupNow}
            >
              Start Setup <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
