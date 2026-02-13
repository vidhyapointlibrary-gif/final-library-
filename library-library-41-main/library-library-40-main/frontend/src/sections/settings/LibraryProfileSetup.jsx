import React, { useState, useRef } from 'react';
import { 
  User,
  Building2,
  Mail,
  Phone,
  MapPin,
  Camera,
  Save,
  Upload,
  FileText,
  Image,
  X,
  Globe,
  IndianRupee,
  Eye,
  Trash2,
  Plus,
  Map,
  Loader2,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { cn } from '../../lib/utils';
import { libraryProfileAPI } from '../../services/api';
import { toast } from 'sonner';

const states = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'
];

export default function LibraryProfileSetup({ onSave, onCancel, ownerData }) {
  const [activeStep, setActiveStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  const [formData, setFormData] = useState({
    // Owner Details
    ownerName: ownerData?.ownerName || '',
    ownerEmail: ownerData?.ownerEmail || '',
    ownerPhone: ownerData?.ownerPhone || '',
    ownerAlternatePhone: '',
    ownerDob: '',
    ownerGender: '',
    // Library Info
    libraryName: '',
    establishedYear: '',
    gstNumber: '',
    totalSeats: '',
    // Address
    address: '',
    city: '',
    state: '',
    pincode: '',
    landmark: '',
    // Operations
    workingDays: 'Monday - Sunday',
    registrationFee: '',
    // Online Presence
    website: '',
    instagram: '',
    facebook: '',
    googleMapLink: '',
  });

  const [ownerPhotoPreview, setOwnerPhotoPreview] = useState(null);
  const [ownerPhotoFile, setOwnerPhotoFile] = useState(null);
  const [libraryLogoPreview, setLibraryLogoPreview] = useState(null);
  const [libraryLogoFile, setLibraryLogoFile] = useState(null);
  const [admissionForms, setAdmissionForms] = useState([]);
  const [libraryImages, setLibraryImages] = useState([]);

  const ownerPhotoRef = useRef(null);
  const libraryLogoRef = useRef(null);
  const admissionFormRef = useRef(null);
  const libraryImagesRef = useRef(null);

  // File handlers
  const handleFileChange = (e, setPreview, setFile) => {
    const file = e.target.files?.[0];
    if (file) {
      setFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setPreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleMultipleFiles = (e, setFiles, existingFiles) => {
    const files = Array.from(e.target.files || []);
    const newFiles = files.map(file => ({
      file, 
      name: file.name, 
      size: file.size, 
      type: file.type,
      preview: URL.createObjectURL(file), 
      id: Date.now() + Math.random()
    }));
    setFiles([...existingFiles, ...newFiles]);
  };

  const removeFile = (fileId, files, setFiles) => {
    setFiles(files.filter(f => f.id !== fileId));
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  // Form update helper
  const updateForm = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Validate current step
  const validateStep = (step) => {
    switch (step) {
      case 1:
        return formData.ownerName && formData.ownerEmail && formData.ownerPhone;
      case 2:
        return formData.libraryName && formData.address && formData.city && formData.state;
      case 3:
        return true; // Operations are optional
      case 4:
        return true; // Documents are optional
      default:
        return true;
    }
  };

  // Submit handler with optimistic UI
  const handleSubmit = async () => {
    // Validate required fields
    if (!formData.ownerName || !formData.ownerEmail || !formData.ownerPhone) {
      toast.error('Please fill in all owner details');
      setActiveStep(1);
      return;
    }
    if (!formData.libraryName || !formData.address || !formData.city || !formData.state) {
      toast.error('Please fill in all library information');
      setActiveStep(2);
      return;
    }

    setLoading(true);
    
    // Show optimistic toast
    const toastId = toast.loading('Saving your profile...');
    
    try {
      // Upload owner photo if selected
      let ownerPhotoUrl = null;
      if (ownerPhotoFile) {
        toast.loading('Uploading owner photo...', { id: toastId });
        try {
          const result = await libraryProfileAPI.uploadImage(ownerPhotoFile, 'owner_photo');
          ownerPhotoUrl = result.url;
        } catch (uploadError) {
          console.error('Failed to upload owner photo:', uploadError);
          toast.error('Failed to upload owner photo, continuing...', { id: toastId, duration: 2000 });
        }
      }
      
      // Upload library logo if selected
      let libraryLogoUrl = null;
      if (libraryLogoFile) {
        toast.loading('Uploading library logo...', { id: toastId });
        try {
          const result = await libraryProfileAPI.uploadImage(libraryLogoFile, 'library_logo');
          libraryLogoUrl = result.url;
        } catch (uploadError) {
          console.error('Failed to upload library logo:', uploadError);
        }
      }
      
      // Upload admission forms if any
      const uploadedFormUrls = [];
      if (admissionForms.length > 0) {
        toast.loading('Uploading documents...', { id: toastId });
        for (const formFile of admissionForms) {
          if (formFile.file) {
            try {
              const result = await libraryProfileAPI.uploadAdmissionForm(formFile.file);
              uploadedFormUrls.push(result.url);
            } catch (uploadError) {
              console.error('Failed to upload admission form:', uploadError);
            }
          }
        }
      }
      
      toast.loading('Saving profile data...', { id: toastId });
      
      const profileData = { 
        ...formData, 
        totalSeats: parseInt(formData.totalSeats) || 0, 
        registrationFee: parseFloat(formData.registrationFee) || null,
        admissionFormUrls: uploadedFormUrls.length > 0 ? uploadedFormUrls : undefined,
        ...(ownerPhotoUrl && { ownerPhotoUrl }),
        ...(libraryLogoUrl && { libraryLogoUrl }),
      };
      
      // Use update endpoint (it creates if not exists)
      await libraryProfileAPI.update(profileData);
      
      toast.success('Profile saved successfully!', { id: toastId });
      
      // Small delay for user to see success message
      setTimeout(() => {
        onSave?.(profileData);
      }, 500);
      
    } catch (error) {
      console.error('Failed to save library profile:', error);
      const errorMsg = error?.response?.data?.detail || 'Failed to save profile. Please try again.';
      toast.error(errorMsg, { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  // Steps configuration (removed Holidays step)
  const steps = [
    { id: 1, label: 'Owner Details', icon: User },
    { id: 2, label: 'Library Info', icon: Building2 },
    { id: 3, label: 'Operations', icon: IndianRupee },
    { id: 4, label: 'Documents', icon: FileText },
  ];

  const totalSteps = steps.length;

  // Calculate completion percentage
  const calculateCompletionPercentage = () => {
    const requiredFields = [
      formData.ownerName,
      formData.ownerEmail,
      formData.ownerPhone,
      formData.libraryName,
      formData.address,
      formData.city,
      formData.state,
    ];
    const filledFields = requiredFields.filter(field => field?.toString().trim()).length;
    return Math.round((filledFields / requiredFields.length) * 100);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center py-8 px-4">
      <div className="w-full max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-[28px] font-bold text-[#1a1a1a]">Library Profile Setup</h1>
            <p className="text-[#666] text-sm mt-1">Complete your library profile to get started</p>
          </div>
          <div className="bg-orange-50 text-orange-500 rounded-full px-4 py-2 text-sm font-medium">
            {calculateCompletionPercentage()}% Complete
          </div>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center gap-2 mb-8 flex-wrap">
          {steps.map((step) => (
            <button
              key={step.id}
              onClick={() => setActiveStep(step.id)}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 rounded-full transition-all text-sm font-medium",
                activeStep === step.id 
                  ? "bg-orange-500 text-white" 
                  : "bg-white text-[#444] border border-[#e5e5e5] hover:border-[#ccc]"
              )}
            >
              <span className={cn(
                "w-5 h-5 rounded flex items-center justify-center text-xs font-semibold",
                activeStep === step.id ? "bg-white/20 text-white" : "bg-[#f0f0f0] text-[#666]"
              )}>
                {step.id}
              </span>
              <span>{step.label}</span>
            </button>
          ))}
        </div>

        {/* Step 1: Owner Details */}
        {activeStep === 1 && (
          <div className="bg-white rounded-xl p-8 shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center">
                <User className="w-5 h-5 text-orange-500" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#1a1a1a]">Owner Details</h2>
                <p className="text-sm text-[#666]">Your personal information</p>
              </div>
            </div>
            
            <div className="flex gap-8">
              {/* Photo Upload */}
              <div className="flex-shrink-0">
                <div 
                  className="w-32 h-36 rounded-xl bg-[#fafafa] border-2 border-dashed border-[#ddd] flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50/50 transition-all overflow-hidden" 
                  onClick={() => ownerPhotoRef.current?.click()}
                >
                  {ownerPhotoPreview ? (
                    <img src={ownerPhotoPreview} alt="Owner" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <Camera className="w-8 h-8 text-[#999] mb-2" />
                      <span className="text-sm text-orange-500 font-medium">Add Photo</span>
                    </>
                  )}
                  <input ref={ownerPhotoRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFileChange(e, setOwnerPhotoPreview, setOwnerPhotoFile)} />
                </div>
              </div>
              
              {/* Form Fields */}
              <div className="flex-1 space-y-5">
                <div>
                  <label className="block text-sm font-medium text-[#333] mb-2">Full Name <span className="text-red-500">*</span></label>
                  <Input 
                    placeholder="Enter your full name" 
                    value={formData.ownerName} 
                    onChange={(e) => updateForm('ownerName', e.target.value)} 
                    className="h-12 border-[#e5e5e5] rounded-lg focus:border-orange-400 focus:ring-orange-400" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#333] mb-2">Email Address <span className="text-red-500">*</span></label>
                  <Input 
                    type="email" 
                    placeholder="owner@library.com" 
                    value={formData.ownerEmail} 
                    onChange={(e) => updateForm('ownerEmail', e.target.value)} 
                    className="h-12 border-[#e5e5e5] rounded-lg focus:border-orange-400 focus:ring-orange-400" 
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#333] mb-2">Phone Number <span className="text-red-500">*</span></label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#999] text-sm">+91</span>
                      <Input 
                        placeholder="9876543210" 
                        value={formData.ownerPhone} 
                        onChange={(e) => updateForm('ownerPhone', e.target.value)} 
                        className="h-12 pl-12 border-[#e5e5e5] rounded-lg focus:border-orange-400 focus:ring-orange-400" 
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#333] mb-2">Alternate Phone</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#999] text-sm">+91</span>
                      <Input 
                        placeholder="8765432109" 
                        value={formData.ownerAlternatePhone} 
                        onChange={(e) => updateForm('ownerAlternatePhone', e.target.value)} 
                        className="h-12 pl-12 border-[#e5e5e5] rounded-lg focus:border-orange-400 focus:ring-orange-400" 
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#333] mb-2">Date of Birth</label>
                    <Input 
                      type="date" 
                      value={formData.ownerDob} 
                      onChange={(e) => updateForm('ownerDob', e.target.value)} 
                      className="h-12 border-[#e5e5e5] rounded-lg focus:border-orange-400 focus:ring-orange-400" 
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#333] mb-2">Gender</label>
                    <Select value={formData.ownerGender} onValueChange={(value) => updateForm('ownerGender', value)}>
                      <SelectTrigger className="h-12 border-[#e5e5e5] rounded-lg">
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Library Info */}
        {activeStep === 2 && (
          <div className="space-y-6">
            {/* Library Information */}
            <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-blue-500" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Library Information</h2>
                  <p className="text-sm text-gray-500">Basic details about your library</p>
                </div>
              </div>
              
              <div className="flex gap-8 mb-6">
                <div className="flex-shrink-0">
                  <div 
                    className="w-24 h-24 rounded-xl bg-gray-50 border-2 border-dashed border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-all overflow-hidden" 
                    onClick={() => libraryLogoRef.current?.click()}
                  >
                    {libraryLogoPreview ? (
                      <img src={libraryLogoPreview} alt="Logo" className="w-full h-full object-cover" />
                    ) : (
                      <>
                        <Building2 className="w-6 h-6 text-gray-400 mb-1" />
                        <span className="text-xs text-gray-500">Logo</span>
                      </>
                    )}
                    <input ref={libraryLogoRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFileChange(e, setLibraryLogoPreview, setLibraryLogoFile)} />
                  </div>
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Library Name <span className="text-red-500">*</span></label>
                  <Input 
                    placeholder="e.g. Sharma Study Library" 
                    value={formData.libraryName} 
                    onChange={(e) => updateForm('libraryName', e.target.value)} 
                    className="h-12 border-gray-200 rounded-lg" 
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Established Year</label>
                  <Input 
                    placeholder="e.g. 2018" 
                    value={formData.establishedYear} 
                    onChange={(e) => updateForm('establishedYear', e.target.value)} 
                    className="h-12 border-gray-200 rounded-lg" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">GST Number</label>
                  <Input 
                    placeholder="23AABCU9603R1ZM" 
                    value={formData.gstNumber} 
                    onChange={(e) => updateForm('gstNumber', e.target.value)} 
                    className="h-12 border-gray-200 rounded-lg" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Total Seats</label>
                  <Input 
                    type="number" 
                    placeholder="150" 
                    value={formData.totalSeats} 
                    onChange={(e) => updateForm('totalSeats', e.target.value)} 
                    className="h-12 border-gray-200 rounded-lg" 
                  />
                </div>
              </div>
            </div>
            
            {/* Address */}
            <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-emerald-500" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Address</h2>
                  <p className="text-sm text-gray-500">Library location details</p>
                </div>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Street Address <span className="text-red-500">*</span></label>
                  <Input 
                    placeholder="Plot No., Building, Street" 
                    value={formData.address} 
                    onChange={(e) => updateForm('address', e.target.value)} 
                    className="h-12 border-gray-200 rounded-lg" 
                  />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">City <span className="text-red-500">*</span></label>
                    <Input 
                      placeholder="Indore" 
                      value={formData.city} 
                      onChange={(e) => updateForm('city', e.target.value)} 
                      className="h-12 border-gray-200 rounded-lg" 
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">State <span className="text-red-500">*</span></label>
                    <Select value={formData.state} onValueChange={(value) => updateForm('state', value)}>
                      <SelectTrigger className="h-12 border-gray-200 rounded-lg">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        {states.map((state) => (
                          <SelectItem key={state} value={state}>{state}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Pincode</label>
                    <Input 
                      placeholder="452001" 
                      value={formData.pincode} 
                      onChange={(e) => updateForm('pincode', e.target.value)} 
                      className="h-12 border-gray-200 rounded-lg" 
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Landmark</label>
                    <Input 
                      placeholder="Near City Mall" 
                      value={formData.landmark} 
                      onChange={(e) => updateForm('landmark', e.target.value)} 
                      className="h-12 border-gray-200 rounded-lg" 
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Operations (Removed Operating Hours, kept Registration Fee & Online Presence with Google Map) */}
        {activeStep === 3 && (
          <div className="space-y-6">
            {/* Registration Fee */}
            <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                  <IndianRupee className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Registration Fee</h2>
                  <p className="text-sm text-gray-500">One-time admission charge for students</p>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Registration Fee Amount</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">₹</span>
                    <Input 
                      type="number" 
                      placeholder="500" 
                      value={formData.registrationFee} 
                      onChange={(e) => updateForm('registrationFee', e.target.value)} 
                      className="h-12 pl-8 text-lg border-gray-200 rounded-lg" 
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-2">This is a one-time fee charged during student registration</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Working Days</label>
                  <Select value={formData.workingDays} onValueChange={(value) => updateForm('workingDays', value)}>
                    <SelectTrigger className="h-12 border-gray-200 rounded-lg">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Monday - Sunday">Monday - Sunday</SelectItem>
                      <SelectItem value="Monday - Saturday">Monday - Saturday</SelectItem>
                      <SelectItem value="Monday - Friday">Monday - Friday</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            
            {/* Online Presence (with Google Map Link) */}
            <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-cyan-100 flex items-center justify-center">
                  <Globe className="w-5 h-5 text-cyan-500" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Online Presence</h2>
                  <p className="text-sm text-gray-500">Social media, website & location links (optional)</p>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Website</label>
                  <Input 
                    placeholder="www.yourlibrary.com" 
                    value={formData.website} 
                    onChange={(e) => updateForm('website', e.target.value)} 
                    className="h-12 border-gray-200 rounded-lg" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <Map className="w-4 h-4 text-red-500" />
                    Google Map Link
                  </label>
                  <Input 
                    placeholder="https://maps.google.com/..." 
                    value={formData.googleMapLink} 
                    onChange={(e) => updateForm('googleMapLink', e.target.value)} 
                    className="h-12 border-gray-200 rounded-lg" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Instagram</label>
                  <Input 
                    placeholder="@yourlibrary" 
                    value={formData.instagram} 
                    onChange={(e) => updateForm('instagram', e.target.value)} 
                    className="h-12 border-gray-200 rounded-lg" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Facebook</label>
                  <Input 
                    placeholder="YourLibraryPage" 
                    value={formData.facebook} 
                    onChange={(e) => updateForm('facebook', e.target.value)} 
                    className="h-12 border-gray-200 rounded-lg" 
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Documents */}
        {activeStep === 4 && (
          <div className="space-y-6">
            {/* Admission Form */}
            <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-violet-500" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Admission Form Template</h2>
                  <p className="text-sm text-gray-500">Upload your library's admission form (PDF, DOC, or Image)</p>
                </div>
              </div>
              
              <div 
                className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-violet-400 hover:bg-violet-50 transition-colors cursor-pointer" 
                onClick={() => admissionFormRef.current?.click()}
              >
                <input 
                  ref={admissionFormRef} 
                  type="file" 
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" 
                  multiple 
                  className="hidden" 
                  onChange={(e) => handleMultipleFiles(e, setAdmissionForms, admissionForms)} 
                />
                <div className="w-14 h-14 rounded-2xl bg-violet-100 flex items-center justify-center mx-auto mb-4">
                  <Upload className="w-7 h-7 text-violet-500" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-1">Upload Admission Form</h3>
                <p className="text-sm text-gray-500 mb-2">Drag and drop or click to browse</p>
                <p className="text-xs text-gray-400">PDF, DOC, DOCX, JPG, PNG (Max 10MB)</p>
              </div>
              
              {admissionForms.length > 0 && (
                <div className="mt-4 space-y-2">
                  {admissionForms.map((file) => (
                    <div key={file.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-lg flex items-center justify-center",
                          file.type.includes('pdf') ? "bg-red-100" : "bg-blue-100"
                        )}>
                          <FileText className={cn(
                            "w-5 h-5",
                            file.type.includes('pdf') ? "text-red-500" : "text-blue-500"
                          )} />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 text-sm">{file.name}</p>
                          <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                        </div>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-red-500 hover:bg-red-50" 
                        onClick={() => removeFile(file.id, admissionForms, setAdmissionForms)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            {/* Library Images */}
            <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-pink-100 flex items-center justify-center">
                  <Image className="w-5 h-5 text-pink-500" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Library Images</h2>
                  <p className="text-sm text-gray-500">Photos of reading area, facilities, etc.</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {libraryImages.map((file) => (
                  <div key={file.id} className="relative group aspect-square rounded-xl overflow-hidden">
                    <img src={file.preview} alt="" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-white hover:bg-white/20" 
                        onClick={() => window.open(file.preview, '_blank')}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-white hover:bg-white/20" 
                        onClick={() => removeFile(file.id, libraryImages, setLibraryImages)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                <div 
                  className="aspect-square border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-pink-400 hover:bg-pink-50 transition-colors" 
                  onClick={() => libraryImagesRef.current?.click()}
                >
                  <input 
                    ref={libraryImagesRef} 
                    type="file" 
                    accept="image/*" 
                    multiple 
                    className="hidden" 
                    onChange={(e) => handleMultipleFiles(e, setLibraryImages, libraryImages)} 
                  />
                  <Plus className="w-8 h-8 text-gray-400 mb-2" />
                  <span className="text-sm text-gray-500">Add Images</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between mt-8">
          <button 
            onClick={() => setActiveStep(Math.max(1, activeStep - 1))} 
            disabled={activeStep === 1}
            className="flex items-center gap-2 text-[#444] hover:text-[#222] disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium"
          >
            <span>←</span> Previous
          </button>
          <div className="flex items-center gap-3">
            {onCancel && (
              <button 
                onClick={onCancel} 
                className="px-6 py-2.5 text-[#444] border border-[#e5e5e5] rounded-lg hover:bg-gray-50 text-sm font-medium"
              >
                Cancel
              </button>
            )}
            {activeStep < totalSteps ? (
              <button 
                className="px-8 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-sm font-medium transition-colors" 
                onClick={() => setActiveStep(activeStep + 1)}
              >
                Next Step
              </button>
            ) : (
              <button 
                className="px-8 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2" 
                onClick={handleSubmit} 
                disabled={loading}
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Library Profile
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-6 text-xs text-[#999] flex items-center justify-center gap-2">
          <span>🔒</span>
          Your data is securely stored and encrypted
        </div>
      </div>
    </div>
  );
}
