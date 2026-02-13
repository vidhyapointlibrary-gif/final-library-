import React, { useState, useRef, useEffect } from 'react';
import { 
  User,
  Building2,
  Mail,
  Phone,
  MapPin,
  Clock,
  Calendar,
  Camera,
  Edit3,
  Save,
  Shield,
  CreditCard,
  Users,
  Armchair,
  Award,
  Globe,
  FileText,
  CheckCircle,
  AlertCircle,
  Upload,
  X,
  Loader2
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { cn } from '../../lib/utils';
import { libraryProfileAPI, timeSlotSettingsAPI, seatAPI, seatAssignmentAPI } from '../../services/api';

// Helper to format time for display
const formatTimeDisplay = (time24) => {
  if (!time24) return '';
  const [h, m] = time24.split(':').map(Number);
  if (isNaN(h)) return time24;
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const ampm = h < 12 ? 'AM' : 'PM';
  return `${hour12}:${(m || 0).toString().padStart(2, '0')} ${ampm}`;
};

// Default data for new profiles
const defaultData = {
  ownerName: '',
  ownerEmail: '',
  ownerPhone: '',
  ownerAlternatePhone: '',
  ownerDob: '',
  ownerGender: '',
  libraryName: '',
  establishedYear: '',
  registrationNumber: '',
  gstNumber: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  landmark: '',
  totalSeats: 0,
  occupiedSeats: 0,
  openingTime: '6:00 AM',
  closingTime: '11:00 PM',
  workingDays: 'Monday - Sunday',
  plan: 'Free',
  planExpiry: '',
  planStatus: 'Active',
  website: '',
  instagram: '',
  facebook: '',
};

export default function LibraryOwnerProfile() {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(defaultData);
  const [activeTab, setActiveTab] = useState('personal');
  const [photoPreview, setPhotoPreview] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const photoInputRef = useRef(null);
  const logoInputRef = useRef(null);
  
  // Time slot settings data
  const [timeSlotSettings, setTimeSlotSettings] = useState({
    operationalStart: '07:00',
    operationalEnd: '23:00',
    durations: [],
    preferredDuration: 8
  });
  const [seatStats, setSeatStats] = useState({ total: 0, occupied: 0 });

  // Fetch profile data on mount - with retry for auth
  useEffect(() => {
    let retryCount = 0;
    const maxRetries = 3;
    
    const fetchProfile = async () => {
      // Check if token exists before making request
      const token = localStorage.getItem('token');
      if (!token) {
        if (retryCount < maxRetries) {
          retryCount++;
          // Wait and retry - token might not be set yet after login
          setTimeout(fetchProfile, 500);
          return;
        }
        setLoading(false);
        return;
      }
      
      try {
        setLoading(true);
        
        // Fetch library profile
        const profile = await libraryProfileAPI.get();
        if (profile) {
          setFormData({
            ...defaultData,
            ...profile,
            ownerName: profile.ownerName || '',
            ownerEmail: profile.ownerEmail || '',
            ownerPhone: profile.ownerPhone || '',
          });
        }
        
        // Fetch time slot settings
        try {
          const tsSettings = await timeSlotSettingsAPI.get();
          if (tsSettings) {
            setTimeSlotSettings({
              operationalStart: tsSettings.operationalStart || '07:00',
              operationalEnd: tsSettings.operationalEnd || '23:00',
              durations: tsSettings.durations || [],
              preferredDuration: tsSettings.preferredDuration || 8
            });
          }
        } catch (e) {
          console.log('Time slot settings not found, using defaults');
        }
        
        // Fetch seat stats
        try {
          const seats = await seatAPI.getAll();
          const assignments = await seatAssignmentAPI.getAll();
          if (seats) {
            const total = seats.length;
            // Count seats that have at least one active assignment
            const occupiedSeatIds = new Set(
              (assignments || [])
                .filter(a => a.status === 'active')
                .map(a => a.seatId)
            );
            const occupied = occupiedSeatIds.size;
            setSeatStats({ total, occupied });
          }
        } catch (e) {
          console.log('Failed to fetch seat stats');
        }
        
      } catch (error) {
        console.error('Failed to fetch profile:', error);
        // If 401 error, try again after a short delay
        if (error.response?.status === 401 && retryCount < maxRetries) {
          retryCount++;
          setTimeout(fetchProfile, 500);
          return;
        }
        // Use default data if fetch fails
        setFormData(defaultData);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleFileChange = (e, setPreview) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updateData = {
        ownerName: formData.ownerName || formData.name,
        ownerEmail: formData.ownerEmail,
        ownerPhone: formData.ownerPhone,
        ownerAlternatePhone: formData.ownerAlternatePhone,
        ownerDob: formData.ownerDob,
        ownerGender: formData.ownerGender,
        libraryName: formData.libraryName,
        establishedYear: formData.establishedYear,
        registrationNumber: formData.registrationNumber,
        gstNumber: formData.gstNumber,
        address: formData.address,
        city: formData.city,
        state: formData.state,
        pincode: formData.pincode,
        landmark: formData.landmark,
        totalSeats: parseInt(formData.totalSeats) || 0,
        occupiedSeats: parseInt(formData.occupiedSeats) || 0,
        openingTime: formData.openingTime,
        closingTime: formData.closingTime,
        workingDays: formData.workingDays,
        website: formData.website,
        instagram: formData.instagram,
        facebook: formData.facebook,
      };
      
      await libraryProfileAPI.update(updateData);
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to save profile:', error);
      alert('Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const occupancyRate = (seatStats.total || formData.totalSeats) > 0 
    ? Math.round(((seatStats.occupied || formData.occupiedSeats) / (seatStats.total || formData.totalSeats)) * 100) 
    : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 lg:p-8 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          <p className="text-gray-500">Loading profile...</p>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'personal', label: 'Personal Info', icon: User },
    { id: 'library', label: 'Library Details', icon: Building2 },
    { id: 'operations', label: 'Operations', icon: Clock },
    { id: 'subscription', label: 'Subscription', icon: CreditCard },
  ];

  return (
    <div className="min-h-screen bg-gray-50 p-6 lg:p-8">
      {/* Header Banner */}
      <div className="relative bg-gradient-to-r from-orange-500 via-orange-600 to-red-500 rounded-2xl p-8 mb-6 overflow-hidden">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 right-0 w-96 h-96 bg-white rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-white rounded-full translate-y-1/2 -translate-x-1/2" />
        </div>

        <div className="relative flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          {/* Profile Section */}
          <div className="flex items-center gap-6">
            {/* Profile Photo */}
            <div className="relative">
              <div 
                className="w-28 h-28 rounded-2xl bg-white/20 backdrop-blur border-4 border-white/30 overflow-hidden cursor-pointer group"
                onClick={() => isEditing && photoInputRef.current?.click()}
              >
                {photoPreview ? (
                  <img src={photoPreview} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-orange-300 to-orange-400 flex items-center justify-center">
                    <span className="text-4xl font-bold text-white">
                      {(formData.ownerName || formData.name || 'U').split(' ').map(n => n?.[0] || '').join('').toUpperCase() || 'U'}
                    </span>
                  </div>
                )}
                {isEditing && (
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Camera className="w-8 h-8 text-white" />
                  </div>
                )}
              </div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(e, setPhotoPreview)}
              />
              <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-green-500 rounded-xl flex items-center justify-center border-4 border-orange-500">
                <CheckCircle className="w-5 h-5 text-white" />
              </div>
            </div>

            {/* Name & Library */}
            <div className="text-white">
              <h1 className="text-2xl lg:text-3xl font-bold mb-1">{formData.ownerName || formData.name || 'Library Owner'}</h1>
              <p className="text-white/80 flex items-center gap-2">
                <Building2 className="w-4 h-4" />
                {formData.libraryName}
              </p>
              <div className="flex items-center gap-3 mt-3">
                <Badge className="bg-white/20 text-white border-white/30">
                  <Award className="w-3 h-3 mr-1" />
                  {formData.plan} Plan
                </Badge>
                <Badge className="bg-green-500/20 text-green-100 border-green-400/30">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Verified Owner
                </Badge>
              </div>
            </div>
          </div>

          {/* Edit/Save Button */}
          <div className="flex gap-3">
            {isEditing ? (
              <>
                <Button 
                  variant="outline" 
                  className="bg-white/10 border-white/30 text-white hover:bg-white/20"
                  onClick={() => setIsEditing(false)}
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancel
                </Button>
                <Button 
                  className="bg-white text-orange-600 hover:bg-white/90"
                  onClick={handleSave}
                  data-testid="save-profile-btn"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Save Changes
                </Button>
              </>
            ) : (
              <Button 
                className="bg-white text-orange-600 hover:bg-white/90"
                onClick={() => setIsEditing(true)}
                data-testid="edit-profile-btn"
              >
                <Edit3 className="w-4 h-4 mr-2" />
                Edit Profile
              </Button>
            )}
          </div>
        </div>

        {/* Quick Stats */}
        <div className="relative grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
          <div className="bg-white/10 backdrop-blur rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
                <Armchair className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-white/70 text-sm">Total Seats</p>
                <p className="text-white text-xl font-bold">{formData.totalSeats}</p>
              </div>
            </div>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
                <Users className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-white/70 text-sm">Occupied</p>
                <p className="text-white text-xl font-bold">{formData.occupiedSeats}</p>
              </div>
            </div>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
                <Clock className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-white/70 text-sm">Since</p>
                <p className="text-white text-xl font-bold">{formData.establishedYear}</p>
              </div>
            </div>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
                <Award className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-white/70 text-sm">Occupancy</p>
                <p className="text-white text-xl font-bold">{occupancyRate}%</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-white rounded-xl border border-gray-100 p-1 mb-6 inline-flex gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-2 px-5 py-3 rounded-lg font-medium transition-all",
                activeTab === tab.id
                  ? "bg-orange-500 text-white"
                  : "text-gray-600 hover:bg-gray-100"
              )}
              data-testid={`tab-${tab.id}`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Personal Info Tab */}
          {activeTab === 'personal' && (
            <div className="bg-white rounded-2xl border border-gray-100 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-6 flex items-center gap-2">
                <User className="w-5 h-5 text-orange-500" />
                Personal Information
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
                  {isEditing ? (
                    <Input
                      value={formData.ownerName || ''}
                      onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                      className="h-11"
                    />
                  ) : (
                    <p className="text-gray-900 font-medium py-2">{formData.ownerName || 'Not set'}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                  {isEditing ? (
                    <Input
                      type="email"
                      value={formData.ownerEmail || ''}
                      onChange={(e) => setFormData({ ...formData, ownerEmail: e.target.value })}
                      className="h-11"
                    />
                  ) : (
                    <p className="text-gray-900 font-medium py-2 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-gray-400" />
                      {formData.ownerEmail || 'Not set'}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                  {isEditing ? (
                    <Input
                      value={formData.ownerPhone || ''}
                      onChange={(e) => setFormData({ ...formData, ownerPhone: e.target.value })}
                      className="h-11"
                    />
                  ) : (
                    <p className="text-gray-900 font-medium py-2 flex items-center gap-2">
                      <Phone className="w-4 h-4 text-gray-400" />
                      {formData.ownerPhone || 'Not set'}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Alternate Phone</label>
                  {isEditing ? (
                    <Input
                      value={formData.ownerAlternatePhone || ''}
                      onChange={(e) => setFormData({ ...formData, ownerAlternatePhone: e.target.value })}
                      className="h-11"
                    />
                  ) : (
                    <p className="text-gray-900 font-medium py-2 flex items-center gap-2">
                      <Phone className="w-4 h-4 text-gray-400" />
                      {formData.ownerAlternatePhone || 'Not set'}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Date of Birth</label>
                  {isEditing ? (
                    <Input
                      type="date"
                      value={formData.dateOfBirth}
                      onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                      className="h-11"
                    />
                  ) : (
                    <p className="text-gray-900 font-medium py-2 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      {new Date(formData.dateOfBirth).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Gender</label>
                  {isEditing ? (
                    <Select value={formData.gender} onValueChange={(value) => setFormData({ ...formData, gender: value })}>
                      <SelectTrigger className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <p className="text-gray-900 font-medium py-2">{formData.gender}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Library Details Tab */}
          {activeTab === 'library' && (
            <>
              <div className="bg-white rounded-2xl border border-gray-100 p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-6 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-orange-500" />
                  Library Information
                </h3>
                
                <div className="flex items-start gap-6 mb-6">
                  {/* Library Logo */}
                  <div 
                    className="w-24 h-24 rounded-xl bg-gray-100 border-2 border-dashed border-gray-300 flex items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors overflow-hidden group"
                    onClick={() => isEditing && logoInputRef.current?.click()}
                  >
                    {logoPreview ? (
                      <img src={logoPreview} alt="Logo" className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-center">
                        <Building2 className="w-8 h-8 text-gray-300 mx-auto" />
                        <span className="text-xs text-gray-400 mt-1">Logo</span>
                      </div>
                    )}
                    {isEditing && (
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Upload className="w-6 h-6 text-white" />
                      </div>
                    )}
                  </div>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileChange(e, setLogoPreview)}
                  />
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Library Name</label>
                    {isEditing ? (
                      <Input
                        value={formData.libraryName}
                        onChange={(e) => setFormData({ ...formData, libraryName: e.target.value })}
                        className="h-11"
                      />
                    ) : (
                      <p className="text-xl font-semibold text-gray-900">{formData.libraryName}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Registration Number</label>
                    {isEditing ? (
                      <Input
                        value={formData.registrationNumber}
                        onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value })}
                        className="h-11"
                      />
                    ) : (
                      <p className="text-gray-900 font-medium py-2 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-gray-400" />
                        {formData.registrationNumber}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">GST Number</label>
                    {isEditing ? (
                      <Input
                        value={formData.gstNumber}
                        onChange={(e) => setFormData({ ...formData, gstNumber: e.target.value })}
                        className="h-11"
                      />
                    ) : (
                      <p className="text-gray-900 font-medium py-2 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-gray-400" />
                        {formData.gstNumber}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Established Year</label>
                    {isEditing ? (
                      <Input
                        value={formData.establishedYear}
                        onChange={(e) => setFormData({ ...formData, establishedYear: e.target.value })}
                        className="h-11"
                      />
                    ) : (
                      <p className="text-gray-900 font-medium py-2">{formData.establishedYear}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-6 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-orange-500" />
                  Address
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Street Address</label>
                    {isEditing ? (
                      <Input
                        value={formData.address}
                        onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                        className="h-11"
                      />
                    ) : (
                      <p className="text-gray-900 font-medium py-2">{formData.address}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">City</label>
                    {isEditing ? (
                      <Input
                        value={formData.city}
                        onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                        className="h-11"
                      />
                    ) : (
                      <p className="text-gray-900 font-medium py-2">{formData.city}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">State</label>
                    {isEditing ? (
                      <Input
                        value={formData.state}
                        onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                        className="h-11"
                      />
                    ) : (
                      <p className="text-gray-900 font-medium py-2">{formData.state}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Pincode</label>
                    {isEditing ? (
                      <Input
                        value={formData.pincode}
                        onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                        className="h-11"
                      />
                    ) : (
                      <p className="text-gray-900 font-medium py-2">{formData.pincode}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Landmark</label>
                    {isEditing ? (
                      <Input
                        value={formData.landmark}
                        onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                        className="h-11"
                      />
                    ) : (
                      <p className="text-gray-900 font-medium py-2">{formData.landmark}</p>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Operations Tab */}
          {activeTab === 'operations' && (
            <div className="bg-white rounded-2xl border border-gray-100 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-6 flex items-center gap-2">
                <Clock className="w-5 h-5 text-orange-500" />
                Operating Details
              </h3>
              
              {/* Info Banner - Data synced from Settings */}
              <div className="mb-6 p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
                  <Shield className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-sm font-medium text-blue-800">Data synced from Settings</p>
                  <p className="text-xs text-blue-600">Operating hours and seat data are managed in Settings → Time Slots & Seat Setup</p>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Total Seats</label>
                  <p className="text-gray-900 font-medium py-2 flex items-center gap-2">
                    <Armchair className="w-4 h-4 text-gray-400" />
                    {seatStats.total || formData.totalSeats} seats
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Currently Occupied</label>
                  <p className="text-gray-900 font-medium py-2 flex items-center gap-2">
                    <Users className="w-4 h-4 text-gray-400" />
                    {seatStats.occupied || formData.occupiedSeats} students ({occupancyRate}% occupancy)
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Operating Hours</label>
                  <p className="text-gray-900 font-medium py-2 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-400" />
                    {formatTimeDisplay(timeSlotSettings.operationalStart)} - {formatTimeDisplay(timeSlotSettings.operationalEnd)}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Working Days</label>
                  {isEditing ? (
                    <Input
                      value={formData.workingDays}
                      onChange={(e) => setFormData({ ...formData, workingDays: e.target.value })}
                      className="h-11"
                    />
                  ) : (
                    <p className="text-gray-900 font-medium py-2 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      {formData.workingDays}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Available Durations</label>
                  <div className="flex flex-wrap gap-2 py-2">
                    {timeSlotSettings.durations.length > 0 ? (
                      timeSlotSettings.durations.map(d => (
                        <Badge 
                          key={d} 
                          className={cn(
                            "text-xs",
                            d === timeSlotSettings.preferredDuration 
                              ? "bg-orange-500 text-white" 
                              : "bg-gray-100 text-gray-700"
                          )}
                        >
                          {d}hr {d === timeSlotSettings.preferredDuration && '★'}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-gray-500 text-sm">Not configured</span>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Preferred Duration</label>
                  <p className="text-gray-900 font-medium py-2 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-400" />
                    {timeSlotSettings.preferredDuration} hours
                  </p>
                </div>
              </div>

              {/* Occupancy Progress */}
              <div className="mt-6 p-4 bg-gradient-to-r from-orange-50 to-red-50 rounded-xl">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">Seat Occupancy</span>
                  <span className="text-sm font-bold text-orange-600">{occupancyRate}%</span>
                </div>
                <div className="w-full bg-white rounded-full h-3">
                  <div 
                    className="bg-gradient-to-r from-orange-500 to-red-500 h-3 rounded-full transition-all duration-500"
                    style={{ width: `${occupancyRate}%` }}
                  />
                </div>
                <p className="text-xs text-gray-500 mt-2">{(seatStats.total || formData.totalSeats) - (seatStats.occupied || formData.occupiedSeats)} seats available</p>
              </div>
            </div>
          )}

          {/* Subscription Tab */}
          {activeTab === 'subscription' && (
            <div className="bg-white rounded-2xl border border-gray-100 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-6 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-orange-500" />
                Subscription Details
              </h3>
              
              <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-xl p-6 text-white mb-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-white/70 text-sm">Current Plan</p>
                    <h4 className="text-2xl font-bold">{formData.plan}</h4>
                  </div>
                  <Badge className="bg-white/20 text-white border-white/30 text-sm">
                    {formData.planStatus}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-white/80">
                  <Calendar className="w-4 h-4" />
                  <span>Valid until {new Date(formData.planExpiry).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="bg-gray-50 rounded-xl p-4 text-center">
                  <Armchair className="w-6 h-6 text-orange-500 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-gray-900">150</p>
                  <p className="text-sm text-gray-500">Max Seats</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4 text-center">
                  <Users className="w-6 h-6 text-orange-500 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-gray-900">5</p>
                  <p className="text-sm text-gray-500">Staff Accounts</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4 text-center">
                  <Shield className="w-6 h-6 text-orange-500 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-gray-900">24/7</p>
                  <p className="text-sm text-gray-500">Support</p>
                </div>
              </div>

              <Button className="w-full mt-6 bg-orange-500 hover:bg-orange-600 text-white">
                Upgrade Plan
              </Button>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Contact Card */}
          <div className="bg-white rounded-2xl border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Contact</h3>
            <div className="space-y-4">
              <a href={`mailto:${formData.ownerEmail || ''}`} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <Mail className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Email</p>
                  <p className="text-sm font-medium text-gray-900">{formData.ownerEmail || 'Not set'}</p>
                </div>
              </a>
              <a href={`tel:${formData.ownerPhone || ''}`} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                  <Phone className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Phone</p>
                  <p className="text-sm font-medium text-gray-900">{formData.ownerPhone || 'Not set'}</p>
                </div>
              </a>
            </div>
          </div>

          {/* Social Links */}
          <div className="bg-white rounded-2xl border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Online Presence</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
                  <Globe className="w-5 h-5 text-purple-600" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-gray-500">Website</p>
                  {isEditing ? (
                    <Input
                      value={formData.website}
                      onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                      className="h-8 text-sm"
                    />
                  ) : (
                    <p className="text-sm font-medium text-gray-900">{formData.website}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-pink-100 flex items-center justify-center">
                  <svg className="w-5 h-5 text-pink-600" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073z"/>
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-xs text-gray-500">Instagram</p>
                  {isEditing ? (
                    <Input
                      value={formData.instagram}
                      onChange={(e) => setFormData({ ...formData, instagram: e.target.value })}
                      className="h-8 text-sm"
                    />
                  ) : (
                    <p className="text-sm font-medium text-gray-900">{formData.instagram}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Security */}
          <div className="bg-white rounded-2xl border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Security</h3>
            <Button variant="outline" className="w-full mb-3">
              <Shield className="w-4 h-4 mr-2" />
              Change Password
            </Button>
            <Button variant="outline" className="w-full text-red-600 border-red-200 hover:bg-red-50">
              <AlertCircle className="w-4 h-4 mr-2" />
              Deactivate Account
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
