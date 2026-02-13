import React, { useState, useRef, useEffect } from 'react';
import { X, Camera, PenTool, FileText, User, Phone, MapPin, Armchair, Calendar, Check, Printer, Loader2, CreditCard, Hash, Upload, Clock, Sparkles, Star } from 'lucide-react';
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
import { studentAPI, uploadAPI, hallAPI, seatAPI, timeSlotSettingsAPI, libraryProfileAPI } from '../../services/api';
import { toast } from 'sonner';

export default function NewStudentRegistrationModal({ isOpen, onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    rollNo: '',
    fullName: '',
    fatherName: '',
    motherName: '',
    dateOfBirth: '',
    gender: '',
    bloodGroup: '',
    maritalStatus: '',
    occupation: '',
    preparingFor: '',
    phoneNumber: '+91 ',
    email: '',
    presentAddress: '',
    permanentAddress: '',
    hallId: '',
    seatNo: '',
    monthlyFee: '',
    registrationDate: new Date().toISOString().split('T')[0], // Default to today
    // Study Time Preferences
    preferredTimeSlot: '',
    preferredStartTime: '',
    preferredEndTime: '',
    preferredDuration: '',
  });

  const [loading, setLoading] = useState(false);
  
  // Halls and Seats data from Seat Setup
  const [halls, setHalls] = useState([]);
  const [availableSeats, setAvailableSeats] = useState([]);
  const [loadingSeats, setLoadingSeats] = useState(false);
  
  // Seat recommendations
  const [recommendedSeats, setRecommendedSeats] = useState([]);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  
  // Institute time slot settings
  const [timeSlotSettings, setTimeSlotSettings] = useState({
    operationalStart: "06:00",
    operationalEnd: "22:00",
    durations: [4, 6, 8, 10, 12],
    preferredDuration: 8,
    instituteSlots: [] // Will be populated with institute's common time slots
  });
  
  // Admission form state
  const [admissionFormUrls, setAdmissionFormUrls] = useState([]);
  const [loadingForm, setLoadingForm] = useState(false);
  
  // File upload states
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [signatureFile, setSignatureFile] = useState(null);
  const [signaturePreview, setSignaturePreview] = useState(null);
  const [docFrontFile, setDocFrontFile] = useState(null);
  const [docFrontPreview, setDocFrontPreview] = useState(null);
  const [docBackFile, setDocBackFile] = useState(null);
  const [docBackPreview, setDocBackPreview] = useState(null);
  
  const photoInputRef = useRef(null);
  const signatureInputRef = useRef(null);
  const docFrontInputRef = useRef(null);
  const docBackInputRef = useRef(null);

  // Fetch admission form on mount
  useEffect(() => {
    if (isOpen) {
      fetchAdmissionForm();
    }
  }, [isOpen]);
  
  const fetchAdmissionForm = async () => {
    try {
      const forms = await libraryProfileAPI.getAdmissionForm();
      setAdmissionFormUrls(forms || []);
    } catch (error) {
      console.error('Failed to fetch admission form:', error);
    }
  };
  
  const handlePrintForm = () => {
    if (admissionFormUrls.length === 0) {
      toast.error('No admission form template uploaded. Please upload one in Library Profile Setup.');
      return;
    }
    
    // Get the first admission form URL
    const formUrl = admissionFormUrls[0];
    // Use the backend URL for proper routing through ingress
    const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
    // The uploads are accessible via /api/uploads path
    const fullUrl = formUrl.startsWith('/uploads') 
      ? `${backendUrl}${formUrl.replace('/uploads', '/api/uploads')}`
      : `${backendUrl}${formUrl}`;
    
    // Check if it's a PDF or image
    const isPdf = formUrl.toLowerCase().endsWith('.pdf');
    
    if (isPdf) {
      // Open PDF in new window for printing
      const printWindow = window.open(fullUrl, '_blank');
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print();
        };
      }
    } else {
      // For images, create a print-friendly page
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>Admission Form</title>
            <style>
              body { margin: 0; padding: 20px; display: flex; justify-content: center; }
              img { max-width: 100%; height: auto; }
              @media print {
                body { padding: 0; }
                img { max-width: 100%; page-break-inside: avoid; }
              }
            </style>
          </head>
          <body>
            <img src="${fullUrl}" alt="Admission Form" onload="window.print();" />
          </body>
          </html>
        `);
        printWindow.document.close();
      }
    }
  };

  // Fetch halls and time slot settings when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchHalls();
      fetchTimeSlotSettings();
    }
  }, [isOpen]);

  // Fetch available seats when hall is selected
  useEffect(() => {
    if (formData.hallId) {
      fetchSeatsForHall(formData.hallId);
    } else {
      setAvailableSeats([]);
    }
  }, [formData.hallId]);

  // Fetch seat recommendations when preferred time slot changes
  useEffect(() => {
    if (formData.preferredTimeSlot) {
      fetchSeatRecommendations();
    } else {
      setRecommendedSeats([]);
    }
  }, [formData.preferredTimeSlot, formData.hallId]);

  // Auto-calculate end time when start time and duration change
  useEffect(() => {
    if (formData.preferredStartTime && formData.preferredDuration) {
      const [hours, minutes] = formData.preferredStartTime.split(':').map(Number);
      const duration = parseInt(formData.preferredDuration);
      
      let endHours = hours + duration;
      let endMinutes = minutes;
      
      // Handle overflow past midnight
      if (endHours >= 24) {
        endHours = endHours - 24;
      }
      
      const endTime = `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
      setFormData(prev => ({ ...prev, preferredEndTime: endTime }));
    }
  }, [formData.preferredStartTime, formData.preferredDuration]);

  const fetchHalls = async () => {
    try {
      const hallsData = await hallAPI.getAll();
      setHalls(hallsData || []);
    } catch (error) {
      console.error('Failed to fetch halls:', error);
      setHalls([]);
    }
  };

  const fetchTimeSlotSettings = async () => {
    try {
      const settings = await timeSlotSettingsAPI.get();
      // Build institute slots from the settings or use defaults
      const instituteSlots = [];
      
      // Default slots based on operational hours
      const opStart = settings?.operationalStart || '06:00';
      const opEnd = settings?.operationalEnd || '22:00';
      
      // Always add Morning slot (covers 6AM - 2PM typically)
      instituteSlots.push({
        id: 'morning',
        name: 'Morning',
        label: `Morning (${opStart} - 14:00)`,
        startTime: opStart,
        endTime: '14:00'
      });
      
      // Always add Evening slot (covers 2PM - 10PM typically)
      instituteSlots.push({
        id: 'evening',
        name: 'Evening',
        label: `Evening (14:00 - ${opEnd})`,
        startTime: '14:00',
        endTime: opEnd
      });
      
      // Always add Full Day slot
      instituteSlots.push({
        id: 'fullday',
        name: 'Full Day',
        label: `Full Day (${opStart} - ${opEnd})`,
        startTime: opStart,
        endTime: opEnd
      });
      
      // Add flexible option
      instituteSlots.push({
        id: 'flexible',
        name: 'Flexible',
        label: 'Flexible / Custom Time',
        startTime: null,
        endTime: null
      });
      
      setTimeSlotSettings({
        operationalStart: opStart,
        operationalEnd: opEnd,
        durations: settings?.durations || [4, 6, 8, 10, 12],
        preferredDuration: settings?.preferredDuration || 8,
        instituteSlots: instituteSlots
      });
    } catch (error) {
      console.error('Failed to fetch time slot settings:', error);
      // Use default slots if API fails
      setTimeSlotSettings({
        operationalStart: '06:00',
        operationalEnd: '22:00',
        durations: [4, 6, 8, 10, 12],
        preferredDuration: 8,
        instituteSlots: [
          { id: 'morning', name: 'Morning', label: 'Morning (06:00 - 14:00)', startTime: '06:00', endTime: '14:00' },
          { id: 'evening', name: 'Evening', label: 'Evening (14:00 - 22:00)', startTime: '14:00', endTime: '22:00' },
          { id: 'fullday', name: 'Full Day', label: 'Full Day (06:00 - 22:00)', startTime: '06:00', endTime: '22:00' },
          { id: 'flexible', name: 'Flexible', label: 'Flexible / Custom Time', startTime: null, endTime: null }
        ]
      });
    }
  };

  const fetchSeatsForHall = async (hallId) => {
    setLoadingSeats(true);
    try {
      const seatsData = await seatAPI.getByHall(hallId);
      // Filter only available seats
      const available = (seatsData || []).filter(seat => seat.status === 'available');
      setAvailableSeats(available);
    } catch (error) {
      console.error('Failed to fetch seats:', error);
      setAvailableSeats([]);
    } finally {
      setLoadingSeats(false);
    }
  };

  const fetchSeatRecommendations = async () => {
    setLoadingRecommendations(true);
    try {
      const preferences = {
        preferredSlot: formData.preferredTimeSlot,
        preferredStartTime: formData.preferredStartTime,
        preferredEndTime: formData.preferredEndTime,
        hallId: formData.hallId || null,
      };
      const recommendations = await seatAPI.getRecommendations(preferences);
      setRecommendedSeats(recommendations.recommended || []);
    } catch (error) {
      console.error('Failed to fetch seat recommendations:', error);
      setRecommendedSeats([]);
    } finally {
      setLoadingRecommendations(false);
    }
  };

  const selectRecommendedSeat = (seat) => {
    // Find the hall for this seat and set both hallId and seatNo
    setFormData(prev => ({
      ...prev,
      hallId: seat.hallId || prev.hallId,
      seatNo: seat.seatId
    }));
  };

  const handleFileSelect = (e, type) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Validate
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be less than 5MB');
      return;
    }
    
    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      switch(type) {
        case 'photo':
          setPhotoFile(file);
          setPhotoPreview(e.target.result);
          break;
        case 'signature':
          setSignatureFile(file);
          setSignaturePreview(e.target.result);
          break;
        case 'docFront':
          setDocFrontFile(file);
          setDocFrontPreview(e.target.result);
          break;
        case 'docBack':
          setDocBackFile(file);
          setDocBackPreview(e.target.result);
          break;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    if (!formData.fullName || !formData.phoneNumber) {
      alert('Please fill in all required fields (Name, Phone)');
      return;
    }
    
    setLoading(true);
    try {
      // Get hall name from selected hallId
      const selectedHall = halls.find(h => h.id === formData.hallId);
      const hallName = selectedHall?.name || '';
      
      // Prepare student data for API
      const studentData = {
        name: formData.fullName,
        phone: formData.phoneNumber,
        email: formData.email || `${formData.fullName.toLowerCase().replace(/\s+/g, '.')}@student.lib`,
        seatNo: formData.seatNo || 'TBD',
        feeDue: parseFloat(formData.monthlyFee) || 0,
        monthlyFee: parseFloat(formData.monthlyFee) || 0,
        status: 'Active',
        // Custom roll number if provided
        customRollNo: formData.rollNo || null,
        // Registration date
        registrationDate: formData.registrationDate || null,
        // Additional fields
        fatherName: formData.fatherName,
        motherName: formData.motherName,
        dateOfBirth: formData.dateOfBirth,
        gender: formData.gender,
        bloodGroup: formData.bloodGroup,
        maritalStatus: formData.maritalStatus,
        occupation: formData.occupation,
        preparingFor: formData.preparingFor,
        presentAddress: formData.presentAddress,
        permanentAddress: formData.permanentAddress,
        roomNo: hallName, // Store hall name as room
        // Study Time Preferences
        preferredTimeSlot: formData.preferredTimeSlot || null,
        preferredStartTime: formData.preferredStartTime || null,
        preferredEndTime: formData.preferredEndTime || null,
        preferredDuration: formData.preferredDuration ? parseInt(formData.preferredDuration) : null,
      };

      const newStudent = await studentAPI.create(studentData);
      
      // Upload files if selected (after student is created)
      if (newStudent?.id) {
        const uploadPromises = [];
        
        if (photoFile) {
          uploadPromises.push(
            uploadAPI.uploadPhoto('student', newStudent.id, photoFile)
              .catch(err => console.error('Photo upload failed:', err))
          );
        }
        if (signatureFile) {
          uploadPromises.push(
            uploadAPI.uploadSignature('student', newStudent.id, signatureFile)
              .catch(err => console.error('Signature upload failed:', err))
          );
        }
        if (docFrontFile) {
          uploadPromises.push(
            uploadAPI.uploadDocument('student', newStudent.id, 'addressProofFront', docFrontFile)
              .catch(err => console.error('Doc front upload failed:', err))
          );
        }
        if (docBackFile) {
          uploadPromises.push(
            uploadAPI.uploadDocument('student', newStudent.id, 'addressProofBack', docBackFile)
              .catch(err => console.error('Doc back upload failed:', err))
          );
        }
        
        // Wait for all uploads
        await Promise.all(uploadPromises);
      }
      
      // Reset form
      setFormData({
        rollNo: '',
        fullName: '',
        fatherName: '',
        motherName: '',
        dateOfBirth: '',
        gender: '',
        bloodGroup: '',
        maritalStatus: '',
        occupation: '',
        preparingFor: '',
        phoneNumber: '+91 ',
        email: '',
        presentAddress: '',
        permanentAddress: '',
        hallId: '',
        seatNo: '',
        monthlyFee: '',
        registrationDate: new Date().toISOString().split('T')[0],
        // Study Time Preferences
        preferredTimeSlot: '',
        preferredStartTime: '',
        preferredEndTime: '',
        preferredDuration: '',
      });
      
      // Reset seats
      setAvailableSeats([]);
      
      // Reset recommendations
      setRecommendedSeats([]);
      
      // Reset file states
      setPhotoFile(null);
      setPhotoPreview(null);
      setSignatureFile(null);
      setSignaturePreview(null);
      setDocFrontFile(null);
      setDocFrontPreview(null);
      setDocBackFile(null);
      setDocBackPreview(null);
      
      if (onSuccess) onSuccess(newStudent);
      onClose();
    } catch (error) {
      console.error('Failed to register student:', error);
      alert('Failed to register student. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="!max-w-[900px] w-[95vw] max-h-[90vh] overflow-y-auto p-0">
        <VisuallyHidden.Root>
          <DialogTitle>New Student Registration</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Header */}
        <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-gray-200">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">New Student Registration</h2>
              <p className="text-sm text-gray-500 mt-1">Enter personal and academic details to register a new student.</p>
            </div>
            <div className="flex items-center gap-2">
              {/* Print Form Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrintForm}
                className="flex items-center gap-2 text-orange-600 border-orange-200 hover:bg-orange-50"
                data-testid="print-admission-form-btn"
              >
                <Printer className="w-4 h-4" />
                Print Form
              </Button>
              <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex">
          {/* Left Sidebar - Photo & Documents */}
          <div className="w-[200px] flex-shrink-0 p-6 border-r border-gray-200 bg-gray-50">
            {/* Student Photo */}
            <div className="mb-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Student Photo</p>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleFileSelect(e, 'photo')}
                className="hidden"
              />
              <div 
                onClick={() => photoInputRef.current?.click()}
                className="aspect-[3/4] bg-white border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors overflow-hidden relative"
                data-testid="upload-student-photo"
              >
                {photoPreview ? (
                  <>
                    <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="text-white text-sm font-medium">Change Photo</span>
                    </div>
                  </>
                ) : (
                  <>
                    <Camera className="w-10 h-10 text-gray-300 mb-2" />
                    <span className="text-sm text-orange-500 font-medium">Upload Photo</span>
                    <span className="text-xs text-gray-400 mt-1">JPG/PNG &lt; 5MB</span>
                  </>
                )}
              </div>
            </div>

            {/* Signature */}
            <div className="mb-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Signature</p>
              <input
                ref={signatureInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleFileSelect(e, 'signature')}
                className="hidden"
              />
              <div 
                onClick={() => signatureInputRef.current?.click()}
                className="h-20 bg-white border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors overflow-hidden relative"
                data-testid="upload-student-signature"
              >
                {signaturePreview ? (
                  <>
                    <img src={signaturePreview} alt="Signature" className="w-full h-full object-contain" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="text-white text-xs font-medium">Change</span>
                    </div>
                  </>
                ) : (
                  <>
                    <PenTool className="w-6 h-6 text-gray-300 mb-1" />
                    <span className="text-xs text-orange-500 font-medium">Upload Signature</span>
                  </>
                )}
              </div>
            </div>

            {/* Address Proof */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Address Proof</p>
              <input
                ref={docFrontInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleFileSelect(e, 'docFront')}
                className="hidden"
              />
              <input
                ref={docBackInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleFileSelect(e, 'docBack')}
                className="hidden"
              />
              <div className="grid grid-cols-2 gap-2">
                <div 
                  onClick={() => docFrontInputRef.current?.click()}
                  className="aspect-square bg-white border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors overflow-hidden relative"
                  data-testid="upload-doc-front"
                >
                  {docFrontPreview ? (
                    <img src={docFrontPreview} alt="Front" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <FileText className="w-5 h-5 text-gray-300 mb-1" />
                      <span className="text-[10px] text-gray-500">Front</span>
                    </>
                  )}
                </div>
                <div 
                  onClick={() => docBackInputRef.current?.click()}
                  className="aspect-square bg-white border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors overflow-hidden relative"
                  data-testid="upload-doc-back"
                >
                  {docBackPreview ? (
                    <img src={docBackPreview} alt="Back" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <FileText className="w-5 h-5 text-gray-300 mb-1" />
                      <span className="text-[10px] text-gray-500">Back</span>
                    </>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-gray-400 mt-2 text-center">Aadhaar/Voter ID/Passport</p>
            </div>
          </div>

          {/* Main Form */}
          <div className="flex-1 p-6">
            {/* Registration Details - NEW SECTION */}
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
                    placeholder="Leave empty for auto-generate"
                    value={formData.rollNo}
                    onChange={(e) => setFormData({ ...formData, rollNo: e.target.value })}
                    className="h-10"
                  />
                  <p className="text-[10px] text-gray-400 mt-1">Auto-generated if left empty</p>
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
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    Registration Date <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="date"
                    value={formData.registrationDate}
                    onChange={(e) => setFormData({ ...formData, registrationDate: e.target.value })}
                    className="h-10"
                  />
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
                  <div className="relative">
                    <Input
                      type="date"
                      value={formData.dateOfBirth}
                      onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                      className="h-10"
                    />
                  </div>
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
                      <SelectItem value="Single">Single</SelectItem>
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
              
              <div className="grid grid-cols-3 gap-4">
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
              </div>
            </div>

            {/* Address Information */}
            <div className="mb-8">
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

            {/* Study Time Preferences */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Study Time Preferences</h3>
              </div>
              
              {/* Row 1: Preferred Slot and Duration */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">Preferred Slot</label>
                  <Select 
                    value={formData.preferredTimeSlot} 
                    onValueChange={(value) => {
                      // Find the selected slot and auto-fill times
                      const slot = timeSlotSettings.instituteSlots.find(s => s.id === value);
                      setFormData(prev => ({ 
                        ...prev, 
                        preferredTimeSlot: value,
                        preferredStartTime: slot?.startTime || prev.preferredStartTime,
                        preferredEndTime: slot?.endTime || prev.preferredEndTime
                      }));
                    }}
                  >
                    <SelectTrigger className="h-10" data-testid="preferred-time-slot">
                      <SelectValue placeholder="Select institute time slot" />
                    </SelectTrigger>
                    <SelectContent>
                      {timeSlotSettings.instituteSlots.map((slot) => (
                        <SelectItem key={slot.id} value={slot.id}>
                          {slot.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">Study Duration</label>
                  <Select 
                    value={formData.preferredDuration} 
                    onValueChange={(value) => setFormData({ ...formData, preferredDuration: value })}
                  >
                    <SelectTrigger className="h-10" data-testid="preferred-duration">
                      <SelectValue placeholder="Select hours per day" />
                    </SelectTrigger>
                    <SelectContent>
                      {timeSlotSettings.durations.map((hours) => (
                        <SelectItem key={hours} value={hours.toString()}>
                          {hours} hours/day
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              {/* Row 2: Start Time and End Time (auto-calculated) */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    Start Time
                    {formData.preferredDuration && <span className="text-orange-500 ml-1">(End time auto-calculates)</span>}
                  </label>
                  <Input
                    type="time"
                    value={formData.preferredStartTime}
                    onChange={(e) => setFormData({ ...formData, preferredStartTime: e.target.value })}
                    className="h-10"
                    data-testid="preferred-start-time"
                    min={timeSlotSettings.operationalStart}
                    max={timeSlotSettings.operationalEnd}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    End Time
                    {formData.preferredStartTime && formData.preferredDuration && (
                      <span className="text-green-600 ml-1">(Auto-calculated)</span>
                    )}
                  </label>
                  <Input
                    type="time"
                    value={formData.preferredEndTime}
                    onChange={(e) => setFormData({ ...formData, preferredEndTime: e.target.value })}
                    className="h-10 bg-gray-50"
                    data-testid="preferred-end-time"
                    readOnly={!!(formData.preferredStartTime && formData.preferredDuration)}
                  />
                </div>
              </div>
              
              <p className="text-[10px] text-gray-400 mt-2">
                Select your preferred slot, then duration. Start time + Duration = End time (auto-calculated).
              </p>
              
              {/* Recommended Seats */}
              {formData.preferredTimeSlot && (
                <div className="mt-4 p-4 bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl border border-orange-200">
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="w-4 h-4 text-orange-500" />
                    <h4 className="text-sm font-semibold text-gray-900">Recommended Seats</h4>
                    {loadingRecommendations && <Loader2 className="w-4 h-4 animate-spin text-orange-500" />}
                  </div>
                  
                  {!loadingRecommendations && recommendedSeats.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {recommendedSeats.slice(0, 8).map((seat) => (
                        <button
                          key={seat.id}
                          type="button"
                          onClick={() => selectRecommendedSeat(seat)}
                          className={`
                            flex items-center gap-2 px-3 py-2 rounded-lg border-2 transition-all
                            ${formData.seatNo === seat.seatId 
                              ? 'bg-orange-500 border-orange-500 text-white' 
                              : 'bg-white border-orange-200 hover:border-orange-400 hover:bg-orange-50'
                            }
                          `}
                          data-testid={`recommended-seat-${seat.seatId}`}
                        >
                          {seat.matchScore === 100 && <Star className="w-3 h-3 fill-current" />}
                          <span className="font-mono text-sm font-medium">{seat.seatId}</span>
                          <span className={`text-xs ${formData.seatNo === seat.seatId ? 'text-orange-100' : 'text-gray-500'}`}>
                            {seat.room}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : !loadingRecommendations && recommendedSeats.length === 0 ? (
                    <p className="text-sm text-gray-500">No seats available matching your preferences. Try selecting a different time slot or check all halls.</p>
                  ) : null}
                  
                  {recommendedSeats.length > 0 && (
                    <p className="text-[10px] text-orange-600 mt-2">
                      <Star className="w-3 h-3 inline mr-1" />
                      Perfect match for your preferred {formData.preferredTimeSlot} schedule
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Seat Allotment */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Armchair className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Seat Allotment</h3>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">Hall Name</label>
                  <Select 
                    value={formData.hallId} 
                    onValueChange={(value) => setFormData({ ...formData, hallId: value, seatNo: '' })}
                  >
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder={halls.length === 0 ? "No halls configured" : "Select hall"} />
                    </SelectTrigger>
                    <SelectContent>
                      {halls.map((hall) => (
                        <SelectItem key={hall.id} value={hall.id}>
                          {hall.name} {hall.floor ? `(${hall.floor})` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {halls.length === 0 && (
                    <p className="text-[10px] text-orange-500 mt-1">Configure halls in Settings → Seat Setup</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">Seat No.</label>
                  <Select 
                    value={formData.seatNo} 
                    onValueChange={(value) => setFormData({ ...formData, seatNo: value })}
                    disabled={!formData.hallId || loadingSeats}
                  >
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder={
                        loadingSeats ? "Loading..." : 
                        !formData.hallId ? "Select hall first" : 
                        availableSeats.length === 0 ? "No seats available" : 
                        "Select seat"
                      } />
                    </SelectTrigger>
                    <SelectContent>
                      {availableSeats.map((seat) => (
                        <SelectItem key={seat.id} value={seat.seatId}>
                          {seat.seatId}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {formData.hallId && availableSeats.length === 0 && !loadingSeats && (
                    <p className="text-[10px] text-red-500 mt-1">No available seats in this hall</p>
                  )}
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
            onClick={handleSubmit} 
            disabled={loading}
            className="bg-orange-500 hover:bg-orange-600 text-white"
          >
            <Check className="w-4 h-4 mr-2" />
            {loading ? 'Registering...' : 'Register Student'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
