import React, { useState, useEffect, useRef } from 'react';
import {
  Building2,
  Plus,
  Trash2,
  Edit3,
  Save,
  X,
  Loader2,
  Armchair,
  Users,
  CheckCircle2,
  AlertCircle,
  Image,
  Upload,
  Grid3X3,
  Eye,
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
import api, { notificationAPI } from '../../services/api';
import { toast } from 'sonner';

// Helper function to create seat setup change notification
const createSeatSetupNotification = async (action, entityType, entityName, details = '') => {
  try {
    await notificationAPI.create({
      type: 'info',
      title: 'Seat Setup Changed',
      message: `${entityType} "${entityName}" was ${action}${details ? `. ${details}` : ''}`,
    });
  } catch (error) {
    console.error('Failed to create notification:', error);
  }
};

const floorOptions = [
  'Ground Floor',
  'Floor 1',
  'Floor 2',
  'Floor 3',
  'Basement',
  'Terrace',
  'Silent Zone',
];

export default function SeatSetup() {
  const [halls, setHalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  
  // New hall form
  const [newHallName, setNewHallName] = useState('');
  const [newHallFloor, setNewHallFloor] = useState('Ground Floor');
  const [newHallSeats, setNewHallSeats] = useState('');
  const [newHallDesc, setNewHallDesc] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  
  // Floor plan upload state
  const [uploadingFloorPlan, setUploadingFloorPlan] = useState(null); // hall id being uploaded
  const [floorPlanPreview, setFloorPlanPreview] = useState(null);
  const [gridConfig, setGridConfig] = useState({ rows: 5, cols: 6 });
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchHalls();
  }, []);

  const fetchHalls = async () => {
    try {
      setLoading(true);
      const response = await api.get('/halls');
      setHalls(response.data);
    } catch (error) {
      console.error('Failed to fetch halls:', error);
      toast.error('Failed to load halls');
    } finally {
      setLoading(false);
    }
  };

  const addHall = async () => {
    if (!newHallName.trim()) {
      toast.error('Please provide hall name');
      return;
    }
    
    const totalSeats = parseInt(newHallSeats) || 0;
    if (totalSeats < 0) {
      toast.error('Number of seats cannot be negative');
      return;
    }

    try {
      setAdding(true);
      const response = await api.post('/halls', {
        name: newHallName.trim(),
        floor: newHallFloor,
        totalSeats: totalSeats,
        description: newHallDesc.trim() || null
      });
      
      setHalls(prev => [...prev, response.data]);
      
      // Create notification for hall addition
      await createSeatSetupNotification('added', 'Hall', newHallName.trim(), `Floor: ${newHallFloor}, Seats: ${totalSeats}`);
      
      setNewHallName('');
      setNewHallFloor('Ground Floor');
      setNewHallSeats('');
      setNewHallDesc('');
      setShowAddForm(false);
      toast.success(`Hall "${response.data.name}" created with ${totalSeats} seats`);
    } catch (error) {
      console.error('Failed to add hall:', error);
      toast.error(error.response?.data?.detail || 'Failed to add hall');
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (hall) => {
    setEditingId(hall.id);
    setEditData({
      name: hall.name,
      floor: hall.floor,
      totalSeats: hall.totalSeats,
      description: hall.description || ''
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditData({});
  };

  const saveEdit = async (hallId) => {
    if (!editData.name?.trim()) {
      toast.error('Hall name is required');
      return;
    }

    const originalHall = halls.find(h => h.id === hallId);
    try {
      const response = await api.put(`/halls/${hallId}`, {
        name: editData.name.trim(),
        floor: editData.floor,
        totalSeats: parseInt(editData.totalSeats) || 0,
        description: editData.description?.trim() || null
      });
      
      setHalls(prev => prev.map(h => h.id === hallId ? response.data : h));
      
      // Create notification for hall update
      if (originalHall) {
        const changes = [];
        if (originalHall.name !== editData.name.trim()) changes.push(`Name: ${originalHall.name} → ${editData.name.trim()}`);
        if (originalHall.floor !== editData.floor) changes.push(`Floor: ${originalHall.floor} → ${editData.floor}`);
        if (originalHall.totalSeats !== parseInt(editData.totalSeats)) changes.push(`Seats: ${originalHall.totalSeats} → ${editData.totalSeats}`);
        if (changes.length > 0) {
          await createSeatSetupNotification('updated', 'Hall', editData.name.trim(), changes.join(', '));
        }
      }
      
      setEditingId(null);
      setEditData({});
      toast.success('Hall updated successfully');
    } catch (error) {
      console.error('Failed to update hall:', error);
      toast.error(error.response?.data?.detail || 'Failed to update hall');
    }
  };

  const deleteHall = async (hallId, hallName) => {
    if (!window.confirm(`Are you sure you want to delete "${hallName}" and all its seats?`)) {
      return;
    }

    try {
      await api.delete(`/halls/${hallId}`);
      setHalls(prev => prev.filter(h => h.id !== hallId));
      
      // Create notification for hall deletion
      await createSeatSetupNotification('deleted', 'Hall', hallName);
      
      toast.success(`Hall "${hallName}" deleted`);
    } catch (error) {
      console.error('Failed to delete hall:', error);
      toast.error(error.response?.data?.detail || 'Failed to delete hall');
    }
  };

  // Floor plan upload handlers
  const handleFloorPlanUpload = async (hallId, file) => {
    if (!file) return;
    
    setUploadingFloorPlan(hallId);
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('gridRows', gridConfig.rows);
      formData.append('gridCols', gridConfig.cols);
      
      const response = await api.post(`/halls/${hallId}/floor-plan`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      setHalls(prev => prev.map(h => h.id === hallId ? response.data : h));
      toast.success('Floor plan uploaded successfully');
      setFloorPlanPreview(null);
    } catch (error) {
      console.error('Failed to upload floor plan:', error);
      toast.error(error.response?.data?.detail || 'Failed to upload floor plan');
    } finally {
      setUploadingFloorPlan(null);
    }
  };

  const handleDeleteFloorPlan = async (hallId) => {
    if (!window.confirm('Are you sure you want to delete this floor plan?')) return;
    
    try {
      await api.delete(`/halls/${hallId}/floor-plan`);
      setHalls(prev => prev.map(h => h.id === hallId ? { ...h, floorPlanImage: null, gridRows: null, gridCols: null } : h));
      toast.success('Floor plan deleted');
    } catch (error) {
      console.error('Failed to delete floor plan:', error);
      toast.error('Failed to delete floor plan');
    }
  };

  const handleFileSelect = (hallId, e) => {
    const file = e.target.files[0];
    if (file) {
      // Show preview
      const reader = new FileReader();
      reader.onload = (e) => setFloorPlanPreview({ hallId, url: e.target.result, file });
      reader.readAsDataURL(file);
    }
  };

  // Calculate totals
  const totalHalls = halls.length;
  const totalSeats = halls.reduce((sum, h) => sum + (h.totalSeats || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
              <Building2 className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Halls</p>
              <p className="text-2xl font-bold text-gray-900">{totalHalls}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
              <Armchair className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Seats</p>
              <p className="text-2xl font-bold text-gray-900">{totalSeats}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center">
              <Users className="w-6 h-6 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Avg. Seats/Hall</p>
              <p className="text-2xl font-bold text-gray-900">
                {totalHalls > 0 ? Math.round(totalSeats / totalHalls) : 0}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
              <Building2 className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Hall Management</h2>
              <p className="text-sm text-gray-500">Configure halls and seat capacity</p>
            </div>
          </div>
          
          {!showAddForm && (
            <Button
              onClick={() => setShowAddForm(true)}
              className="bg-orange-500 hover:bg-orange-600 text-white"
              data-testid="add-hall-btn"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Hall
            </Button>
          )}
        </div>

        {/* Add New Hall Form */}
        {showAddForm && (
          <div className="mb-6 p-4 bg-orange-50 border border-orange-200 rounded-xl">
            <h3 className="font-medium text-gray-900 mb-4">Add New Hall</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Hall Name *</label>
                <Input
                  placeholder="e.g., Hall A, Reading Room"
                  value={newHallName}
                  onChange={(e) => setNewHallName(e.target.value)}
                  data-testid="new-hall-name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Floor *</label>
                <Select value={newHallFloor} onValueChange={setNewHallFloor}>
                  <SelectTrigger data-testid="new-hall-floor">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {floorOptions.map(floor => (
                      <SelectItem key={floor} value={floor}>{floor}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Number of Seats *</label>
                <Input
                  type="number"
                  placeholder="e.g., 24"
                  min="0"
                  value={newHallSeats}
                  onChange={(e) => setNewHallSeats(e.target.value)}
                  data-testid="new-hall-seats"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <Input
                  placeholder="Optional description"
                  value={newHallDesc}
                  onChange={(e) => setNewHallDesc(e.target.value)}
                  data-testid="new-hall-desc"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setShowAddForm(false);
                  setNewHallName('');
                  setNewHallFloor('Ground Floor');
                  setNewHallSeats('');
                  setNewHallDesc('');
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={addHall}
                disabled={adding}
                className="bg-orange-500 hover:bg-orange-600 text-white"
                data-testid="save-hall-btn"
              >
                {adding ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Create Hall
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Halls List */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          </div>
        ) : halls.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-gray-500">
            <Building2 className="w-16 h-16 mb-4 text-gray-300" />
            <p className="text-lg font-medium">No halls configured</p>
            <p className="text-sm">Add your first hall to start managing seats</p>
          </div>
        ) : (
          <div className="space-y-3">
            {halls.map((hall) => (
              <div
                key={hall.id}
                className={cn(
                  "p-4 rounded-xl border transition-all",
                  editingId === hall.id ? "border-orange-300 bg-orange-50" : "border-gray-200 hover:border-gray-300"
                )}
                data-testid={`hall-item-${hall.id}`}
              >
                {editingId === hall.id ? (
                  // Edit Mode
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Hall Name</label>
                        <Input
                          value={editData.name}
                          onChange={(e) => setEditData(prev => ({ ...prev, name: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Floor</label>
                        <Select 
                          value={editData.floor} 
                          onValueChange={(v) => setEditData(prev => ({ ...prev, floor: v }))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {floorOptions.map(floor => (
                              <SelectItem key={floor} value={floor}>{floor}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Number of Seats</label>
                        <Input
                          type="number"
                          min="0"
                          value={editData.totalSeats}
                          onChange={(e) => setEditData(prev => ({ ...prev, totalSeats: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                        <Input
                          value={editData.description}
                          onChange={(e) => setEditData(prev => ({ ...prev, description: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={cancelEdit}>
                        <X className="w-4 h-4 mr-1" />
                        Cancel
                      </Button>
                      <Button 
                        size="sm" 
                        onClick={() => saveEdit(hall.id)}
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        <Save className="w-4 h-4 mr-1" />
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  // View Mode
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg">
                          {hall.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{hall.name}</h3>
                          <p className="text-sm text-gray-500">{hall.floor}</p>
                          {hall.description && (
                            <p className="text-xs text-gray-400 mt-0.5">{hall.description}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-center">
                          <Badge variant="secondary" className="bg-green-100 text-green-700">
                            <Armchair className="w-3 h-3 mr-1" />
                            {hall.totalSeats} Seats
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => startEdit(hall)}
                            className="text-gray-500 hover:text-blue-600"
                            data-testid={`edit-hall-${hall.id}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteHall(hall.id, hall.name)}
                            className="text-gray-500 hover:text-red-600"
                            data-testid={`delete-hall-${hall.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                    
                    {/* Floor Plan Section */}
                    <div className="pt-3 border-t border-gray-100">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-700 flex items-center gap-2">
                          <Image className="w-4 h-4 text-indigo-500" />
                          Floor Plan
                        </span>
                        {hall.floorPlanImage && (
                          <span className="text-xs text-gray-500">
                            Grid: {hall.gridRows || '-'} × {hall.gridCols || '-'}
                          </span>
                        )}
                      </div>
                      
                      {hall.floorPlanImage ? (
                        <div className="relative group">
                          <img
                            src={`${process.env.REACT_APP_BACKEND_URL}${hall.floorPlanImage}`}
                            alt={`${hall.name} floor plan`}
                            className="w-full h-32 object-cover rounded-lg border border-gray-200"
                          />
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => window.open(`${process.env.REACT_APP_BACKEND_URL}${hall.floorPlanImage}`, '_blank')}
                              className="bg-white/90"
                            >
                              <Eye className="w-4 h-4 mr-1" />
                              View
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleDeleteFloorPlan(hall.id)}
                            >
                              <Trash2 className="w-4 h-4 mr-1" />
                              Delete
                            </Button>
                          </div>
                        </div>
                      ) : floorPlanPreview?.hallId === hall.id ? (
                        // Preview mode
                        <div className="space-y-3">
                          <div className="relative">
                            <img
                              src={floorPlanPreview.url}
                              alt="Floor plan preview"
                              className="w-full h-40 object-cover rounded-lg border-2 border-indigo-300"
                            />
                            {/* Grid overlay preview */}
                            <div 
                              className="absolute inset-0 pointer-events-none"
                              style={{
                                display: 'grid',
                                gridTemplateRows: `repeat(${gridConfig.rows}, 1fr)`,
                                gridTemplateColumns: `repeat(${gridConfig.cols}, 1fr)`,
                                gap: '2px',
                                padding: '4px'
                              }}
                            >
                              {Array.from({ length: gridConfig.rows * gridConfig.cols }).map((_, i) => (
                                <div 
                                  key={i} 
                                  className="border border-indigo-400/50 bg-indigo-500/10 rounded text-[8px] text-indigo-700 flex items-center justify-center font-bold"
                                >
                                  {i + 1}
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2">
                              <label className="text-xs text-gray-600">Rows:</label>
                              <Input
                                type="number"
                                min="1"
                                max="20"
                                value={gridConfig.rows}
                                onChange={(e) => setGridConfig(prev => ({ ...prev, rows: parseInt(e.target.value) || 1 }))}
                                className="w-16 h-8 text-sm"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="text-xs text-gray-600">Cols:</label>
                              <Input
                                type="number"
                                min="1"
                                max="20"
                                value={gridConfig.cols}
                                onChange={(e) => setGridConfig(prev => ({ ...prev, cols: parseInt(e.target.value) || 1 }))}
                                className="w-16 h-8 text-sm"
                              />
                            </div>
                            <div className="flex-1" />
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setFloorPlanPreview(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => handleFloorPlanUpload(hall.id, floorPlanPreview.file)}
                              disabled={uploadingFloorPlan === hall.id}
                              className="bg-indigo-600 hover:bg-indigo-700 text-white"
                            >
                              {uploadingFloorPlan === hall.id ? (
                                <Loader2 className="w-4 h-4 animate-spin mr-1" />
                              ) : (
                                <Upload className="w-4 h-4 mr-1" />
                              )}
                              Upload
                            </Button>
                          </div>
                        </div>
                      ) : (
                        // Upload button
                        <div>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            id={`floor-plan-${hall.id}`}
                            onChange={(e) => handleFileSelect(hall.id, e)}
                          />
                          <label
                            htmlFor={`floor-plan-${hall.id}`}
                            className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-gray-200 rounded-lg cursor-pointer hover:border-indigo-300 hover:bg-indigo-50 transition-colors"
                          >
                            <Upload className="w-5 h-5 text-gray-400" />
                            <span className="text-sm text-gray-500">Upload floor plan image</span>
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Instructions */}
        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-xl">
          <h4 className="font-medium text-blue-900 mb-2">How Seat Setup Works</h4>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>• When you create a hall, seats are automatically generated (e.g., A-01, A-02, ... for "Hall A")</li>
            <li>• Increasing seat count adds new seats; decreasing removes only unoccupied seats</li>
            <li>• Halls with occupied seats cannot be deleted - reassign students first</li>
            <li>• Changes to hall name/floor automatically update all associated seats</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
