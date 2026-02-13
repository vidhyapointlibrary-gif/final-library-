import React, { useState, useRef } from 'react';
import { Camera, Upload, X, Loader2, User, PenTool, FileText, Check } from 'lucide-react';
import { uploadAPI } from '../../services/api';
import { cn } from '../../lib/utils';

/**
 * Reusable Image Upload Component
 * Supports photo, signature, and document uploads
 */
export default function ImageUpload({
  type = 'photo', // 'photo', 'signature', 'document'
  entityType, // 'student' or 'staff'
  entityId,
  currentUrl,
  onUploadSuccess,
  onUploadError,
  docType, // for documents: 'addressProofFront' or 'addressProofBack'
  className,
  disabled = false,
  showLabel = true,
  size = 'default', // 'small', 'default', 'large'
}) {
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploadedUrl, setUploadedUrl] = useState(currentUrl);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  const sizeClasses = {
    small: 'w-16 h-16',
    default: type === 'signature' ? 'w-full h-24' : 'w-full aspect-[3/4]',
    large: 'w-full aspect-square',
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      setError('Please select a valid image (JPG, PNG, WebP, or GIF)');
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      setError('File size must be less than 5MB');
      return;
    }

    setError(null);
    setUploading(true);

    // Show preview immediately
    const reader = new FileReader();
    reader.onload = (e) => setPreviewUrl(e.target.result);
    reader.readAsDataURL(file);

    try {
      let response;
      if (type === 'photo') {
        response = await uploadAPI.uploadPhoto(entityType, entityId, file);
        setUploadedUrl(response.photoUrl);
      } else if (type === 'signature') {
        response = await uploadAPI.uploadSignature(entityType, entityId, file);
        setUploadedUrl(response.signatureUrl);
      } else if (type === 'document') {
        response = await uploadAPI.uploadDocument(entityType, entityId, docType, file);
        setUploadedUrl(response.documentUrl);
      }

      if (onUploadSuccess) {
        onUploadSuccess(response);
      }
    } catch (err) {
      console.error('Upload failed:', err);
      setError(err.response?.data?.detail || 'Upload failed. Please try again.');
      setPreviewUrl(null);
      if (onUploadError) {
        onUploadError(err);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleClick = () => {
    if (!disabled && !uploading) {
      fileInputRef.current?.click();
    }
  };

  const handleRemove = (e) => {
    e.stopPropagation();
    setPreviewUrl(null);
    setUploadedUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const displayUrl = previewUrl || (uploadedUrl ? uploadAPI.getFileUrl(uploadedUrl) : null);

  const getIcon = () => {
    if (type === 'photo') return User;
    if (type === 'signature') return PenTool;
    return FileText;
  };

  const getLabel = () => {
    if (type === 'photo') return 'Profile Photo';
    if (type === 'signature') return 'Signature';
    if (docType === 'addressProofFront') return 'Front';
    if (docType === 'addressProofBack') return 'Back';
    return 'Document';
  };

  const Icon = getIcon();

  return (
    <div className={cn('relative', className)}>
      {showLabel && (
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
          {getLabel()}
        </p>
      )}
      
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
        disabled={disabled || uploading}
      />
      
      <div
        onClick={handleClick}
        className={cn(
          sizeClasses[size],
          'relative rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden',
          displayUrl 
            ? 'border-green-300 bg-green-50' 
            : 'border-gray-300 hover:border-orange-400 hover:bg-orange-50',
          disabled && 'opacity-50 cursor-not-allowed',
          uploading && 'cursor-wait'
        )}
        data-testid={`upload-${type}-${docType || 'main'}`}
      >
        {uploading ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 text-orange-500 animate-spin" />
            <span className="text-xs text-gray-500">Uploading...</span>
          </div>
        ) : displayUrl ? (
          <>
            <img 
              src={displayUrl} 
              alt={getLabel()} 
              className="w-full h-full object-cover"
            />
            {/* Success indicator */}
            <div className="absolute top-2 right-2 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center shadow-md">
              <Check className="w-4 h-4 text-white" />
            </div>
            {/* Remove button */}
            {!disabled && (
              <button
                onClick={handleRemove}
                className="absolute bottom-2 right-2 w-7 h-7 bg-red-500 rounded-full flex items-center justify-center shadow-md hover:bg-red-600 transition-colors"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            )}
            {/* Hover overlay */}
            <div className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center">
              <div className="flex flex-col items-center gap-1 text-white">
                <Camera className="w-6 h-6" />
                <span className="text-xs font-medium">Change</span>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 p-4">
            <div className={cn(
              'rounded-full flex items-center justify-center',
              type === 'photo' ? 'w-16 h-16 bg-gradient-to-br from-amber-100 to-orange-100' : 'w-10 h-10 bg-gray-100'
            )}>
              <Icon className={cn(
                type === 'photo' ? 'w-8 h-8 text-orange-300' : 'w-5 h-5 text-gray-400'
              )} />
            </div>
            <div className="text-center">
              <span className="text-sm text-orange-500 font-medium flex items-center gap-1">
                <Upload className="w-4 h-4" />
                Upload {type === 'photo' ? 'Photo' : type === 'signature' ? 'Signature' : ''}
              </span>
              <span className="text-xs text-gray-400 block mt-1">
                JPG/PNG • Max 5MB
              </span>
            </div>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs text-red-500 mt-2 flex items-center gap-1">
          <X className="w-3 h-3" />
          {error}
        </p>
      )}
    </div>
  );
}
