import React, { useState, useRef } from 'react';
import { 
  X, 
  User, 
  Mail, 
  Phone, 
  Lock, 
  Eye, 
  EyeOff, 
  Shield, 
  CheckCircle, 
  IndianRupee,
  Upload,
  Camera,
  FileText,
  MapPin,
  Users,
  Pen,
  Image,
  Trash2,
  CreditCard,
  Building2,
  Loader2,
  Calendar
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent } from '../ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { cn } from '../../lib/utils';
import { staffAPI } from '../../services/api';
import StaffSuccessModal from './StaffSuccessModal';

const staffRoles = [
  'Security Guard',
  'Librarian',
  'Asst. Librarian',
  'Receptionist',
  'Cleaner',
  'Manager',
  'Accountant',
];

export default function AddStaffModal({ isOpen, onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    mobile: '',
    role: '',
    monthlySalary: '',
    dateOfRegistration: new Date().toISOString().split('T')[0],
    fatherOrHusbandName: '',
    motherName: '',
    address: '',
    password: '',
    confirmPassword: '',
    bankName: '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifscCode: '',
    accountHolderName: '',
  });

  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [addressProofFront, setAddressProofFront] = useState(null);
  const [addressProofFrontPreview, setAddressProofFrontPreview] = useState(null);
  const [addressProofBack, setAddressProofBack] = useState(null);
  const [addressProofBackPreview, setAddressProofBackPreview] = useState(null);
  const [signature, setSignature] = useState(null);
  const [signaturePreview, setSignaturePreview] = useState(null);

  const photoInputRef = useRef(null);
  const addressFrontInputRef = useRef(null);
  const addressBackInputRef = useRef(null);
  const signatureInputRef = useRef(null);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [activeSection, setActiveSection] = useState('personal');
  
  // Success modal state
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [createdStaff, setCreatedStaff] = useState(null);

  const handleFileChange = (file, setFile, setPreview) => {
    if (file) {
      setFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeFile = (setFile, setPreview) => {
    setFile(null);
    setPreview(null);
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.fullName.trim()) {
      newErrors.fullName = 'Full name is required';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email';
    }

    if (!formData.mobile.trim()) {
      newErrors.mobile = 'Mobile number is required';
    } else if (!/^\d{10}$/.test(formData.mobile.replace(/\s/g, ''))) {
      newErrors.mobile = 'Please enter a valid 10-digit mobile number';
    }

    if (!formData.role) {
      newErrors.role = 'Please select a role';
    }

    if (!formData.monthlySalary || parseFloat(formData.monthlySalary) <= 0) {
      newErrors.monthlySalary = 'Please enter a valid salary amount';
    }

    if (!formData.fatherOrHusbandName.trim()) {
      newErrors.fatherOrHusbandName = 'Father/Husband name is required';
    }

    if (!formData.address.trim()) {
      newErrors.address = 'Address is required';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (!photo) {
      newErrors.photo = 'Photo is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setLoading(true);
    try {
      const staffData = {
        name: formData.fullName,
        email: formData.email,
        phone: formData.mobile,
        role: formData.role,
        monthlySalary: parseFloat(formData.monthlySalary),
        dateOfJoining: formData.dateOfRegistration,
        fatherOrHusbandName: formData.fatherOrHusbandName,
        motherName: formData.motherName,
        presentAddress: formData.address,
        password: formData.password,
        bankName: formData.bankName,
        accountNumber: formData.accountNumber,
        ifscCode: formData.ifscCode,
        accountHolderName: formData.accountHolderName || formData.fullName,
      };

      const newStaff = await staffAPI.create(staffData);
      
      // Show success modal instead of alert
      setCreatedStaff(newStaff);
      setShowSuccessModal(true);
      
      if (onSuccess) onSuccess(newStaff);
    } catch (error) {
      console.error('Failed to create staff account:', error);
      alert('Failed to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  
  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    setCreatedStaff(null);
    onClose();
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      fullName: '',
      email: '',
      mobile: '',
      role: '',
      monthlySalary: '',
      dateOfRegistration: new Date().toISOString().split('T')[0],
      fatherOrHusbandName: '',
      motherName: '',
      address: '',
      password: '',
      confirmPassword: '',
      bankName: '',
      accountNumber: '',
      confirmAccountNumber: '',
      ifscCode: '',
      accountHolderName: '',
    });
    setPhoto(null);
    setPhotoPreview(null);
    setAddressProofFront(null);
    setAddressProofFrontPreview(null);
    setAddressProofBack(null);
    setAddressProofBackPreview(null);
    setSignature(null);
    setSignaturePreview(null);
    setErrors({});
    setShowPassword(false);
    setShowConfirmPassword(false);
    setActiveSection('personal');
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const sections = [
    { id: 'personal', label: 'Personal Info', icon: User },
    { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'bank', label: 'Bank Details', icon: CreditCard },
    { id: 'account', label: 'Account', icon: Lock },
  ];

  return (
    <>
      <Dialog open={isOpen && !showSuccessModal} onOpenChange={handleClose}>
      <DialogContent hideCloseButton className="sm:max-w-3xl max-h-[90vh] overflow-hidden p-0">
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-bold">Create New Staff Account</h2>
              <p className="text-white/80 text-sm mt-1">Enter details to onboard a new library staff member.</p>
            </div>
            <button
              onClick={handleClose}
              className="text-white/80 hover:text-white rounded-full p-1 hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          
          {/* Section Tabs */}
          <div className="flex gap-2 mt-4">
            {sections.map((section) => (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
                  activeSection === section.id
                    ? "bg-white text-orange-600"
                    : "bg-white/20 text-white hover:bg-white/30"
                )}
              >
                <section.icon className="w-4 h-4" />
                {section.label}
              </button>
            ))}
          </div>
        </div>

        {/* Form Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {/* Personal Info Section */}
          {activeSection === 'personal' && (
            <div className="space-y-5">
              {/* Photo Upload */}
              <div className="flex items-start gap-6">
                <div className="flex-shrink-0">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Staff Photo <span className="text-red-500">*</span>
                  </label>
                  <div 
                    onClick={() => photoInputRef.current?.click()}
                    className={cn(
                      "w-32 h-32 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-colors overflow-hidden",
                      photoPreview ? "border-green-300 bg-green-50" : errors.photo ? "border-red-300 bg-red-50" : "border-gray-300 hover:border-orange-400 bg-gray-50"
                    )}
                  >
                    {photoPreview ? (
                      <div className="relative w-full h-full group">
                        <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Camera className="w-6 h-6 text-white" />
                        </div>
                      </div>
                    ) : (
                      <>
                        <Camera className="w-8 h-8 text-gray-400 mb-2" />
                        <span className="text-xs text-gray-500">Upload Photo</span>
                      </>
                    )}
                  </div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileChange(e.target.files[0], setPhoto, setPhotoPreview)}
                  />
                  {errors.photo && <p className="text-xs text-red-500 mt-1">{errors.photo}</p>}
                </div>

                <div className="flex-1 space-y-4">
                  {/* Full Name */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <Input
                        placeholder="e.g. Rahul Verma"
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        className={`pl-10 bg-gray-50 ${errors.fullName ? 'border-red-500' : 'border-gray-200'}`}
                      />
                    </div>
                    {errors.fullName && <p className="text-xs text-red-500 mt-1">{errors.fullName}</p>}
                  </div>

                  {/* Father/Husband & Mother Name */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Father's/Husband's Name <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <Input
                          placeholder="Father/Husband name"
                          value={formData.fatherOrHusbandName}
                          onChange={(e) => setFormData({ ...formData, fatherOrHusbandName: e.target.value })}
                          className={`pl-10 bg-gray-50 ${errors.fatherOrHusbandName ? 'border-red-500' : 'border-gray-200'}`}
                        />
                      </div>
                      {errors.fatherOrHusbandName && <p className="text-xs text-red-500 mt-1">{errors.fatherOrHusbandName}</p>}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Mother's Name
                      </label>
                      <div className="relative">
                        <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <Input
                          placeholder="Mother name"
                          value={formData.motherName}
                          onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                          className="pl-10 bg-gray-50 border-gray-200"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Contact Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      type="email"
                      placeholder="staff@institute.edu.in"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className={`pl-10 bg-gray-50 ${errors.email ? 'border-red-500' : 'border-gray-200'}`}
                    />
                  </div>
                  {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <div className="relative flex">
                    <div className="flex items-center px-3 bg-gray-100 border border-r-0 border-gray-200 rounded-l-md">
                      <Phone className="w-4 h-4 text-gray-400 mr-1" />
                      <span className="text-sm text-gray-500">+91</span>
                    </div>
                    <Input
                      type="tel"
                      placeholder="98765 43210"
                      value={formData.mobile}
                      onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                      className={`rounded-l-none bg-gray-50 ${errors.mobile ? 'border-red-500' : 'border-gray-200'}`}
                    />
                  </div>
                  {errors.mobile && <p className="text-xs text-red-500 mt-1">{errors.mobile}</p>}
                </div>
              </div>

              {/* Role & Salary */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Assign Role <span className="text-red-500">*</span>
                  </label>
                  <Select
                    value={formData.role}
                    onValueChange={(value) => setFormData({ ...formData, role: value })}
                  >
                    <SelectTrigger className={`bg-gray-50 ${errors.role ? 'border-red-500' : 'border-gray-200'}`}>
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-gray-400" />
                        <SelectValue placeholder="Select Role" />
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      {staffRoles.map((role) => (
                        <SelectItem key={role} value={role}>{role}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.role && <p className="text-xs text-red-500 mt-1">{errors.role}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Monthly Salary <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      type="number"
                      placeholder="e.g. 15000"
                      value={formData.monthlySalary}
                      onChange={(e) => setFormData({ ...formData, monthlySalary: e.target.value })}
                      className={`pl-10 bg-gray-50 ${errors.monthlySalary ? 'border-red-500' : 'border-gray-200'}`}
                    />
                  </div>
                  {errors.monthlySalary && <p className="text-xs text-red-500 mt-1">{errors.monthlySalary}</p>}
                </div>
              </div>

              {/* Date of Registration */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Date of Registration <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    type="date"
                    value={formData.dateOfRegistration}
                    onChange={(e) => setFormData({ ...formData, dateOfRegistration: e.target.value })}
                    className="pl-10 bg-gray-50 border-gray-200"
                  />
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Residential Address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                  <textarea
                    placeholder="Enter complete residential address..."
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className={cn(
                      "w-full pl-10 pr-4 py-3 border rounded-lg bg-gray-50 min-h-[80px] resize-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500",
                      errors.address ? 'border-red-500' : 'border-gray-200'
                    )}
                  />
                </div>
                {errors.address && <p className="text-xs text-red-500 mt-1">{errors.address}</p>}
              </div>
            </div>
          )}

          {/* Documents Section */}
          {activeSection === 'documents' && (
            <div className="space-y-6">
              {/* Address Proof */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-orange-500" />
                  Address Proof (Aadhar/Voter ID/Driving License)
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  {/* Front Side */}
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-2 uppercase">Front Side</label>
                    <div 
                      onClick={() => addressFrontInputRef.current?.click()}
                      className={cn(
                        "h-40 rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-colors overflow-hidden",
                        addressProofFrontPreview ? "border-green-300 bg-green-50" : "border-gray-300 hover:border-orange-400 bg-gray-50"
                      )}
                    >
                      {addressProofFrontPreview ? (
                        <div className="relative w-full h-full group">
                          <img src={addressProofFrontPreview} alt="Front" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            <button 
                              onClick={(e) => { e.stopPropagation(); removeFile(setAddressProofFront, setAddressProofFrontPreview); }}
                              className="p-2 bg-red-500 rounded-lg text-white"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <Upload className="w-8 h-8 text-gray-400 mb-2" />
                          <span className="text-sm text-gray-500">Upload Front</span>
                          <span className="text-xs text-gray-400 mt-1">PNG, JPG up to 5MB</span>
                        </>
                      )}
                    </div>
                    <input
                      ref={addressFrontInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileChange(e.target.files[0], setAddressProofFront, setAddressProofFrontPreview)}
                    />
                  </div>

                  {/* Back Side */}
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-2 uppercase">Back Side</label>
                    <div 
                      onClick={() => addressBackInputRef.current?.click()}
                      className={cn(
                        "h-40 rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-colors overflow-hidden",
                        addressProofBackPreview ? "border-green-300 bg-green-50" : "border-gray-300 hover:border-orange-400 bg-gray-50"
                      )}
                    >
                      {addressProofBackPreview ? (
                        <div className="relative w-full h-full group">
                          <img src={addressProofBackPreview} alt="Back" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            <button 
                              onClick={(e) => { e.stopPropagation(); removeFile(setAddressProofBack, setAddressProofBackPreview); }}
                              className="p-2 bg-red-500 rounded-lg text-white"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <Upload className="w-8 h-8 text-gray-400 mb-2" />
                          <span className="text-sm text-gray-500">Upload Back</span>
                          <span className="text-xs text-gray-400 mt-1">PNG, JPG up to 5MB</span>
                        </>
                      )}
                    </div>
                    <input
                      ref={addressBackInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileChange(e.target.files[0], setAddressProofBack, setAddressProofBackPreview)}
                    />
                  </div>
                </div>
              </div>

              {/* Signature Upload */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Pen className="w-4 h-4 text-orange-500" />
                  Signature
                </h3>
                <div 
                  onClick={() => signatureInputRef.current?.click()}
                  className={cn(
                    "h-32 rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-colors overflow-hidden",
                    signaturePreview ? "border-green-300 bg-green-50" : "border-gray-300 hover:border-orange-400 bg-gray-50"
                  )}
                >
                  {signaturePreview ? (
                    <div className="relative w-full h-full group">
                      <img src={signaturePreview} alt="Signature" className="w-full h-full object-contain p-4" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button 
                          onClick={(e) => { e.stopPropagation(); removeFile(setSignature, setSignaturePreview); }}
                          className="p-2 bg-red-500 rounded-lg text-white"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <Pen className="w-8 h-8 text-gray-400 mb-2" />
                      <span className="text-sm text-gray-500">Upload Signature</span>
                      <span className="text-xs text-gray-400 mt-1">Clear signature on white background</span>
                    </>
                  )}
                </div>
                <input
                  ref={signatureInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files[0], setSignature, setSignaturePreview)}
                />
              </div>

              <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                <p className="text-sm text-blue-700">
                  <strong>Note:</strong> All documents should be clear and legible. Supported formats: PNG, JPG, JPEG. Maximum file size: 5MB each.
                </p>
              </div>
            </div>
          )}

          {/* Account Section */}
          {activeSection === 'account' && (
            <div className="space-y-5">
              <div className="bg-orange-50 rounded-xl p-4 border border-orange-100 mb-4">
                <p className="text-sm text-orange-700">
                  <strong>Login Credentials:</strong> These credentials will be used by the staff member to access the system.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className={`pl-10 pr-10 bg-gray-50 ${errors.password ? 'border-red-500' : 'border-gray-200'}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="text-xs text-red-500 mt-1">{errors.password}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Confirm Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      className={`pl-10 pr-10 bg-gray-50 ${errors.confirmPassword ? 'border-red-500' : 'border-gray-200'}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.confirmPassword && <p className="text-xs text-red-500 mt-1">{errors.confirmPassword}</p>}
                </div>
              </div>

              <p className="text-xs text-gray-400">Min. 8 characters, alphanumeric.</p>
            </div>
          )}

          {/* Bank Details Section */}
          {activeSection === 'bank' && (
            <div className="space-y-5">
              <div className="bg-blue-50 rounded-xl p-4 border border-blue-100 mb-4">
                <p className="text-sm text-blue-700">
                  <strong>Bank Account Details:</strong> These details will be used for salary disbursement. Please ensure the information is accurate.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Bank Name
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      placeholder="e.g. State Bank of India"
                      value={formData.bankName}
                      onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                      className="pl-10 bg-gray-50 border-gray-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    IFSC Code
                  </label>
                  <div className="relative">
                    <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      placeholder="e.g. SBIN0001234"
                      value={formData.ifscCode}
                      onChange={(e) => setFormData({ ...formData, ifscCode: e.target.value.toUpperCase() })}
                      className="pl-10 bg-gray-50 border-gray-200"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Account Number
                  </label>
                  <div className="relative">
                    <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      type="text"
                      placeholder="Enter account number"
                      value={formData.accountNumber}
                      onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value.replace(/\D/g, '') })}
                      className={`pl-10 bg-gray-50 ${errors.accountNumber ? 'border-red-500' : 'border-gray-200'}`}
                    />
                  </div>
                  {errors.accountNumber && <p className="text-xs text-red-500 mt-1">{errors.accountNumber}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Confirm Account Number
                  </label>
                  <div className="relative">
                    <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      type="text"
                      placeholder="Re-enter account number"
                      value={formData.confirmAccountNumber}
                      onChange={(e) => setFormData({ ...formData, confirmAccountNumber: e.target.value.replace(/\D/g, '') })}
                      className={`pl-10 bg-gray-50 ${errors.confirmAccountNumber ? 'border-red-500' : 'border-gray-200'}`}
                    />
                  </div>
                  {errors.confirmAccountNumber && <p className="text-xs text-red-500 mt-1">{errors.confirmAccountNumber}</p>}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Account Holder Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    placeholder="Name as per bank records"
                    value={formData.accountHolderName || formData.fullName}
                    onChange={(e) => setFormData({ ...formData, accountHolderName: e.target.value })}
                    className="pl-10 bg-gray-50 border-gray-200"
                  />
                </div>
                <p className="text-xs text-gray-400 mt-1">Name should match exactly as per bank records</p>
              </div>

              <div className="bg-yellow-50 rounded-xl p-4 border border-yellow-100">
                <p className="text-sm text-yellow-700">
                  <strong>Tip:</strong> You can find the IFSC code on your cheque book or bank passbook. Account number verification helps prevent salary transfer errors.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t bg-gray-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {activeSection !== 'personal' && (
              <Button 
                variant="ghost" 
                onClick={() => {
                  const sectionOrder = ['personal', 'documents', 'bank', 'account'];
                  const currentIndex = sectionOrder.indexOf(activeSection);
                  if (currentIndex > 0) {
                    setActiveSection(sectionOrder[currentIndex - 1]);
                  }
                }}
              >
                ← Previous
              </Button>
            )}
          </div>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={handleClose} disabled={loading}>
              Cancel
            </Button>
            {activeSection !== 'account' ? (
              <Button
                onClick={() => {
                  const sectionOrder = ['personal', 'documents', 'bank', 'account'];
                  const currentIndex = sectionOrder.indexOf(activeSection);
                  if (currentIndex < sectionOrder.length - 1) {
                    setActiveSection(sectionOrder[currentIndex + 1]);
                  }
                }}
                className="bg-orange-500 hover:bg-orange-600 text-white px-6"
              >
                Next →
              </Button>
            ) : (
              <Button
                onClick={handleSubmit}
                disabled={loading}
                className="bg-green-500 hover:bg-green-600 text-white px-6"
              >
                {loading ? 'Creating...' : (
                  <>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Create Account
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
    
    {/* Success Modal */}
    <StaffSuccessModal
      isOpen={showSuccessModal}
      onClose={handleSuccessModalClose}
      staffData={createdStaff}
    />
    </>
  );
}
