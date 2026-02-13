import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Camera, 
  PenTool, 
  FileText, 
  User, 
  Phone, 
  MapPin, 
  Save, 
  Briefcase,
  Mail,
  IndianRupee,
  Calendar,
  Shield,
  Upload,
  Trash2,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { cn } from '../../lib/utils';
import { staffAPI } from '../../services/api';

const staffRoles = [
  'Security Guard',
  'Librarian',
  'Asst. Librarian',
  'Receptionist',
  'Cleaner',
  'Manager',
  'Accountant',
];

export default function EditStaffProfileModal({ isOpen, onClose, staff, onSave }) {
  const [formData, setFormData] = useState({
    fullName: '',
    fatherOrHusbandName: '',
    motherName: '',
    dateOfBirth: '',
    gender: '',
    bloodGroup: '',
    maritalStatus: '',
    role: '',
    monthlySalary: '',
    dateOfJoining: '',
    employmentStatus: 'Active',
    phoneNumber: '',
    email: '',
    presentAddress: '',
    permanentAddress: '',
    accountNumber: '',
    ifscCode: '',
    bankName: '',
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [activeSection, setActiveSection] = useState('personal');

  // Photo & Document states
  const [photoPreview, setPhotoPreview] = useState(null);
  const [signaturePreview, setSignaturePreview] = useState(null);
  const [addressProofFrontPreview, setAddressProofFrontPreview] = useState(null);
  const [addressProofBackPreview, setAddressProofBackPreview] = useState(null);

  const photoInputRef = useRef(null);
  const signatureInputRef = useRef(null);
  const addressFrontInputRef = useRef(null);
  const addressBackInputRef = useRef(null);

  // Populate form when staff data changes
  useEffect(() => {
    if (staff) {
      setFormData({
        fullName: staff.name || '',
        fatherOrHusbandName: staff.fatherOrHusbandName || '',
        motherName: staff.motherName || '',
        dateOfBirth: staff.dateOfBirth || '',
        gender: staff.gender || '',
        bloodGroup: staff.bloodGroup || '',
        maritalStatus: staff.maritalStatus || '',
        role: staff.role || '',
        monthlySalary: staff.monthlySalary?.toString() || staff.salaryDue?.toString() || '',
        dateOfJoining: staff.dateOfJoining || '',
        employmentStatus: staff.status || 'Active',
        phoneNumber: staff.phone || '',
        email: staff.email || '',
        presentAddress: staff.presentAddress || staff.address || '',
        permanentAddress: staff.permanentAddress || '',
        accountNumber: staff.accountNumber || '',
        ifscCode: staff.ifscCode || '',
        bankName: staff.bankName || '',
      });
      // Set existing previews if available
      if (staff.photo) setPhotoPreview(staff.photo);
      if (staff.signature) setSignaturePreview(staff.signature);
    }
  }, [staff]);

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

  const validateForm = () => {
    const newErrors = {};

    if (!formData.fullName.trim()) {
      newErrors.fullName = 'Full name is required';
    }

    if (!formData.phoneNumber.trim()) {
      newErrors.phoneNumber = 'Phone number is required';
    }

    if (!formData.role) {
      newErrors.role = 'Please select a role';
    }

    if (!formData.monthlySalary || parseFloat(formData.monthlySalary) <= 0) {
      newErrors.monthlySalary = 'Please enter a valid salary';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }
    
    setLoading(true);
    
    try {
      const updateData = {
        name: formData.fullName,
        fatherOrHusbandName: formData.fatherOrHusbandName,
        motherName: formData.motherName,
        dateOfBirth: formData.dateOfBirth,
        gender: formData.gender,
        bloodGroup: formData.bloodGroup,
        maritalStatus: formData.maritalStatus,
        role: formData.role,
        monthlySalary: parseFloat(formData.monthlySalary),
        salaryDue: parseFloat(formData.monthlySalary),
        dateOfJoining: formData.dateOfJoining,
        status: formData.employmentStatus,
        employmentStatus: formData.employmentStatus,
        phone: formData.phoneNumber,
        email: formData.email,
        presentAddress: formData.presentAddress,
        permanentAddress: formData.permanentAddress,
        accountNumber: formData.accountNumber,
        ifscCode: formData.ifscCode,
        bankName: formData.bankName,
      };

      const updatedStaff = await staffAPI.update(staff.id, updateData);
      
      if (onSave) onSave(updatedStaff);
      onClose();
    } catch (error) {
      console.error('Failed to update staff:', error);
      alert('Failed to update staff profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!staff) return null;

  const sections = [
    { id: 'personal', label: 'Personal Details', icon: User },
    { id: 'employment', label: 'Employment', icon: Briefcase },
    { id: 'contact', label: 'Contact Info', icon: Phone },
    { id: 'bank', label: 'Bank Details', icon: IndianRupee },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="!max-w-[1000px] w-[98vw] max-h-[90vh] overflow-hidden p-0 gap-0">
        <VisuallyHidden.Root>
          <DialogTitle>Edit Staff Profile - {staff.name}</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
                <User className="w-7 h-7 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Edit Staff Profile</h2>
                <p className="text-white/80 text-sm">Update details for {staff.name}</p>
              </div>
            </div>
            <button 
              onClick={onClose} 
              className="text-white/80 hover:text-white p-1.5 hover:bg-white/10 rounded-lg transition-colors"
              data-testid="close-edit-staff-modal"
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
                  "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                  activeSection === section.id
                    ? "bg-white text-orange-600"
                    : "bg-white/10 text-white hover:bg-white/20"
                )}
              >
                <section.icon className="w-4 h-4" />
                {section.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex overflow-hidden max-h-[calc(90vh-200px)]">
          {/* Left Sidebar - Photo & Documents */}
          <div className="w-[220px] flex-shrink-0 p-5 border-r border-gray-200 bg-gray-50 overflow-y-auto">
            {/* Staff Photo */}
            <div className="mb-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Staff Photo</p>
              <div 
                className="aspect-[3/4] bg-white border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors overflow-hidden relative group"
                onClick={() => photoInputRef.current?.click()}
              >
                {photoPreview ? (
                  <>
                    <img src={photoPreview} alt="Staff" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Camera className="w-8 h-8 text-white" />
                    </div>
                  </>
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-amber-100 to-orange-100 flex flex-col items-center justify-center">
                    <Camera className="w-10 h-10 text-orange-300 mb-2" />
                    <span className="text-sm text-orange-500 font-medium">Upload Photo</span>
                  </div>
                )}
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileChange(e, setPhotoPreview)}
                />
              </div>
            </div>

            {/* Signature */}
            <div className="mb-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Signature</p>
              <div 
                className="h-24 bg-white border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors overflow-hidden relative group"
                onClick={() => signatureInputRef.current?.click()}
              >
                {signaturePreview ? (
                  <>
                    <img src={signaturePreview} alt="Signature" className="w-full h-full object-contain p-2" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <PenTool className="w-6 h-6 text-white" />
                    </div>
                  </>
                ) : (
                  <>
                    <PenTool className="w-6 h-6 text-gray-300 mb-1" />
                    <span className="text-xs text-orange-500 font-medium">Upload Signature</span>
                  </>
                )}
                <input
                  ref={signatureInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileChange(e, setSignaturePreview)}
                />
              </div>
            </div>

            {/* Address Proof */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Address Proof</p>
              <div className="grid grid-cols-2 gap-2">
                <div 
                  className="aspect-square bg-white border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors overflow-hidden relative group"
                  onClick={() => addressFrontInputRef.current?.click()}
                >
                  {addressProofFrontPreview ? (
                    <>
                      <img src={addressProofFrontPreview} alt="Front" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Upload className="w-4 h-4 text-white" />
                      </div>
                    </>
                  ) : (
                    <>
                      <FileText className="w-5 h-5 text-gray-300 mb-1" />
                      <span className="text-[10px] text-gray-500">Front</span>
                    </>
                  )}
                  <input
                    ref={addressFrontInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileChange(e, setAddressProofFrontPreview)}
                  />
                </div>
                <div 
                  className="aspect-square bg-white border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors overflow-hidden relative group"
                  onClick={() => addressBackInputRef.current?.click()}
                >
                  {addressProofBackPreview ? (
                    <>
                      <img src={addressProofBackPreview} alt="Back" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Upload className="w-4 h-4 text-white" />
                      </div>
                    </>
                  ) : (
                    <>
                      <FileText className="w-5 h-5 text-gray-300 mb-1" />
                      <span className="text-[10px] text-gray-500">Back</span>
                    </>
                  )}
                  <input
                    ref={addressBackInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileChange(e, setAddressProofBackPreview)}
                  />
                </div>
              </div>
            </div>

            {/* Employment Status */}
            <div className="mt-6 p-3 bg-white rounded-xl border border-gray-200">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Status</p>
              <Select 
                value={formData.employmentStatus} 
                onValueChange={(value) => setFormData({ ...formData, employmentStatus: value })}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-green-500" />
                      Active
                    </span>
                  </SelectItem>
                  <SelectItem value="Inactive">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-red-500" />
                      Inactive
                    </span>
                  </SelectItem>
                  <SelectItem value="On Leave">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-yellow-500" />
                      On Leave
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Main Form */}
          <div className="flex-1 p-6 overflow-y-auto">
            {/* Personal Details Section */}
            {activeSection === 'personal' && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 mb-4">
                  <User className="w-5 h-5 text-orange-500" />
                  <h3 className="text-lg font-semibold text-gray-900">Personal Details</h3>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <Input
                      placeholder="Enter full name"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className={cn("h-10", errors.fullName && "border-red-500")}
                      data-testid="edit-staff-fullname"
                    />
                    {errors.fullName && (
                      <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.fullName}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Employee ID</label>
                    <Input
                      value={staff.employeeId || staff.id}
                      disabled
                      className="h-10 bg-gray-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Father's/Husband's Name</label>
                    <Input
                      placeholder="Enter name"
                      value={formData.fatherOrHusbandName}
                      onChange={(e) => setFormData({ ...formData, fatherOrHusbandName: e.target.value })}
                      className="h-10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Mother's Name</label>
                    <Input
                      placeholder="Enter mother's name"
                      value={formData.motherName}
                      onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                      className="h-10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Date of Birth</label>
                    <Input
                      type="date"
                      value={formData.dateOfBirth}
                      onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                      className="h-10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Gender</label>
                    <Select value={formData.gender} onValueChange={(value) => setFormData({ ...formData, gender: value })}>
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Blood Group</label>
                    <Select value={formData.bloodGroup} onValueChange={(value) => setFormData({ ...formData, bloodGroup: value })}>
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A+">A+</SelectItem>
                        <SelectItem value="A-">A-</SelectItem>
                        <SelectItem value="B+">B+</SelectItem>
                        <SelectItem value="B-">B-</SelectItem>
                        <SelectItem value="AB+">AB+</SelectItem>
                        <SelectItem value="AB-">AB-</SelectItem>
                        <SelectItem value="O+">O+</SelectItem>
                        <SelectItem value="O-">O-</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Marital Status</label>
                    <Select value={formData.maritalStatus} onValueChange={(value) => setFormData({ ...formData, maritalStatus: value })}>
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Unmarried">Unmarried</SelectItem>
                        <SelectItem value="Married">Married</SelectItem>
                        <SelectItem value="Divorced">Divorced</SelectItem>
                        <SelectItem value="Widowed">Widowed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {/* Employment Section */}
            {activeSection === 'employment' && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 mb-4">
                  <Briefcase className="w-5 h-5 text-orange-500" />
                  <h3 className="text-lg font-semibold text-gray-900">Employment Details</h3>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Role/Designation <span className="text-red-500">*</span>
                    </label>
                    <Select 
                      value={formData.role} 
                      onValueChange={(value) => setFormData({ ...formData, role: value })}
                    >
                      <SelectTrigger className={cn("h-10", errors.role && "border-red-500")}>
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        {staffRoles.map((role) => (
                          <SelectItem key={role} value={role}>{role}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.role && (
                      <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.role}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Monthly Salary <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
                      <Input
                        type="number"
                        placeholder="15000"
                        value={formData.monthlySalary}
                        onChange={(e) => setFormData({ ...formData, monthlySalary: e.target.value })}
                        className={cn("h-10 pl-8", errors.monthlySalary && "border-red-500")}
                        data-testid="edit-staff-salary"
                      />
                    </div>
                    {errors.monthlySalary && (
                      <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.monthlySalary}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Date of Joining</label>
                    <Input
                      type="date"
                      value={formData.dateOfJoining}
                      onChange={(e) => setFormData({ ...formData, dateOfJoining: e.target.value })}
                      className="h-10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Employment Status</label>
                    <div className="flex items-center gap-2 h-10">
                      <Badge className={cn(
                        "text-sm px-3 py-1",
                        formData.employmentStatus === 'Active' 
                          ? "bg-green-100 text-green-700 border-green-200"
                          : formData.employmentStatus === 'Inactive'
                          ? "bg-red-100 text-red-700 border-red-200"
                          : "bg-yellow-100 text-yellow-700 border-yellow-200"
                      )}>
                        {formData.employmentStatus}
                      </Badge>
                      <span className="text-xs text-gray-500">(Change from sidebar)</span>
                    </div>
                  </div>
                </div>

                {/* Quick Stats */}
                <div className="mt-6 p-4 bg-orange-50 rounded-xl border border-orange-200">
                  <h4 className="text-sm font-semibold text-gray-900 mb-3">Current Month Summary</h4>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-white p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Present Days</p>
                      <p className="text-lg font-bold text-gray-900">{staff.presentDays || 0}/{staff.totalDays || 31}</p>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Attendance %</p>
                      <p className="text-lg font-bold text-green-600">
                        {staff.totalDays ? Math.round((staff.presentDays / staff.totalDays) * 100) : 0}%
                      </p>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Salary Due</p>
                      <p className="text-lg font-bold text-orange-600">₹{(staff.salaryDue || formData.monthlySalary || 0).toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Contact Section */}
            {activeSection === 'contact' && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 mb-4">
                  <Phone className="w-5 h-5 text-orange-500" />
                  <h3 className="text-lg font-semibold text-gray-900">Contact Information</h3>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Phone Number <span className="text-red-500">*</span>
                    </label>
                    <Input
                      placeholder="+91 98765 43210"
                      value={formData.phoneNumber}
                      onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                      className={cn("h-10", errors.phoneNumber && "border-red-500")}
                      data-testid="edit-staff-phone"
                    />
                    {errors.phoneNumber && (
                      <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.phoneNumber}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Email Address</label>
                    <Input
                      type="email"
                      placeholder="email@example.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="h-10"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 mt-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Present Address</label>
                    <textarea
                      placeholder="Flat No, Building, Street, Area, City, State - Pincode"
                      value={formData.presentAddress}
                      onChange={(e) => setFormData({ ...formData, presentAddress: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 min-h-[80px] resize-none text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Permanent Address</label>
                    <textarea
                      placeholder="H.No, Street, Village/Town, District, State - Pincode"
                      value={formData.permanentAddress}
                      onChange={(e) => setFormData({ ...formData, permanentAddress: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 min-h-[80px] resize-none text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Bank Details Section */}
            {activeSection === 'bank' && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 mb-4">
                  <IndianRupee className="w-5 h-5 text-orange-500" />
                  <h3 className="text-lg font-semibold text-gray-900">Bank Account Details</h3>
                </div>
                
                <div className="p-4 bg-blue-50 rounded-xl border border-blue-200 mb-6">
                  <p className="text-sm text-blue-700">
                    <strong>Note:</strong> Bank details are used for salary disbursement. Please ensure the information is accurate.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Bank Name</label>
                    <Input
                      placeholder="State Bank of India"
                      value={formData.bankName}
                      onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                      className="h-10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Account Number</label>
                    <Input
                      placeholder="XXXX XXXX XXXX"
                      value={formData.accountNumber}
                      onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                      className="h-10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">IFSC Code</label>
                    <Input
                      placeholder="SBIN0001234"
                      value={formData.ifscCode}
                      onChange={(e) => setFormData({ ...formData, ifscCode: e.target.value.toUpperCase() })}
                      className="h-10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Account Holder Name</label>
                    <Input
                      value={formData.fullName}
                      disabled
                      className="h-10 bg-gray-100"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white px-6 py-4 border-t border-gray-200 flex items-center justify-between">
          <div className="text-sm text-gray-500">
            <span className="text-red-500">*</span> Required fields
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={onClose} data-testid="cancel-edit-staff">
              Cancel
            </Button>
            <Button 
              onClick={handleSave} 
              disabled={loading}
              className="bg-orange-500 hover:bg-orange-600 text-white"
              data-testid="save-edit-staff"
            >
              <Save className="w-4 h-4 mr-2" />
              {loading ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
