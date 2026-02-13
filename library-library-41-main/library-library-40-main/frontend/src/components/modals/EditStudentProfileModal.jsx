import React, { useState, useEffect } from 'react';
import { X, Camera, PenTool, FileText, User, Phone, MapPin, Save, Hash } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { studentAPI } from '../../services/api';

export default function EditStudentProfileModal({ isOpen, onClose, student, onSave }) {
  const [formData, setFormData] = useState({
    rollNo: '',
    monthlyFee: '',
    fullName: '',
    fatherName: '',
    motherName: '',
    dateOfBirth: '',
    gender: '',
    bloodGroup: '',
    maritalStatus: '',
    occupation: '',
    preparingFor: '',
    phoneNumber: '',
    email: '',
    presentAddress: '',
    permanentAddress: '',
  });

  const [loading, setLoading] = useState(false);

  // Populate form when student data changes
  useEffect(() => {
    if (student) {
      setFormData({
        rollNo: student.rollNo || '',
        monthlyFee: student.monthlyFee || '',
        fullName: student.name || '',
        fatherName: student.fatherName || '',
        motherName: student.motherName || '',
        dateOfBirth: student.dateOfBirth || '',
        gender: student.gender || '',
        bloodGroup: student.bloodGroup || '',
        maritalStatus: student.maritalStatus || '',
        occupation: student.occupation || '',
        preparingFor: student.preparingFor || '',
        phoneNumber: student.phone || '',
        email: student.email || '',
        presentAddress: student.presentAddress || '',
        permanentAddress: student.permanentAddress || '',
      });
    }
  }, [student]);

  const handleSave = async () => {
    if (!formData.fullName || !formData.phoneNumber) {
      alert('Please fill in all required fields');
      return;
    }
    setLoading(true);
    try {
      // Prepare update data for API - excluding seat and time slot changes
      const updateData = {
        name: formData.fullName,
        fatherName: formData.fatherName,
        motherName: formData.motherName,
        dateOfBirth: formData.dateOfBirth,
        gender: formData.gender,
        bloodGroup: formData.bloodGroup,
        maritalStatus: formData.maritalStatus,
        occupation: formData.occupation,
        preparingFor: formData.preparingFor,
        phone: formData.phoneNumber,
        email: formData.email,
        presentAddress: formData.presentAddress,
        permanentAddress: formData.permanentAddress,
        monthlyFee: parseFloat(formData.monthlyFee) || 0,
      };
      
      // Call backend API to update profile
      await studentAPI.updateProfile(student.id, updateData);
      
      if (onSave) onSave(updateData);
      onClose();
    } catch (error) {
      console.error('Failed to update profile:', error);
      alert('Failed to update profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!student) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="!max-w-[900px] w-[95vw] max-h-[90vh] overflow-y-auto p-0">
        <VisuallyHidden.Root>
          <DialogTitle>Edit Student Profile</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Header */}
        <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-gray-200">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Edit Student Profile</h2>
              <p className="text-sm text-gray-500 mt-1">Update personal and academic details for {student.name}</p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex">
          {/* Left Sidebar - Photo & Documents */}
          <div className="w-[200px] flex-shrink-0 p-6 border-r border-gray-200 bg-gray-50">
            {/* Student Photo */}
            <div className="mb-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Student Photo</p>
              <div className="aspect-[3/4] bg-white border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors overflow-hidden">
                {student.photo ? (
                  <img src={student.photo} alt={student.name} className="w-full h-full object-cover" />
                ) : (
                  <>
                    <div className="w-full h-full bg-gradient-to-br from-amber-100 to-orange-100 flex flex-col items-center justify-center">
                      <Camera className="w-10 h-10 text-orange-300 mb-2" />
                      <span className="text-sm text-orange-500 font-medium">Change Photo</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Signature */}
            <div className="mb-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Signature</p>
              <div className="h-20 bg-white border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors">
                <PenTool className="w-6 h-6 text-gray-300 mb-1" />
                <span className="text-xs text-orange-500 font-medium">Update Signature</span>
              </div>
            </div>

            {/* Address Proof */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Address Proof</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="aspect-square bg-white border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors">
                  <FileText className="w-5 h-5 text-gray-300 mb-1" />
                  <span className="text-[10px] text-gray-500">Front</span>
                </div>
                <div className="aspect-square bg-white border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors">
                  <FileText className="w-5 h-5 text-gray-300 mb-1" />
                  <span className="text-[10px] text-gray-500">Back</span>
                </div>
              </div>
            </div>
          </div>

          {/* Main Form */}
          <div className="flex-1 p-6">
            {/* Registration Details */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Hash className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Registration Details</h3>
              </div>
              
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    Roll No / Student ID
                  </label>
                  <Input
                    placeholder="STU-2026-001"
                    value={formData.rollNo}
                    onChange={(e) => setFormData({ ...formData, rollNo: e.target.value })}
                    className="h-10 bg-gray-50"
                    disabled
                  />
                  <p className="text-[10px] text-gray-400 mt-1">Cannot be changed</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    Monthly Fee <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">₹</span>
                    <Input
                      type="number"
                      placeholder="3000"
                      value={formData.monthlyFee}
                      onChange={(e) => setFormData({ ...formData, monthlyFee: e.target.value })}
                      className="h-10 pl-7"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Personal Details */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <User className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Personal Details</h3>
              </div>
              
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <Input
                    placeholder="Enter full name"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="h-10"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">Father's Name</label>
                  <Input
                    placeholder="Father's name"
                    value={formData.fatherName}
                    onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                    className="h-10"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">Mother's Name</label>
                  <Input
                    placeholder="Mother's name"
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
                      <SelectValue placeholder="Select" />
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
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">Occupation</label>
                  <Input
                    placeholder="Student / Employee"
                    value={formData.occupation}
                    onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
                    className="h-10"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">Preparing For</label>
                  <Input
                    placeholder="UPSC, JEE, NEET..."
                    value={formData.preparingFor}
                    onChange={(e) => setFormData({ ...formData, preparingFor: e.target.value })}
                    className="h-10"
                  />
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Phone className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Contact Information</h3>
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
                    className="h-10"
                  />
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
            </div>

            {/* Address Information */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <MapPin className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Address Information</h3>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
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
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white px-6 py-4 border-t border-gray-200 flex items-center justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={loading}
            className="bg-orange-500 hover:bg-orange-600 text-white"
          >
            <Save className="w-4 h-4 mr-2" />
            {loading ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
